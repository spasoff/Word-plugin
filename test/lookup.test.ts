import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { addressParts, companyClause, lookupCompany, quoted } from '../src/addin/company';
import { parseCompany } from '../src/core/registry';
import { lookup } from '../worker/index';

const deed = readFileSync(new URL('./fixtures/deed-831902088.json', import.meta.url), 'utf8');
const company = parseCompany(JSON.parse(deed))!;
const answer = (body: string, status = 200) => vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch;

describe('worker lookup', () => {
  it('asks the portal and returns only the needed facts', async () => {
    const fetcher = answer(deed);
    const res = await lookup('831902088', fetcher);
    expect(fetcher).toHaveBeenCalledWith('https://portal.registryagency.bg/CR/api/Deeds/831902088', expect.anything());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ company });
    expect(res.headers.get('Cache-Control')).toContain('max-age');
  });

  it('refuses a number with a wrong check digit without asking the portal', async () => {
    const fetcher = answer(deed);
    const res = await lookup('831902089', fetcher);
    expect(res.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    [answer('', 429), 503, 'busy'],
    [answer('{}', 404), 404, 'not_found'],
    [answer('{"code":"NotFound"}'), 404, 'not_found'],
    [answer(''), 404, 'not_found'], // what the portal really sends for an unknown number
    [answer('<html>', 200), 502, 'unavailable'],
    [answer('', 500), 502, 'unavailable'],
    [vi.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch, 502, 'unavailable'],
  ])('maps portal failures', async (fetcher, status, error) => {
    const res = await lookup('831902088', fetcher);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error });
    if (error !== 'not_found') expect(res.headers.get('Cache-Control')).toBe('no-store');
  });
});

describe('lookupCompany (add-in side)', () => {
  it('says so when no service address is set', async () => {
    expect(await lookupCompany('121830616', answer('{}'), '')).toEqual({ error: 'not_configured' });
  });

  it('sends only the number and remembers the answer', async () => {
    const fetcher = answer(JSON.stringify({ company }));
    expect(await lookupCompany('831902088', fetcher, 'https://lookup.example/')).toEqual({ company });
    expect(fetcher).toHaveBeenCalledWith('https://lookup.example/831902088');
    await lookupCompany('831902088', fetcher, 'https://lookup.example/');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('passes on error codes and survives a broken answer', async () => {
    expect(await lookupCompany('121830616', answer('{"error":"busy"}', 503), 'https://x')).toEqual({ error: 'busy' });
    expect(await lookupCompany('121830616', answer('oops', 500), 'https://x')).toEqual({ error: 'unavailable' });
    expect(await lookupCompany('123', answer('{}'), 'https://x')).toEqual({ error: 'invalid' });
  });
});

describe('text for the document', () => {
  it('uses Bulgarian quotes', () => {
    expect(quoted('"СОФАРМА" АД')).toBe('„СОФАРМА“ АД');
  });

  it('builds the clause that introduces a party', () => {
    expect(companyClause(company)).toBe(
      '„СОФАРМА“ АД, ЕИК 831902088, със седалище и адрес на управление: гр. София, п.к. 1220, р-н Надежда, ул. ИЛИЕНСКО ШОСЕ № 16, представлявано от ОГНЯН ИВАНОВ ДОНЕВ',
    );
    // Several representatives: the user chooses who signs, so none is written.
    expect(companyClause({ ...company, representatives: ['А', 'Б', 'В'] })).toMatch(/ИЛИЕНСКО ШОСЕ № 16$/);
  });

  it('compares the address without the postcode', () => {
    expect(addressParts(company)).toEqual(['София', 'р-н Надежда', 'ул. ИЛИЕНСКО ШОСЕ № 16']);
  });
});
