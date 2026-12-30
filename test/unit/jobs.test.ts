import { expect, test } from 'vitest';
import data from '../../src/data/jobs.json' with { type: 'json' };
import marketPay from '../../src/data/market-pay.json' with { type: 'json' };
import privatePay from '../../src/data/private-pay.json' with { type: 'json' };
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
  ['caissière', 'seller'], ['supermarket cashier', 'seller'], ['plombier', 'builder'], ['عساس', 'guard'], ['gardien d’école', 'state_worker'], ['bank teller', 'bank_clerk'], ['ingénieur informatique', 'developer'], ['waiter in a hotel', 'waiter'],
  ['comptable', 'accountant'], ['call center', 'call_centre'], ['pharmacien', 'pharmacist'], ['préparateur en pharmacie', 'pharmacy_assistant'], ['femme de ménage', 'cleaner'],
  ['software engineer', 'developer'], ['مهندس إعلامية', 'developer'], ['AI engineer', 'ai_engineer'], ['ingénieur IA', 'ai_engineer'], ['data scientist', 'data_scientist'], ['software architect', 'software_architect'], ['architecte', 'architect'], ['chemical engineers', 'chemical_engineer'], ['ingénieur chimiste', 'chemical_engineer'], ['مهندس مدني', 'civil_engineer'],
  ['ingénieur électricien', 'electrical_engineer'], ['électricien', 'builder'], ['mécanicien', 'mechanic'], ['mechanical engineer', 'mechanical_engineer'], ['محامي', 'lawyer'], ['magasinier', 'warehouse_worker'], ['agent de sécurité', 'guard'], ['chef de projet', 'project_manager'],
])('jobs: "%s" is %s', (asked, id) => expect(findJob(asked)).toBe(id));

test('jobs: a vague or an unknown job is never guessed', async () => {
  for (const asked of ['teacher', 'prof', 'أستاذ', 'enseignant', 'private school teacher', 'prof dans une école privée']) expect(() => findJob(asked)).toThrow(/Ask which one/);
  for (const asked of ['taxi driver', 'سائق تاكسي', 'farmer', 'footballer']) expect(() => findJob(asked)).toThrow(/do not guess a salary/);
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
  const inFirms = jobs.filter((one: any) => one.sector === 'private');
  for (const lang of ['en', 'fr', 'ar'] as const) expect(strings[lang].tools.list.jobs.covers).toContain(String(inFirms.length));
  // The README says 16 sectors, 18 private jobs with a table, 50 with market figures and 2 with neither.
  expect([Object.keys(privatePay.sectors).length, inFirms.filter((one: any) => one.private_minimum).length, jobs.filter((one: any) => one.market).length, inFirms.filter((one: any) => !one.private_minimum && !one.market).map((one: any) => one.id).toSorted()]).toEqual([16, 18, 50, ['cleaner', 'hairdresser']]);
});

test('private pay: every table is complete and climbs', () => {
  for (const [id, sector] of Object.entries(privatePay.sectors)) {
    expect(sector.gazette).toMatch(/^JORT \d+, \d{4}-\d\d-\d\d$/);
    expect(sector.since).toMatch(/^20\d\d-\d\d-01$/);
    expect(new URL(sector.url).hostname).toMatch(/^(paie-tunisie|chaexpert)\.com$/);
    const seen: Record<string, number> = {};
    for (const [fr, ar, group, first, last] of sector.levels as [string, string, string, number, number][]) {
      expect(ar).toMatch(/^[\u0600-\u06ff\s\d()]+$/);
      expect([id, fr, last >= first, first > (seen[group] ?? 0)]).toEqual([id, fr, true, true]);
      seen[group] = first;
      expect(sector.hourly ? first < 12 : first > 390).toBe(true);
      if (sector.allowances) expect((sector.allowances as Record<string, number>)[group]).toBeGreaterThan(30);
    }
  }
});

test('private pay: 5 % a year on the last table, by hand', async () => {
  const at = async (job: string, year: number) => (await pay({ job, year })).private[0];
  // Shops, worker (10): 768.982 since 2024
  expect((await at('cashier', 2026)).levels[1].base.first_step).toBe(807.431);
  expect((await at('cashier', 2027)).levels[1].base.first_step).toBe(847.803);
  expect((await at('cashier', 2026)).levels[1].allowances).toBe(93.599);
  // Garages, by the hour: 3.119 x 1.05 = 3.275, 208 hours
  expect((await at('mechanic', 2026)).levels[0].base.first_step).toBe(681.2);
  // Clothing: its table already starts in 2026, so the 5 % begin in 2027
  expect((await at('seamstress', 2026)).levels[0].base.first_step).toBeCloseTo(3.248 * 208, 3);
  expect((await at('seamstress', 2027)).levels[0].base.first_step).toBe(709.28);
  const guard = (await at('guard', 2026)).levels[0];
  expect(guard).toMatchObject({ base: { first_step: 625.455 }, allowances: 42, minimum_wage_applies: false });
  // 667.455 a month: 8,009.46 a year, 775.32 of CNSS, 723.41 of expenses, 6,511 taxable, 226.65 of tax, 32.56 of solidarity
  expect(guard.net.first_step).toBeCloseTo((8_009.46 - 775.316 - 226.65 - 32.555) / 12, 2);
});

