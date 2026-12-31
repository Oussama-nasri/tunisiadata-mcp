import { expect, test } from 'vitest';
import privatePay from '../../src/data/private-pay.json' with { type: 'json' };
import { jobIds, isPublicOnly, tablesOf } from '../../src/tools/jobs.ts';
import { grossOf, leastFor } from '../../src/tools/paycheck.ts';
import { payslip } from '../../src/tools/salary.ts';
import { connect } from '../helpers.ts';

const { call } = await connect(); // 28 December 2026
const check = async (input: Record<string, unknown>) => {
  const { data, error } = await call('tunisia_pay_check', input);
  if (error) throw new Error(error);
  return data;
};
const verdict = async (input: Record<string, unknown>) => (await check(input)).verdict;

test('the minimum wage for each number of hours', () => {
  expect([48, 60, 40].map((hours) => leastFor(hours, 2026))).toEqual([554.736, 554.736, 470.251]);
  expect(leastFor(44, 2026)).toBe(508.508); // 554.736 × 44 / 48
  expect(leastFor(24, 2027)).toBe(291.2); // half of 582.4
  for (const year of [2026, 2027, 2028]) for (let hours = 1; hours < 60; hours++) expect(leastFor(hours + 1, year)).toBeGreaterThanOrEqual(leastFor(hours, year));
});

test('without a job: under, over, or it depends on the hours', async () => {
  const low = await check({ pay: 500, hours: 48 });
  expect([low.verdict, low.missing, low.tables]).toEqual(['under_minimum_wage', 54.736, []]);
  expect(await verdict({ pay: 500, hours: 40 })).toBe('reaches_minimum_wage');
  expect(await verdict({ pay: 500 })).toBe('depends_on_hours');
  expect(await verdict({ pay: 450 })).toBe('under_minimum_wage');
  expect(await verdict({ pay: 560, hours: 48 })).toBe('reaches_minimum_wage');
  expect(await verdict({ pay: 560, hours: 48, year: 2027 })).toBe('under_minimum_wage');
  expect(await verdict({ pay: 554, hours: 48 })).toBe('reaches_minimum_wage'); // rounded by the person
});

test('by the hour', async () => {
  expect((await check({ pay: 2.667, per: 'hour', hours: 48 })).gross_monthly).toBe(554.736);
  expect(await verdict({ pay: 2.667, per: 'hour', hours: 48 })).toBe('reaches_minimum_wage');
  expect(await verdict({ pay: 2.5, per: 'hour', hours: 20 })).toBe('under_minimum_wage');
  expect((await check({ pay: 2.667, per: 'hour', hours: 54 })).gross_monthly).toBe(554.736); // the rest is overtime
  expect((await call('tunisia_pay_check', { pay: 3, per: 'hour' })).error).toMatch(/how many hours/);
});

test('a hotel waiter in 2027, by hand from the table of May 2025', async () => {
  // Exécution, échelle 3: 757.016 to 1044.049, plus 139.66. Two raises of 5 %.
  const waiter = { job: 'serveur', level: 'échelle 3', hours: 48, year: 2027 };
  const answer = await check({ ...waiter, pay: 800 });
  const [level] = answer.tables[0].levels;
  expect(answer.tables[0].levels).toHaveLength(1);
  expect([level.base_first_step, level.allowances, level.first_step, level.last_step]).toEqual([834.61, 153.975, 988.585, 1305.039]);
  expect([answer.verdict, answer.missing]).toEqual(['under_table', 188.585]);
  expect(await verdict({ ...waiter, pay: 1100 })).toBe('depends_on_years');
  expect(await verdict({ ...waiter, pay: 1310 })).toBe('reaches_table');
  // The whole pay is enough, but the base alone is not.
  const hidden = await check({ ...waiter, pay: 1310, base: 700 });
  expect([hidden.verdict, hidden.missing]).toEqual(['under_table', 134.61]);
  expect(await verdict({ ...waiter, pay: 1310, base: 850 })).toBe('depends_on_years');
});

test('no level: every level is shown and none is chosen', async () => {
  const waiter = { job: 'waiter', hours: 48, year: 2026 };
  const answer = await check({ ...waiter, pay: 900 });
  expect(answer.verdict).toBe('depends_on_level');
  expect(answer.missing).toBeNull();
  expect(new Set(answer.tables[0].levels.map((one: any) => one.result)).size).toBeGreaterThan(1);
  expect(answer.notes.join(' ')).toContain('Do not choose for them');
  expect(await verdict({ ...waiter, pay: 700 })).toBe('under_table');
  expect(await verdict({ ...waiter, pay: 9000 })).toBe('reaches_table');
});

