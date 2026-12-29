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
      deleted: false,
      stateNote: '',
    });
  });

  it('lists several managers and how they represent the company', () => {
    const company = parseCompany(withFields(
      field('CR_F_7_L', `${record('ИВАН ПЕТРОВ ИВАНОВ, Държава: БЪЛГАРИЯ')}<hr class='hr--report' />${record('MARIA &amp; SCHMIDT, Държава: ГЕРМАНИЯ')}`),
      field('CR_F_11_L', record('по друг начин:<br />ВСЕКИ ДВАМА ОТ УПРАВИТЕЛИТЕ ЗАЕДНО')),
      field('CR_F_3_L', record('Еднолично дружество с ограничена отговорност\n')),
    ));
    expect(company?.representatives).toEqual(['ИВАН ПЕТРОВ ИВАНОВ', 'MARIA & SCHMIDT']);
    expect(company?.representation).toBe('ВСЕКИ ДВАМА ОТ УПРАВИТЕЛИТЕ ЗАЕДНО');
    expect(company?.legalForm).toBe('Еднолично дружество с ограничена отговорност');
  });

  // Shapes below were seen in real answers for 131129282, 131071587 and 104111084.
  it('skips struck-out entries and accepts a company as representative', () => {
    const erased = "<div class='record-container record-container--preview'><div class='erasure-text-inline'><i class='ui-icon ui-icon-erased mr-1'></i>Заличено обстоятелство.</div></div>";
    const company = parseCompany(withFields(
      field('CR_F_10_L', record('&quot;ЛИДЛ БЪЛГАРИЯ&quot; ЕООД, ЕИК/ПИК 130993772, Държава: БЪЛГАРИЯ')),
      field('CR_F_11_L', erased),
    ));
    expect(company?.representatives).toEqual(['"ЛИДЛ БЪЛГАРИЯ" ЕООД, ЕИК/ПИК 130993772']);
    expect(company?.representation).toBe('');
  });

  it('reads a housing estate before the street', () => {
    const company = parseCompany(withFields(field('CR_F_5_L', record(
      'Държава: БЪЛГАРИЯ<br/>Област: София (столица), Община: Столична<br />Населено място: гр. София, п.к. 1233<br />р-н Сердика<br />'
      + 'ж.к. ж.к. Банишора, бул./ул. ул. Скопие № 1А ',
    ))));
    expect(company?.address).toBe('гр. София, п.к. 1233, р-н Сердика, ж.к. Банишора, ул. Скопие № 1А');
  });

  it('flags a deleted company and cleans its name', () => {
    const company = parseCompany({
      deedStatus: 4, companyName: 'ВЕТА ФАРМА', uic: '104111084',
      fullName: '"ВЕТА ФАРМА" АД<span class="text-dark">&nbsp;-&nbsp;Заличен търговец/ЮЛНЦ</span>',
      sections: [{ nameCode: 'CR_GL_GENERAL_STATUS_L', subDeeds: [{ groups: [{ fields: [
        { nameCode: 'CR_F_5_L', htmlData: '' }, field('CR_F_27_L', record('Заличен търговец/ЮЛНЦ')),
      ] }] }] }],
    });
    expect(company).toMatchObject({ fullName: '"ВЕТА ФАРМА" АД', deleted: true, stateNote: 'Заличен търговец/ЮЛНЦ', address: '', representatives: [] });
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