test('private pay: never under the minimum wage, and old tables are named', async () => {
  for (const [year, smig] of [[2026, 554.736], [2027, 582.4], [2028, 611.52]] as const) {
    const { private: [table], notes, minimum_wage } = await pay({ job: 'lorry driver', year });
    expect(minimum_wage.hours_48).toBe(smig);
    expect(table.levels[0]).toMatchObject({ base: { first_step: smig }, minimum_wage_applies: true });
    expect(notes.join()).toContain('dates from 2017');
  }
  expect((await pay({ job: 'cashier' })).notes.join()).not.toContain('dates from');
});

test('private pay: public and private side by side, or only a survey', async () => {
  const nurse = await pay({ job: 'nurse' });
  expect([nurse.ranks.length > 0, nurse.private[0].sector, nurse.survey_2022[0].average]).toEqual([true, 'Private clinics', 901]);
  expect((await pay({ job: 'primary teacher' })).private[0].levels.map((level: any) => level.level_ar)).toContain('معلم');
  const developer = await pay({ job: 'développeur' });
  expect([developer.ranks, developer.private, developer.averages_2025, developer.survey_2022.length]).toEqual([[], [], [], 2]);
  expect(developer.notes.join()).toContain('do not turn them into the pay of this job');
  expect(developer.source.url).toContain('ins.tn');
  expect(developer.market).toMatchObject({ lowest: 1200, median_asked: 1000, highest: 7500, pay: 'gross' });
  expect((await pay({ job: 'cashier' })).source.url).toContain('paie-tunisie.com');
});

test('market pay: every range climbs, and every source and job exists', () => {
  for (const [id, { asked, ranges }] of Object.entries(marketPay.jobs)) {
    expect(jobIds).toContain(id);
    expect(asked !== null || ranges.length > 0).toBe(true);
    if (asked) expect(Object.keys(marketPay.asked)).toContain(asked);
    const pays = new Set(ranges.map(({ source }) => marketPay.sources[source as keyof typeof marketPay.sources].pay));
    expect([id, pays.size <= 1, pays.has('unknown')]).toEqual([id, true, false]);
    for (const { ar, levels } of ranges) {
      expect(ar).toMatch(/^[\u0600-\u06ff\s]+$/);
      const [starting, experienced, senior] = levels as [number[] | null, number[], (number | null)[]];
      if (starting) expect(starting[1]! > starting[0]!).toBe(true);
      expect([id, experienced[1]! > experienced[0]!, senior[0]! >= experienced[1]!, (senior[1] ?? Infinity) > senior[0]!]).toEqual([id, true, true, true]);
    }
  }
  for (const one of Object.values(marketPay.asked)) expect(one.quarter < one.median && one.median < one.three_quarters).toBe(true);
  for (const { url, updated } of Object.values(marketPay.sources)) expect([new URL(url).hostname, updated.slice(0, 5)]).toEqual(['www.tanitjobs.com', '2026-']);
});

test('market pay: lowest, median and highest, with who is counted', async () => {
  const chemist = await pay({ job: 'chemical engineer' });
  expect(chemist.market).toMatchObject({ lowest: 1500, experienced: { low: 2200, high: 4000 }, median_asked: 1300, highest: 7500, pay: 'net', asked: { who: 'engineers of all kinds', by_experience: { under_1_year: 1200, over_5: 2000 } } });
  expect(chemist.source.url).toContain('tanitjobs.com');
  expect(chemist.notes.join()).toMatch(/not official.*what candidates ask for, not what they are paid.*engineers of all kinds, not for this job alone/);
  expect((await pay({ job: 'AI engineer' })).market).toMatchObject({ lowest: 1800, experienced: { low: 3000, high: 6000 }, highest: 12000, pay: 'gross' });
  expect((await pay({ job: 'nurse' })).market).toMatchObject({ lowest: null, median_asked: 800, highest: null, pay: 'unknown', ranges: [] });
  expect((await pay({ job: 'cleaner' })).market).toBeNull();
  expect((await pay({ job: 'developer' })).market.experienced).toEqual({ low: 1800, high: 4200 });
});
