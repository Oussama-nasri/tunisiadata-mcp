import { expect, test } from 'vitest';
import { guide, languages, procedures } from '../../src/tools/paperwork.ts';
import { connect } from '../helpers.ts';

test('every guide is complete in the three languages', () => {
  expect(procedures).toHaveLength(13);
  for (const procedure of procedures) {
    const [en, fr, ar] = languages.map((language) => guide(procedure, language));
    for (const other of [fr!, ar!]) {
      expect(other.fees.map((fee) => fee.dinars)).toEqual(en!.fees.map((fee) => fee.dinars));
      expect(other.documents).toHaveLength(en!.documents.length);
    }
    const { source, notes, freshness, ...arabic } = ar!;
    for (const text of [arabic.title, arabic.where, ...arabic.documents]) expect(text, procedure).toMatch(/[\u0600-\u06ff]/);
    for (const text of [...en!.documents, ...fr!.documents]) expect(text, procedure).not.toMatch(/[\u0600-\u06ff]/);
    expect(en!.notes.length).toBeGreaterThan(0);
  }
});

test('fees are those of the 2026 texts', () => {
  const fees = Object.fromEntries(procedures.map((id) => [id, guide(id, 'en').fees.map((fee) => fee.dinars)]));
  expect(fees).toEqual({
    id_card_first: [3], id_card_renewal: [3], id_card_change: [3], id_card_lost: [25],
    passport: [25, 80], passport_change: [150, 25, 80], passport_lost: [150],
    police_record: [3], residence_certificate: [5], loss_certificate: [5],
    used_car: [145, 15, 50, 100, 50, 100, 15],
    driving_licence_renewal: [], birth_certificate: [], // no official figure found
  });
});

test('answers in the language asked for, and says what it does not know', async () => {
  const { call } = await connect();
  const { data } = await call('tunisia_paperwork', { procedure: 'passport', language: 'ar' });
  expect(data).toMatchObject({ title: 'جواز السفر، أول مرة أو تجديد', checked_on: '2026-12-27' });
  expect(data.source.url).toContain('/ar/docs/demarches/02.html');
  expect(data.notes.join()).toContain('Biometric');
  const licence = (await call('tunisia_paperwork', { procedure: 'driving_licence_renewal' })).data;
  expect(licence).toMatchObject({ fees: [], time: null });
  expect(licence.notes.join()).toContain('do not guess');
});