test('tables by the hour, and part time', async () => {
  // Building, manœuvre ordinaire: 2.925 an hour, table of 2024, one raise: 3.071 × 208 = 638.768. Allowance 98.335 → 103.252.
  const mason = await check({ job: 'maçon', level: 'manœuvre ordinaire', pay: 742.02, hours: 48 });
  expect(mason.tables[0].levels[0]).toMatchObject({ base_first_step: 638.768, allowances: 103.252, first_step: 742.02, last_step: 742.02, result: 'reaches' });
  const half = await check({ job: 'maçon', level: 'manœuvre ordinaire', pay: 371.01, hours: 24 });
  expect([half.verdict, half.tables[0].levels[0].first_step]).toEqual(['reaches_table', 371.01]);
  expect(half.overtime.rates).toEqual([{ over: null, percent: 50 }]);
  // 40 hours in a table paid by the month: the lower reading first, the whole table last.
  const forty = (await check({ job: 'serveur', level: 'échelle 3', pay: 800, hours: 40 })).tables[0].levels[0];
  expect(forty.base_first_step).toBe(662.389); // 757.016 × 1.05 × 40 / 48
  expect(forty.last_step).toBe(1242.894); // (1044.049 + 139.66) × 1.05
});

test('a table under the minimum wage gives way to it', async () => {
  const driver = await check({ job: 'chauffeur livreur', pay: 560, hours: 48, year: 2028 });
  for (const table of driver.tables) for (const level of table.levels) expect(level.base_first_step).toBeGreaterThanOrEqual(611.52);
  expect(driver.notes.join(' ')).toMatch(/Old table: .*2017/);
});

test('overtime', async () => {
  const long = (await check({ pay: 600, hours: 54 })).overtime;
  expect(long).toEqual({ hours_a_week: 6, at_least: 121.349, rates: [{ over: 48, percent: 75 }], over_the_limit: false }); // 26 h × 2.667 × 1.75
  expect((await check({ pay: 600, hours: 40 })).overtime).toMatchObject({ hours_a_week: 0, rates: [{ over: 40, percent: 25 }, { over: 48, percent: 50 }] });
  const insurer = (await check({ job: 'assurance', pay: 2500, hours: 50 })).overtime;
  expect(insurer.rates).toEqual([{ over: 40, percent: 25 }, { over: 48, percent: 50 }]);
  expect(insurer.hours_a_week).toBe(10);
  expect(insurer.at_least).toBeCloseTo((8 * 52 / 12) * 2.667 * 1.25 + (2 * 52 / 12) * 2.667 * 1.5, 2);
  expect((await check({ job: 'guard', pay: 800, hours: 60 })).overtime).toMatchObject({ hours_a_week: 0, over_the_limit: false });
  expect((await check({ pay: 800, hours: 70 })).overtime.over_the_limit).toBe(true);
});

test('a net pay is turned into a gross and called approximate', async () => {
  for (const [year, css] of [[2026, 0.005], [2027, 0.01]] as const) for (const net of [300, 500, 900, 2500, 9000]) expect(payslip(grossOf(net, year), 12, 0, css).net / 12).toBeCloseTo(net, 2);
  const answer = await check({ pay: 480, pay_is: 'net', hours: 48 });
  expect(answer.approximate).toBe(true);
  expect(answer.gross_monthly).toBeGreaterThan(520);
  expect(answer.verdict).toBe('under_minimum_wage');
});

test('refuses what it cannot compare', async () => {
  const error = async (input: Record<string, unknown>) => (await call('tunisia_pay_check', input)).error;
  expect(await error({ pay: 1500, job: 'police' })).toMatch(/tunisia_job_salary/);
  expect(await error({ pay: 1500, job: 'waiter', level: 'niveau 77' })).toMatch(/Levels: Services; /);
  expect(await error({ pay: 1500, level: 'catégorie 4' })).toMatch(/without the job/);
  expect(await error({ pay: 500, base: 900 })).toMatch(/base pay is higher/);
  expect(await error({ pay: 500, year: 2030 })).toMatch(/do not guess/);
  expect(await error({ pay: 500, salary: 3 })).toBeTruthy();
});

test('never accuses, and says what to do', async () => {
  for (const input of [{ pay: 300, hours: 48 }, { pay: 900, job: 'developer', hours: 40 }, { pay: 900, job: 'infirmier', hours: 48 }]) {
    const answer = await check(input);
    expect(answer.steps.join(' ')).toContain('labour inspection');
    expect(answer.notes[0]).toContain('not legal advice');
  }
  expect((await check({ pay: 900, job: 'developer', hours: 40 })).notes.join(' ')).toContain('do not say that all is fine');
});

test('every level of every private job can be asked by its own name', async () => {
  const tried = new Set<string>();
  for (const id of jobIds.filter((one) => !isPublicOnly(one)))
    for (const table of tablesOf(id)) for (const [fr, ar] of table.levels) for (const level of [fr, ar]) {
      if (tried.has(table.en + level)) continue;
      tried.add(table.en + level);
      const answer = await check({ pay: 1000, hours: 48, job: id, level });
      for (const one of answer.tables.flatMap((each: any) => each.levels)) expect([one.level, one.level_ar]).toContain(level);
    }
  expect(tried.size).toBeGreaterThanOrEqual(Object.values(privatePay.sectors).flatMap((sector) => sector.levels).length);
});
