import { expect, test } from 'vitest';
import history from '../../src/data/history.json' with { type: 'json' };
import { ask, draw } from '../../public/render.js';
import { langs, strings } from '../../src/site/strings.ts';
import { abouts, figures, hourly, items, judge, moments, read, yearOf } from '../../src/tools/changed.ts';
import { publishers } from '../../src/scores.ts';
import { connect } from '../helpers.ts';

const at = async (now = '2026-12-30T17:00:00Z', broken = false) => {
  const { call } = await connect({ now: () => new Date(now), fetch: async (url) => (broken ? new Response('no', { status: 500 }) : Response.json({ date: '2026-12-29', base: 'EUR', quote: 'TND', rate: String(url).includes('/EUR/') ? 3.4 : 3.2 })) });
  return async (input: Record<string, unknown>) => {
    const { data, error } = await call('tunisia_what_changed', input);
    if (error) throw new Error(error);
    return data;
  };
};

test('every figure and product has data, names and a source', () => {
  expect(Object.keys(items).sort()).toEqual(Object.keys(history.prices).sort());
  for (const id of Object.keys(figures).filter((one) => !one.startsWith('minimum_wage'))) expect([...Object.keys(history.series), ...Object.keys(history.surveys)], id).toContain(id);
  for (const { name, note } of [...Object.values(figures), ...Object.values(items)]) for (const words of [name, note ?? ['x', 'x', 'x']]) expect(words.every(Boolean) && words.length).toBe(3);
});

test('the data makes sense', () => {
  for (const [id, { months, years }] of Object.entries(history.prices)) for (const value of [...months, ...years]) expect(value, id).toBeGreaterThan(50);
  const wages = history.smig as [string, number][];
  for (const [n, [day, rate]] of wages.entries()) if (n) expect(day > wages[n - 1]![0] && rate > wages[n - 1]![1]).toBe(true);
  for (const [id, series] of Object.entries(history.series)) for (const year of Object.keys(series)) expect(Number(year), id).toBeGreaterThanOrEqual(1985);
});

test('the words take no side', () => {
  const said = [...moments.map(({ what }) => what), ...langs.flatMap((lang) => Object.values(strings[lang].demo.wcWhat))].join(' ').toLowerCase();
  for (const word of ['coup', 'putsch', 'correction', 'dictator', 'regime', 'régime', 'انقلاب', 'تصحيح', 'نظام']) expect(said).not.toContain(word);
});

test('dates, wages and claims', () => {
  expect(['2011-01-14', '2019-10-23', '2020-03', '2015'].map(yearOf)).toEqual(['2010', '2019', '2020', '2015']);
  expect([hourly('1987-11-07'), hourly('2011-01-14'), hourly('2026-12-30'), hourly('2027-01-02')]).toEqual([0.505, 1.31, 2.667, 2.8]);
  expect([judge(105, 100, false), judge(112, 100, false), judge(120, 100, false)]).toEqual(['right', 'close', 'off']);
  expect([judge(3.5, 3.3, true), judge(4.5, 3.3, true), judge(6, 3.3, true)]).toEqual(['right', 'close', 'off']);
});

test('beef before the revolution and now, with inflation and work time', async () => {
  const { rows: [beef], ...rest } = await (await at())({ about: 'beef' });
  expect(beef).toMatchObject({ from: { value: 14.202, of: '2010-12' }, to: { value: 52.036, of: '2026-10' }, change: { percent: 266.4, after_inflation_percent: 47.1 } });
  expect(beef.minutes_of_work).toEqual([null, 650, 867, 909, 852, 1171]);
  expect(beef.every_date[0]).toBeNull();
  expect(rest.check).toBeNull();
});

test('goods with seasons compare whole years', async () => {
  const { rows: [tomatoes] } = await (await at())({ about: 'tomatoes' });
  expect([tomatoes.from.of, tomatoes.to.of]).toEqual(['2010', '2025']);
});

test('checks a claim, and finds the year it fits', async () => {
  const ask = await at();
  expect((await ask({ about: 'euro', said: 1.5 })).check).toEqual({ said: 1.5, said_is: 'at_from', real: 1.912, of: '2011-01-14', verdict: 'off', fits_years: ['2004'] });
  expect((await ask({ about: 'unemployment', said: 13 })).check.verdict).toBe('right');
  expect((await ask({ about: 'unemployment', from: '1987-11-07', said: 10 })).check).toMatchObject({ real: null, verdict: 'no_figure' });
  expect((await ask({ about: 'espresso', said: 5, said_is: 'times' })).check.verdict).toBe('right');
  expect((await ask({ about: 'public_debt', said: 43, said_is: 'percent_change' })).check.verdict).toBe('right');
});

test('warns about the start date and the Covid years', async () => {
  const data = await (await at())({ about: 'growth', from: '2020-03' });
  expect(data.notes.join()).toContain('Covid years');
  expect(data.other_starts.map(({ from }: { from: string }) => from)).toEqual(['2018', '2019', '2021', '2022']);
  expect(data.also.map(({ date }: { date: string }) => date)).toEqual(['2022']);
});

