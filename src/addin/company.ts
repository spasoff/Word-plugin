import { isValidEik } from '../core/eik';
import type { Company } from '../core/registry';

declare const __LOOKUP_URL__: string;

export type LookupFailure = 'not_configured' | 'invalid' | 'not_found' | 'busy' | 'unavailable';
export type LookupResult = { company: Company } | { error: LookupFailure };

/** Answers already received in this session, so a second press costs no request. */
const seen = new Map<string, Company>();

/**
 * Asks the lookup service (worker/index.ts) about a company. Only the ЕИК leaves the computer.
 * Never throws: every failure comes back as an error code to show to the user.
 */
export async function lookupCompany(eik: string, fetcher: typeof fetch = fetch, base = __LOOKUP_URL__): Promise<LookupResult> {
  if (!isValidEik(eik)) return { error: 'invalid' };
  const known = seen.get(eik);
  if (known) return { company: known };
  if (!base) return { error: 'not_configured' };
  try {
    const res = await fetcher(`${base.replace(/\/+$/, '')}/${eik}`);
    const body = (await res.json()) as { company?: Company; error?: LookupFailure };
    if (res.ok && body.company) {
      seen.set(eik, body.company);
      return { company: body.company };
    }
    if (body.error === 'invalid' || body.error === 'not_found' || body.error === 'busy') return { error: body.error };
    return { error: 'unavailable' };
  } catch {
    return { error: 'unavailable' };
  }
}

/** The register writes names with straight quotes; Bulgarian documents use „ “. */
export function quoted(name: string): string {
  return name.replace(/"([^"]*)"/g, '„$1“');
}

/** The registered address counts as written in the document when every part of it is there (postcode aside). */
export function addressParts(company: Company): string[] {
  return company.address.split(', ').map((p) => p.replace(/^(гр\.|с\.)\s*/i, '')).filter((p) => p && !/^п\.к\./i.test(p));
}

/**
 * One sentence with everything, the way a party is introduced in a deed. The representative is
 * named only when there is exactly one: with several (a bank has seven, acting two together)
 * the user picks who signs.
 */
export function companyClause(company: Company): string {
  const parts = [`${quoted(company.fullName)}, ЕИК ${company.eik}`];
  if (company.address) parts.push(`със седалище и адрес на управление: ${quoted(company.address)}`);
  const reps = company.representatives;
  if (reps.length === 1) parts.push(`представлявано от ${quoted(reps[0])}`);
  return parts.join(', ');
}
