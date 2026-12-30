import { expect, test } from 'vitest';
import data from '../../src/data/jobs.json' with { type: 'json' };
import { strings } from '../../src/site/strings.ts';
import { findJob, jobIds, jobNames } from '../../src/tools/jobs.ts';
import { connect } from '../helpers.ts';

const { call } = await connect();
const pay = async (input: Record<string, unknown>) => (await call('tunisia_job_salary', input)).data;
const grid: Record<string, [number, number]> = { A1: [611, 887], A2: [521.25, 737.25], A3: [443, 641], B: [360.25, 492.25], C: [300.75, 396.75], D: [270.75, 342.75] };

test('jobs: every name on the site finds its own job', () => {
  for (const language of ['en', 'fr', 'ar'] as const) for (const { id, name } of jobNames(language)) expect([name, findJob(name)]).toEqual([name, id]);
  for (const id of jobIds) expect(findJob(id)).toBe(id);
});

test.each([
  ['prof de lycée', 'secondary_teacher'], ['ostedh thanawi', 'secondary_teacher'], ['أستاذ ثانوي', 'secondary_teacher'], ['professeur d’enseignement secondaire', 'secondary_teacher'], ['English teachers', 'secondary_teacher'],
  ['instituteur', 'primary_teacher'], ['معلم', 'primary_teacher'], ['professeur des écoles primaires', 'primary_teacher'], ['nurses', 'nurse'], ['infirmière à Sfax', 'nurse'], ['ممرضة', 'nurse'], ['tbib', 'doctor'],
  ['médecins', 'doctor'], ['médecin spécialiste', 'specialist_doctor'], ['طبيب أسنان', 'dentist'], ['sage-femme', 'health_technician'], ['ingénieur', 'engineer'], ['مهندس معماري', 'architect'],
  ['policier', 'police'], ['maître assistant', 'university_teacher'], ['university professor', 'university_teacher'], ['infirmie', 'nurse'],
])('jobs: "%s" is %s', (asked, id) => expect(findJob(asked)).toBe(id));

test('jobs: a vague or a private job is never guessed', async () => {
  for (const asked of ['teacher', 'prof', 'أستاذ', 'enseignant']) expect(() => findJob(asked)).toThrow(/Ask which one/);
  for (const asked of ['plumber', 'waiter in a hotel', 'سائق تاكسي', 'comptable']) expect(() => findJob(asked)).toThrow(/do not guess a salary/);
  expect((await call('tunisia_job_salary', { job: 'nurse', year: 2025 })).error).toMatch(/2026, 2027, 2028, not of 2025/);
});

test('jobs: base pay follows the official grid, and every rank has an allowance', () => {
  for (const [id, job] of Object.entries(data.jobs)) {
    for (const rank of job.ranks) {
      const [first, last] = grid[rank.category]!;
      expect(rank.base[0]).toBeGreaterThanOrEqual(first);
      expect([id, rank.base[1]]).toEqual([id, last]);
      expect(rank.allowance).toBeGreaterThan(700);
      expect(rank.ar).toMatch(/^[\u0600-\u06ff\s]+$/);
    }
  }
});

test('jobs: a secondary school teacher, year after year', async () => {
  const [now, next, last] = [await pay({ job: 'secondary teacher' }), await pay({ job: 'secondary teacher', year: 2027 }), await pay({ job: 'secondary teacher', year: 2028 })];
  // 521.25 of base pay, 573 set in 2013 and 1,283 today, 90 + 150 of special allowance, 120 in 2026
  expect(now.ranks[0]).toMatchObject({ category: 'A2', gross: { first_step: 2164.25, last_step: 2380.25 }, raise: 120 });
  expect(next.ranks[0].gross.first_step).toBe(2284.25);
  expect(last.ranks[0].gross.first_step).toBe(2404.25);
  expect(last.notes.join()).toContain('not voted yet');
  expect(now.hours).toEqual({ weekly: 18, kind: 'teaching', after_20_years: 16, after_25_years: 15 });
  expect(now.averages_2025).toEqual([{ category: 'A2', gross: 2387.5 }, { category: 'A1', gross: 3106.7 }]);
  // By hand for 2026: 25,971 a year, 3,363.24 of contributions, 2,000 of expenses, 20,608 taxable, 3,432.40 of tax, 103.04 of solidarity
  expect(now.ranks[0].net.first_step).toBeCloseTo((25_971 - 3_363.245 - 3_432.4 - 103.04) / 12, 2);
  const family = await pay({ job: 'secondary teacher', head_of_family: true, children: 2 });
  expect(family.ranks[0].net.first_step - now.ranks[0].net.first_step).toBeCloseTo((500 * 0.3 - 0) / 12, 0);
});

test('jobs: raises follow the category', async () => {
  const at = async (year: number) => Object.fromEntries((await pay({ job: 'greffier', year })).ranks.map((rank: any) => [rank.category, rank.raise]));
  expect(await at(2026)).toEqual({ D: 90, C: 90, B: 100, A3: 100, A2: 120, A1: 120 });
  expect(await at(2027)).toEqual({ D: 90, C: 90, B: 105, A3: 105, A2: 120, A1: 120 });
});

test('jobs: no reliable pay means no figure', async () => {
  for (const job of ['police', 'army', 'judge', 'agrégé', 'pe teacher', 'state worker', 'resident']) {
    const answer = await pay({ job });
    expect(answer.ranks).toEqual([]);
    expect(answer.notes.join()).toContain('do not guess');
  }
  expect((await pay({ job: 'police' })).averages_2025).toEqual([]);
  expect((await pay({ job: 'agrégé' })).hours.weekly).toBe(15);
});

test('jobs: the whole list, best start first, as many as the site says', async () => {
  const { jobs, job, ranks } = await pay({});
  expect([job, ranks, jobs.length]).toEqual([null, [], jobIds.length]);
  const known = jobs.filter((one: any) => one.gross);
  expect(known.map((one: any) => one.gross.start)).toEqual(known.map((one: any) => one.gross.start).toSorted((a: number, b: number) => b - a));
  for (const lang of ['en', 'fr', 'ar'] as const) expect(strings[lang].tools.list.jobs.covers).toContain(String(known.length));
});
