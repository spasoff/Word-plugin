/**
 * Reads a company record of the Bulgarian Trade Register, as the portal of the Registry Agency
 * returns it (GET https://portal.registryagency.bg/CR/api/Deeds/{ЕИК}), into the few facts a
 * notary checks: name, seat and who represents the company.
 *
 * The portal keeps each fact as a snippet of HTML with Bulgarian labels inside a field with a
 * code ("CR_F_5_L" = seat). Fields are found by code, never by position.
 */

export interface Company {
  eik: string;
  /** "СОФАРМА" */
  name: string;
  /** "Акционерно дружество"; empty when the register has none. */
  legalForm: string;
  /** Name with the short legal form, as the register writes it: „СОФАРМА“ АД. */
  fullName: string;
  /** Name in Latin letters, when registered. */
  transliteration: string;
  /** Seat and registered address, ready for a document: "гр. София, п.к. 1220, р-н Надежда, ул. ИЛИЕНСКО ШОСЕ № 16". */
  address: string;
  /** "София (столица)" */
  region: string;
  /** "Столична" */
  municipality: string;
  /** "гр. София" */
  settlement: string;
  /** Set only when the seat is outside Bulgaria. */
  country: string;
  /** Managers / representatives, as registered: "ОГНЯН ИВАНОВ ДОНЕВ". */
  representatives: string[];
  /** How they represent the company ("заедно и поотделно"), when registered. */
  representation: string;
  /** Raw status number of the register: 2 was seen for active companies, 4 for a deleted one. */
  status: number | null;
  /** The company is struck off the register ("Заличен търговец"). Its other facts are then empty. */
  deleted: boolean;
  /** What the register says about the state of the company, when it says anything: "Заличен търговец/ЮЛНЦ". */
  stateNote: string;
}

interface PortalField { nameCode?: string; htmlData?: string }
interface PortalGroup { fields?: PortalField[] }
interface PortalSubDeed { groups?: PortalGroup[] }
interface PortalSection { nameCode?: string; subDeeds?: PortalSubDeed[] }
interface PortalDeed {
  deedStatus?: number; companyName?: string; uic?: string; fullName?: string; sections?: PortalSection[];
}

const FIELD = {
  name: 'CR_F_2_L',
  legalForm: 'CR_F_3_L',
  transliteration: 'CR_F_4_L',
  seat: 'CR_F_5_L',
  managers: 'CR_F_7_L',
  representatives: 'CR_F_10_L',
  representation: 'CR_F_11_L',
  state: 'CR_F_27_L',
} as const;
const GENERAL_SECTION = 'CR_GL_GENERAL_STATUS_L';

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? whole;
    const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
  });
}

/** Lines of text in a snippet: tags dropped, <br> and block ends become line breaks. */
function lines(html: string): string[] {
  return decode(html.replace(/<br\s*\/?>|<\/p>|<\/div>|<hr[^>]*>/gi, '\n').replace(/<[^>]*>/g, ''))
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** An entry that was struck out keeps its place with this text instead of a value. */
const ERASED = /^Заличено обстоятелство\.?$/i;

/** One block of text per register entry (a field can hold several people). Struck-out entries are skipped. */
function records(html: string): string[] {
  return html.split(/<hr[^>]*>|<\/div>/i).map((part) => lines(part).join(' ')).filter((r) => r && !ERASED.test(r));
}

function fields(deed: PortalDeed): Map<string, string> {
  const out = new Map<string, string>();
  const sections = deed.sections ?? [];
  const general = sections.filter((s) => s.nameCode === GENERAL_SECTION);
  for (const section of general.length ? general : sections) {
    for (const sub of section.subDeeds ?? []) {
      for (const group of sub.groups ?? []) {
        for (const f of group.fields ?? []) {
          if (f.nameCode && f.htmlData && !out.has(f.nameCode)) out.set(f.nameCode, f.htmlData);
        }
      }
    }
  }
  return out;
}

const CONTACTS = /\s*(Телефон|Факс|Адрес на електронна поща|Интернет страница)\s*:.*$/i;

function parseSeat(html: string): Pick<Company, 'address' | 'region' | 'municipality' | 'settlement' | 'country'> {
  let country = '';
  let region = '';
  let municipality = '';
  let settlement = '';
  const rest: string[] = [];
  for (const raw of lines(html)) {
    const line = raw.replace(CONTACTS, '').trim();
    if (!line) continue;
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^Държава:\s*(.+)$/i))) {
      if (m[1].trim().toUpperCase() !== 'БЪЛГАРИЯ') country = m[1].trim();
    } else if ((m = line.match(/^Област:\s*([^,]*?)(?:,\s*Община:\s*(.+))?$/i))) {
      region = m[1].trim();
      municipality = (m[2] ?? '').trim();
    } else if ((m = line.match(/^Община:\s*(.+)$/i))) {
      municipality = m[1].trim();
    } else if ((m = line.match(/^Населено място:\s*(.+)$/i))) {
      settlement = m[1].trim();
    } else {
      // "ж.к. ж.к. Банишора, бул./ул. ул. Скопие № 1А": each label repeats the type the value already has.
      rest.push(line.replace(/бул\.\/ул\.\s*/gi, '').replace(/ж\.к\.\s*(?=ж\.к\.)/gi, '').trim());
    }
  }
  const address = [settlement, ...rest, country].filter(Boolean).join(', ');
  return { address, region, municipality, settlement: settlement.replace(/,\s*п\.к\..*$/i, ''), country };
}

function people(html: string | undefined): string[] {
  if (!html) return [];
  return records(html)
    .filter((r) => !/^Дата на изтичане на мандата/i.test(r))
    .map((r) => r.replace(/,\s*Държава:.*$/i, '').trim())
    .filter(Boolean);
}

/** Returns null when the answer is not a company record (unknown ЕИК, error page). */
export function parseCompany(data: unknown): Company | null {
  if (!data || typeof data !== 'object') return null;
  const deed = data as PortalDeed;
  if (typeof deed.uic !== 'string' || !/^\d{9,13}$/.test(deed.uic)) return null;
  const f = fields(deed);
  const text = (code: string) => records(f.get(code) ?? '').join(' ');
  const name = (deed.companyName ?? '').trim() || text(FIELD.name);
  if (!name) return null;
  const representatives = [...people(f.get(FIELD.managers)), ...people(f.get(FIELD.representatives))];
  // For a deleted company the portal appends a note in a <span> to the name.
  const fullName = lines((deed.fullName ?? '').replace(/<span[\s\S]*$/i, '')).join(' ');
  const stateNote = text(FIELD.state);
  return {
    eik: deed.uic,
    name,
    legalForm: text(FIELD.legalForm),
    fullName: fullName || name,
    transliteration: text(FIELD.transliteration),
    ...parseSeat(f.get(FIELD.seat) ?? ''),
    representatives: [...new Set(representatives)],
    representation: text(FIELD.representation).replace(/^по друг начин:\s*/i, ''),
    status: typeof deed.deedStatus === 'number' ? deed.deedStatus : null,
    deleted: deed.deedStatus === 4 || /заличен/i.test(stateNote),
    stateNote,
  };
}

/** For comparing with the document: upper case, no quotes or punctuation, single spaces. */
export function normalise(text: string): string {
  return text.toUpperCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** True when the text of the document contains the registered value, ignoring case, quotes and punctuation. */
export function mentions(documentText: string, value: string): boolean {
  const needle = normalise(value);
  return needle.length > 0 && ` ${normalise(documentText)} `.includes(` ${needle} `);
}
