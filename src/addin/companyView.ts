/* global Office */
import { mentions, type Company } from '../core/registry';
import { addressParts, companyClause, lookupCompany, quoted, type LookupFailure } from './company';
import { state } from './state';
import { insertAtCursor, readEik } from './word';

const TEXT = {
  bg: {
    button: 'Фирма по ЕИК',
    title: 'Търговски регистър',
    searching: (eik: string) => `Проверявам ЕИК ${eik}…`,
    none: 'Сложете курсора върху ЕИК (9 цифри) или в абзаца, където е изписан.',
    badChecksum: (eik: string) => `„${eik}“ не е валиден ЕИК: контролната цифра не съвпада. Проверете за сгрешена цифра.`,
    name: 'Име',
    seat: 'Седалище и адрес на управление',
    reps: 'Представляващи',
    representation: 'Начин на представляване',
    inText: 'има го в абзаца',
    notInText: 'не го намирам в абзаца',
    insert: 'Вмъкни',
    insertAll: 'Вмъкни всичко',
    insertHint: 'Текстът се вмъква на мястото на курсора.',
    inserted: 'Вмъкнато.',
    noReps: 'Няма вписани управители или представители.',
    pickReps: '„Вмъкни всичко“ не включва представляващите, защото са няколко. Вмъкнете нужните с бутона до името.',
    deleted: 'Внимание: фирмата е заличена от Търговския регистър.',
    errors: {
      not_configured: 'Проверката в Търговския регистър още не е включена.',
      invalid: 'Номерът не е валиден ЕИК.',
      not_found: 'В Търговския регистър няма фирма с този ЕИК.',
      busy: 'Регистърът временно отказва запитвания. Опитайте пак след минута.',
      unavailable: 'Няма връзка с Търговския регистър. Опитайте пак.',
    } satisfies Record<LookupFailure, string>,
  },
  en: {
    button: 'Company by UIC',
    title: 'Trade Register',
    searching: (eik: string) => `Checking UIC ${eik}…`,
    none: 'Put the cursor on a UIC (9 digits) or in the paragraph where it is written.',
    badChecksum: (eik: string) => `"${eik}" is not a valid UIC: the check digit does not match. Look for a mistyped digit.`,
    name: 'Name',
    seat: 'Seat and registered address',
    reps: 'Representatives',
    representation: 'Manner of representation',
    inText: 'found in the paragraph',
    notInText: 'not found in the paragraph',
    insert: 'Insert',
    insertAll: 'Insert all',
    insertHint: 'The text is inserted at the cursor.',
    inserted: 'Inserted.',
    noReps: 'No managers or representatives are registered.',
    pickReps: '"Insert all" leaves the representatives out because there are several. Insert the ones you need with the button next to the name.',
    deleted: 'Warning: the company is struck off the Trade Register.',
    errors: {
      not_configured: 'The Trade Register check is not switched on yet.',
      invalid: 'The number is not a valid UIC.',
      not_found: 'The Trade Register has no company with this UIC.',
      busy: 'The register is refusing requests for the moment. Try again in a minute.',
      unavailable: 'The Trade Register cannot be reached. Try again.',
    } satisfies Record<LookupFailure, string>,
  },
};

const t = () => TEXT[state.lang];
const $ = (id: string) => document.getElementById(id)!;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

/** What the card shows now, so a language change can redraw it. */
let shown: { company: Company; paragraph: string } | { message: string; error: boolean } | null = null;

function note(text: string, error = false): void {
  const status = $('company-status');
  status.textContent = text;
  status.className = error ? 'status error' : 'status';
}

function row(label: string, value: string, insertText: string, found: boolean | null): HTMLElement {
  const wrap = el('div', 'fact');
  const head = el('div', 'fact-head');
  head.append(el('span', 'fact-label', label));
  if (found !== null) head.append(el('span', found ? 'match ok' : 'match miss', found ? `✓ ${t().inText}` : `✕ ${t().notInText}`));
  const body = el('div', 'fact-body');
  body.append(el('span', 'fact-value', value));
  const button = el('button', 'secondary small', t().insert);
  button.addEventListener('click', () => {
    void insertAtCursor(insertText).then(() => note(t().inserted), (err: unknown) => note(String(err), true));
  });
  body.append(button);
  wrap.append(head, body);
  return wrap;
}

function render(): void {
  const card = $('company-card');
  const body = $('company-body');
  $('company-button').textContent = t().button;
  $('company-title').textContent = t().title;
  card.hidden = !shown;
  if (!shown) return;
  if ('message' in shown) {
    body.replaceChildren(el('p', shown.error ? 'preview error' : 'preview empty', shown.message));
    return;
  }
  const { company, paragraph } = shown;
  const rows = [
    row(t().name, quoted(company.fullName), quoted(company.fullName), mentions(paragraph, company.name)),
  ];
  if (company.address) {
    rows.push(row(t().seat, quoted(company.address), quoted(company.address), addressParts(company).every((p) => mentions(paragraph, p))));
  }
  for (const person of company.representatives) rows.push(row(t().reps, quoted(person), quoted(person), mentions(paragraph, person)));
  if (company.deleted) rows.unshift(el('p', 'preview error', company.stateNote ? `${t().deleted} (${company.stateNote})` : t().deleted));
  else if (!company.representatives.length) rows.push(el('p', 'hint left', t().noReps));
  if (company.representation) rows.push(el('p', 'fact-note', `${t().representation}: ${company.representation}`));
  if (company.representatives.length > 1) rows.push(el('p', 'hint left', t().pickReps));
  const all = el('button', 'primary', t().insertAll);
  all.addEventListener('click', () => {
    void insertAtCursor(companyClause(company)).then(() => note(t().inserted), (err: unknown) => note(String(err), true));
  });
  body.replaceChildren(el('p', 'selected', `ЕИК ${company.eik}`), ...rows, all, el('p', 'hint', t().insertHint));
}

/** Finds the ЕИК at the cursor, asks the register and shows the answer in the pane. */
export async function checkCompany(): Promise<void> {
  if (!document.getElementById('company-card')) return;
  note('');
  try {
    const target = await readEik();
    if (!target) {
      shown = { message: t().none, error: false };
    } else if (!target.valid) {
      shown = { message: t().badChecksum(target.eik), error: true };
    } else {
      shown = { message: t().searching(target.eik), error: false };
      render();
      const result = await lookupCompany(target.eik);
      shown = 'company' in result
        ? { company: result.company, paragraph: target.paragraph }
        : { message: t().errors[result.error], error: true };
    }
  } catch (err) {
    shown = { message: err instanceof Error ? err.message : String(err), error: true };
  }
  render();
  // The card sits under the format tiles; bring the answer into view.
  $('company-card').scrollIntoView?.({ block: 'nearest' });
}

export function initCompanyView(): void {
  if (!document.getElementById('company-card')) return;
  $('company-button').addEventListener('click', () => { void checkCompany(); });
  $('company-close').addEventListener('click', () => { shown = null; render(); });
  state.onChange(render);
  render();
}
