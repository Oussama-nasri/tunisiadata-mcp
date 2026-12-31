import { expect, test } from 'vitest';
import { byPlace, complain, problems, tradeOffices } from '../../src/tools/complaint.ts';
import { languages } from '../../src/tools/paperwork.ts';
import { governorates } from '../../src/tools/places.ts';
import { connect } from '../helpers.ts';

const arabic = /[\u0600-\u06ff]/;

test('every route is complete in the three languages', () => {
  expect(problems).toHaveLength(17);
  for (const problem of problems) {
    const [en, fr, ar] = languages.map((language) => complain(problem, language));
    const texts = (answer: typeof en) => [answer!.title, ...answer!.steps.flatMap(({ who, how }) => [who, how]), ...answer!.bring, ...answer!.time_limits.map(({ rule }) => rule), ...(answer!.urgent ? [answer!.urgent.say] : [])];
    expect(texts(fr)).toHaveLength(texts(en).length);
    for (const text of texts(ar)) expect(text, problem).toMatch(arabic);
    for (const text of [...texts(en), ...texts(fr)]) expect(text, problem).not.toMatch(arabic);
    expect(en!.steps.length).toBeGreaterThan(0);
    expect(en!.bring.length).toBeGreaterThan(0);
    for (const item of [en!, fr!, ar!]) expect(item.steps.map(({ phones, email, online }) => [phones, email, online])).toEqual(en!.steps.map(({ phones, email, online }) => [phones, email, online]));
  }
});

test('a phone, a form or a time limit always names its source', () => {
  for (const problem of problems) {
    const { steps, time_limits, urgent, source } = complain(problem, 'en', 'Sfax');
    for (const step of steps) {
      if (step.phones.length || step.email || step.online) expect(step.source_url, `${problem}: ${step.who}`).toMatch(/^https:/);
      for (const phone of step.phones) expect(phone).toMatch(/^(\d{4}|\d\d \d{3} \d{3})$/);
    }
    for (const limit of time_limits) expect(limit.source_url).toMatch(/^https:/);
    if (urgent) expect(urgent.phones.length).toBeGreaterThan(0);
    expect(source.url).toMatch(/^https:/);
  }
});

test('danger comes first', () => {
  for (const problem of ['violence_women', 'child'] as const) expect(complain(problem, 'en').urgent?.phones).toEqual(['197', '193']);
  expect(complain('violence_women', 'en').steps[0]!.phones).toEqual(['1899']);
  expect(complain('child', 'en').steps[0]!.phones).toEqual(['1809']);
  expect(complain('power', 'en').urgent?.phones).toEqual(['80 100 444']);
});

test('each governorate has its trade office, found from any town', async () => {
  expect(Object.keys(tradeOffices).sort()).toEqual(governorates.map(({ fr }) => fr).sort());
  expect(byPlace).toEqual(['price', 'product', 'online_order']);
  const { call } = await connect();
  const { data } = await call('tunisia_complaint', { problem: 'price', place: 'Djerba', language: 'ar' });
  expect(data.governorate).toBe('Médenine');
  expect(data.steps[1]).toMatchObject({ who: 'الإدارة الجهوية للتجارة · مدنين', phones: ['75 640 697'] });
  const open = (await call('tunisia_complaint', { problem: 'price' })).data;
  expect(open.steps[1].phones).toEqual([]);
  expect(open.notes.join()).toContain('Ask which town');
  // Elsewhere the town changes nothing, and the answer does not pretend that it does.
  const bank = (await call('tunisia_complaint', { problem: 'bank', place: 'Sousse' })).data;
  expect(bank.governorate).toBeNull();
  expect(bank.notes.join()).not.toContain('Ask which town');
});

test('the time limits are those of the texts', () => {
  const rules = (problem: (typeof problems)[number]) => complain(problem, 'en').time_limits.map(({ rule }) => rule).join('\n');
  expect(rules('work')).toMatch(/One year.*end of the job/);
  expect(rules('online_order')).toMatch(/10 working days after delivery to change your mind[^]*10 working days after delivery to return[^]*10 working days to pay you back/);
  expect(rules('bank')).toContain('15 working days');
  expect(rules('administration')).toMatch(/Two months from the decision[^]*Two months without an answer/);
  expect(problems.filter((problem) => rules(problem))).toEqual(['work', 'online_order', 'bank', 'rent', 'administration']);
});

test('says what it does not know, and refuses what it does not cover', async () => {
  const { call } = await connect();
  const { data } = await call('tunisia_complaint', { problem: 'corruption' });
  expect(data.notes.join()).toContain('closed since 2021');
  expect((await call('tunisia_complaint', { problem: 'work' })).data.notes.join()).toContain('Do not give one from memory');
  expect((await call('tunisia_complaint', { problem: 'doctor' })).error).toBeTruthy();
  expect((await call('tunisia_complaint', { problem: 'price', town: 'Sfax' })).error).toMatch(/town/);
  expect((await call('tunisia_complaint', { problem: 'price', place: 'Atlantis' })).error).toMatch(/Nothing found/);
});
