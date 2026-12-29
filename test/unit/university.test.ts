import { expect, test } from 'vitest';
import data from '../../src/data/university.json' with { type: 'json' };
import { programmes } from '../../src/programmes.ts';
import { bonusRegions, readFormula } from '../../src/tools/university.ts';
import { connect } from '../helpers.ts';

const { call } = await connect();
const ask = async (input: Record<string, unknown>) => {
  const { data, error } = await call('tunisia_university_scores', input);
  if (error) throw new Error(error);
  return data;
};
// The two students of the ministry's guide, with the scores it works out for them.
const kais = { average: 11, maths: 6, physics: 8.75, technology: 13.37, french: 9.25, english: 13 };
const asma = { average: 10.32, maths: 7.25, physics: 5.75, biology: 11.5, french: 12.5, english: 11.75, computing: 14.5 };

test('works out the scores of the guide’s own examples', async () => {
  const nabeul = await ask({ bac: 'technical', programme: 'génie électrique', where: 'Nabeul', home: 'Nabeul', marks: kais });
  expect(nabeul.general_score).toBeCloseTo(104.055, 1);
  expect(nabeul.results[0]).toMatchObject({ region: 'Nabeul', bonus: 'counted', your_score: 123.17, formula: 'FG + (physics + technology) / 2' });
  const kairouan = await ask({ bac: 'technical', programme: '571', where: 'Kairouan', home: 'Nabeul', marks: kais });
  expect(kairouan.results.length).toBeGreaterThan(0);
  for (const item of kairouan.results) expect(item).toMatchObject({ bonus: 'no', your_score: 115.12 });

  const jendouba = await ask({ bac: 'mathematics', programme: 'informatique de gestion', where: 'Jendouba', home: 'Jendouba', marks: asma });
  expect(jendouba.general_score).toBe(94.41);
  expect(jendouba.results[0]).toMatchObject({ bonus: 'counted' });
  expect(jendouba.results[0].your_score).toBeCloseTo(112.65, 0);
  const prepa = await ask({ bac: 'mathematics', programme: '322', home: 'Jendouba', marks: asma });
  for (const item of prepa.results) expect(item.bonus).toBe('no');
  expect(prepa.results[0].your_score).toBeCloseTo(100.905, 1);
});

test('gives the published scores', async () => {
  const sfax = await ask({ bac: 'sciences', programme: 'médecine', where: 'صفاقس' });
  expect(sfax.results).toHaveLength(1);
  expect(sfax.results[0]).toMatchObject({ programme_ar: 'الطب', institute: 'Faculté de médecine de Sfax', region: 'Sfax', your_score: null, chance: null });
  expect(sfax.results[0].last_score).toBeGreaterThan(170);
  expect((await ask({ bac: 'arts', programme: '10700' })).results[0]).toMatchObject({ last_score: 163.12, last_score_before: 166.35, biology_required: true });
  expect((await ask({ bac: 'computing', programme: 'BBA' })).results[0]).toMatchObject({ code: '10377', last_score: 169.29, entrance_test: true, formula: 'FG + (english - 15, if positive) + (maths - 12, if positive)' });
});

test('understands how people name a programme and a place', async () => {
  for (const [bac, programme, code] of [['sciences', 'tebb', '700'], ['sciences', 'Medicine', '700'], ['sciences', 'dentiste', '702'], ['sciences', 'pharmacie', '701'], ['mathematics', 'architecture', '203'], ['arts', 'droit', '301'], ['arts', 'القانون', '301'], ['arts', 'psychologie', '121'], ['sciences', 'kine', '744'], ['computing', 'computer science', '523'], ['arts', 'Anglais', '102'], ['arts', 'journalsme', '611']])
    expect(new Set((await ask({ bac, programme })).results.map((item: any) => item.code.slice(2))), programme).toEqual(new Set([code]));
  const places = { INSAT: 'INSAT', 'ISET Nabeul': '(ISET) de Nabeul', 'Kélibia': 'Kélibia', 'faculté de médecine de Tunis': 'Faculté de médecine de Tunis' };
  for (const [where, name] of Object.entries(places)) for (const item of (await ask({ bac: 'mathematics', where, ...(where.startsWith('fac') && { programme: 'médecine' }) })).results) expect(item.institute, where).toContain(name);
  expect((await ask({ bac: 'sciences', programme: 'médecine', where: 'Ariana' })).results[0].region).toBe('Tunis');
  expect((await ask({ bac: 'mathematics', where: 'Djerba' })).results[0].region).toBe('Médenine');
});

