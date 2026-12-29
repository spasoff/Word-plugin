import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mentions, parseCompany } from '../src/core/registry';

// A real answer of the portal for ЕИК 831902088, shortened to the general section.
const deed = JSON.parse(readFileSync(new URL('./fixtures/deed-831902088.json', import.meta.url), 'utf8'));

const field = (nameCode: string, htmlData: string) => ({ nameCode, htmlData });
const record = (text: string) => `<div class='record-container record-container--preview'><p class='field-text'>${text}</p></div>`;
const withFields = (...fields: { nameCode: string; htmlData: string }[]) => ({
  deedStatus: 2, companyName: 'АЛФА', uic: '121830616', fullName: '"АЛФА" ООД',
  sections: [{ nameCode: 'CR_GL_GENERAL_STATUS_L', subDeeds: [{ groups: [{ fields }] }] }],
});

describe('parseCompany', () => {
  it('reads name, seat and representative from a real answer', () => {
    expect(parseCompany(deed)).toEqual({
      eik: '831902088',
      name: 'СОФАРМА',
      legalForm: 'Акционерно дружество',
      fullName: '"СОФАРМА" АД',
      transliteration: 'SOPHARMA',
      address: 'гр. София, п.к. 1220, р-н Надежда, ул. ИЛИЕНСКО ШОСЕ № 16',
      region: 'София (столица)',
      municipality: 'Столична',
      settlement: 'гр. София',
      country: '',
      representatives: ['ОГНЯН ИВАНОВ ДОНЕВ'],
      representation: '',
      status: 2,
    });
  });

  it('lists several managers and how they represent the company', () => {
    const company = parseCompany(withFields(
      field('CR_F_7_L', `${record('ИВАН ПЕТРОВ ИВАНОВ, Държава: БЪЛГАРИЯ')}<hr class='hr--report' />${record('MARIA &amp; SCHMIDT, Държава: ГЕРМАНИЯ')}`),
      field('CR_F_11_L', record('Начин на представляване: заедно и поотделно')),
    ));
    expect(company?.representatives).toEqual(['ИВАН ПЕТРОВ ИВАНОВ', 'MARIA & SCHMIDT']);
    expect(company?.representation).toBe('заедно и поотделно');
  });

  it('keeps block, entrance and flat, and a foreign country', () => {
    const company = parseCompany(withFields(field('CR_F_5_L', record(
      'Държава: ГЪРЦИЯ<br/>Област: Варна, Община: Варна<br />Населено място: гр. Варна, п.к. 9000<br />'
      + 'бул./ул. бул. ЦАР ОСВОБОДИТЕЛ № 5, бл. 3, вх. А, ет. 2, ап. 7 Телефон: 052000000',
    ))));
    expect(company?.address).toBe('гр. Варна, п.к. 9000, бул. ЦАР ОСВОБОДИТЕЛ № 5, бл. 3, вх. А, ет. 2, ап. 7, ГЪРЦИЯ');
    expect(company?.country).toBe('ГЪРЦИЯ');
  });

  it.each([null, 'text', {}, { code: 'NotFound' }, { uic: '831902088' }, { uic: 'x', companyName: 'А' }])(
    'returns null for %j', (data) => {
      expect(parseCompany(data)).toBeNull();
    },
  );
});

describe('mentions', () => {
  const text = 'Днес „Софарма“ АД, ЕИК 831902088, със седалище гр. София, ул. „Илиенско шосе“ № 16, представлявано от Огнян Иванов Донев';
  it.each([
    ['СОФАРМА', true],
    ['ОГНЯН ИВАНОВ ДОНЕВ', true],
    ['ул. ИЛИЕНСКО ШОСЕ № 16', true],
    ['ул. ИЛИЕНСКО ШОСЕ № 1', false],
    ['ФАРМА', false],
    ['', false],
  ])('%s -> %s', (value, expected) => {
    expect(mentions(text, value)).toBe(expected);
  });
});