test('uses the live rate, or says which day it falls back to', async () => {
  expect((await (await at())({ about: 'euro' })).rows[0].to).toEqual({ value: 3.4, of: '2026-12-29' });
  const old = await (await at(undefined, true))({ about: 'euro' });
  expect(old.rows[0].to).toEqual({ value: 3.313, of: '2026-12-28' });
  expect(old.notes.join()).toContain('2026-12-28');
});

test('refuses what it cannot answer', async () => {
  const ask = await at();
  await expect(ask({ from: '2021', to: '2011' })).rejects.toThrow('before');
  await expect(ask({ from: '1980' })).rejects.toThrow('1985');
  await expect(ask({ to: '2030' })).rejects.toThrow('future');
  await expect(ask({ about: 'prices', said: 3 })).rejects.toThrow('one figure');
  await expect(ask({ about: 'happiness' })).rejects.toThrow();
  expect((await ask({ about: 'milk', from: '2015' })).rows[0].from).toBeNull();
  expect((await ask({ to: '2026' })).to.date).toBe('today');
});

test('still works when the year turns', async () => {
  const data = await (await at('2027-01-20T10:00:00Z'))({ about: 'minimum_wage' });
  expect(data.rows[0].to.value).toBe(582.4);
  expect((await (await at('2027-08-01T10:00:00Z'))({ about: 'money' })).notes.join()).toContain('newer ones exist');
});

test('draws every choice in three languages', async () => {
  const get = await at();
  for (const about of abouts) {
    const answers = [await get({ about }), ...(about in figures || about in items ? [await get({ about, from: '1987-11-07', to: '2011-01-14', said: 0.4 })] : [])];
    for (const answer of answers) for (const lang of langs) {
      const html = draw('changed', answer, lang, strings[lang]);
      expect(html, `${about} ${lang}`).not.toMatch(/undefined|NaN|null|Invalid/);
    }
  }
  expect(ask('changed', { about: 'euro', from: '2011-01-14', to: 'today', said: 1.5 }, 'en', strings.en)).toContain('was it');
});

test('every score says how it is made, who publishes it and who pays', () => {
  for (const topic of ['democracy', 'press', 'corruption']) {
    const own = Object.values(figures).filter((one) => one.topic === topic);
    expect(new Set(own.map(({ kind }) => kind)).size, topic).toBeGreaterThanOrEqual(3);
    for (const one of own) expect(one.kind && one.who && publishers[one.who].every(Boolean) && one.note && one.source[1].startsWith('https://'), one.name[0]).toBeTruthy();
  }
  for (const [id, years] of Object.entries(history.margins)) for (const [year, [low, high]] of Object.entries(years)) {
    const value = (history.series as Record<string, Record<string, number>>)[id]![year]!;
    expect(low! <= value && value <= high!, `${id} ${year}`).toBe(true);
  }
  for (const [id, answers] of Object.entries(history.surveys)) expect(Object.keys(answers), id).toEqual(Object.keys(answers).toSorted());
});

test('compares democracy scores before and after 25 July 2021 with whole years', async () => {
  const { rows, notes } = await (await at())({ about: 'democracy', from: '2021-07-25' });
  const find = (id: string) => rows.find((row: { id: string }) => row.id === id);
  expect(find('vdem_democracy')).toMatchObject({ from: { value: 0.71, of: '2020', low: 0.65, high: 0.77 }, to: { value: 0.4, of: '2025' }, reading: 'worse', kind: 'experts' });
  expect(find('satisfied_democracy')).toMatchObject({ from: { value: 54.4, of: '2020-03' }, reading: 'unclear', kind: 'survey' });
  expect(find('freedom_house').who).toContain('US government');
  expect(notes.join()).toContain('disagree');
});

test('does not call a change what lies within the margin of error', async () => {
  const { rows } = await (await at())({ about: 'corruption' });
  const reading = Object.fromEntries(rows.map((row: { id: string; reading: string | null }) => [row.id, row.reading]));
  expect(reading).toMatchObject({ wb_corruption: 'unclear', vdem_corruption: 'better', ti_corruption: null, firms_bribed: null });
  expect(rows.find((row: { id: string }) => row.id === 'corruption_rose')).toMatchObject({ from: null, first_known: { value: 64, of: '2015-05' } });
  expect(read('press_rank', { value: 73, of: '2021' }, { value: 137, of: '2026' })).toBeNull();
});

test('gives the survey known on the day, not a later or a very old one', async () => {
  const ask = await at();
  const value = async (about: string, from: string) => (await ask({ about, from })).rows[0].from;
  expect(await value('speech_guaranteed', '2021-07-25')).toMatchObject({ value: 70, of: '2021-03' });
  expect(await value('journalists_jailed', '2011-01-14')).toEqual({ value: 1, of: '2010-12' });
  expect(await value('journalists_jailed', '2019-10-23')).toBeNull();
  expect(await value('free_media', '2020-03')).toBeNull();
});