test('with marks alone, shows what is within reach and a little above', async () => {
  const { results, more, general_score } = await ask({ bac: 'sciences', home: 'Sfax', marks: { average: 13, maths: 12, physics: 12, biology: 14, french: 11, english: 13 } });
  expect(general_score).toBe(127);
  expect(results).toHaveLength(15);
  expect(more).toBeGreaterThan(100);
  expect(results.some((item: any) => item.chance === 'above')).toBe(true);
  expect(results.some((item: any) => item.chance === 'below')).toBe(true);
  for (const item of results) if (item.difference !== null) expect(item.difference).toBeCloseTo(item.your_score - item.last_score, 2);
});

test('asks for missing marks and never fills them in', async () => {
  const part = await ask({ bac: 'mathematics', programme: 'architecture', marks: { average: 15 } });
  expect(part.general_score).toBeNull();
  expect(part.missing_marks).toEqual(['maths', 'physics', 'biology', 'french', 'english']);
  expect(part.results[0].your_score).toBeNull();
  const known = await ask({ bac: 'mathematics', programme: 'architecture', fg: 150 });
  expect(known.results[0].your_score).toBeNull();
  expect(known.results[0].needs_marks.length).toBeGreaterThan(0);
  const sport = await ask({ bac: 'sciences', programme: '450', fg: 120 });
  expect(sport.notes.join()).toContain('does not define this mark');
});

test('the bonus: at home, else the nearest, else nothing; unsure is not counted', async () => {
  const kine = await ask({ bac: 'sciences', programme: 'kine', home: 'Tunis', marks: { average: 15, maths: 15, physics: 15, biology: 15, french: 15, english: 15 } });
  expect(kine.results.find((item: any) => item.region === 'Tunis')).toMatchObject({ bonus: 'unsure' });
  const names = (national: string, bac: number, home: string) => [...bonusRegions(national, bac, data.regions.indexOf(home))].map((at) => data.regions[at]);
  expect(names('301', 0, 'Sfax')).toEqual(['Sfax']);
  expect(names('301', 0, 'Kébili')).toEqual(['Gabès']);
  expect((await ask({ bac: 'arts', programme: 'droit' })).results[0].bonus).toBe('home not given');
});

test('refuses what it cannot answer', async () => {
  await expect(ask({ bac: 'arts', programme: 'astrologie quantique' })).rejects.toThrow('do not guess');
  await expect(ask({ bac: 'sport', programme: 'génie civil' })).rejects.toThrow('not open to the sport bac');
  await expect(ask({ bac: 'sciences', programme: 'médecine', where: 'Gabès' })).rejects.toThrow('It exists in');
  await expect(ask({ bac: 'arts', where: 'Zzzz' })).rejects.toThrow('not a place');
  await expect(ask({ bac: 'arts', home: 'Zzzz' })).rejects.toThrow('was not recognised');
  await expect(ask({ bac: 'arts', programme: '99999' })).rejects.toThrow('not a code');
  await expect(ask({ bac: 'arts', marks: { average: 25 } })).rejects.toThrow();
  await expect(ask({ bac: 'arts', marks: { mathematics: 12 } })).rejects.toThrow();
  await expect(ask({ programme: 'droit' })).rejects.toThrow();
  const later = await connect({ now: () => new Date('2027-08-20T08:00:00Z') });
  expect((await later.call('tunisia_university_scores', { bac: 'arts', programme: 'droit' })).data.notes.join()).toContain('Out of date');
});

test('the data is whole', () => {
  const rows = data.programmes.flatMap((item: any) => item[2]);
  expect(data.programmes).toHaveLength(723);
  expect(rows).toHaveLength(3276);
  expect(rows.filter((row: any) => row[2] > 0)).toHaveLength(2116);
  for (const row of rows as number[][]) for (const score of [row[2]!, row[3]!]) expect(score === 0 || (score > 60 && score < 230)).toBe(true);
  for (const formula of data.formulas) for (const [weight, subject] of readFormula(formula).parts) expect(weight > 0 && subject !== undefined, formula).toBe(true);
  for (const [code] of data.programmes as any[]) expect(programmes[code.slice(2)], code).toBeDefined();
  expect(data.distances.map((row) => row.length)).toEqual(data.regions.map((_, at) => at));
});
