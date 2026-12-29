import { expect, test } from 'vitest';
import { amounts, levels, limit, officeOf } from '../../src/tools/student.ts';
import { regions } from '../../src/tools/university.ts';
import { connect } from '../helpers.ts';

const { call } = await connect();
const ask = async (input: Record<string, unknown> = {}) => {
  const { data, error } = await call('tunisia_student_life', input);
  if (error) throw new Error(error);
  return data;
};

test('the yearly amounts fit the monthly ones: 11 months, or 12 for a doctorate', async () => {
  for (const id of levels) expect(amounts[id][1], id).toBe(amounts[id][0] * (id === 'phd' ? 12 : 11));
  for (const id of ['licence', 'later_years', 'master_1'] as const) expect(amounts[id][2]).toBe(amounts[id][0] * 10 * 0.8);
  expect(limit.now).toBe(Math.floor(12 * 554.736));
  const { scholarships, income_check, apply, office, housing, meals } = await ask();
  expect(scholarships.map((item: any) => item.per_year)).toEqual([1320, 1760, 1760, 2200, 3000]);
  expect([income_check, apply, office, housing.age_ok, housing.far_enough]).toEqual([null, null, null, null, null]);
  expect(meals).toEqual({ meal: 0.2, snack: 0.5 });
});

test('works out the income that counts', async () => {
  const family = { income: 6800, students: 2, siblings: 1, home: 'Gafsa', study: 'Tunis' };
  expect((await ask(family)).income_check).toMatchObject({ kilometres: 337, deductions: 587, counted: 6213, result: 'under' });
  const near = await ask({ ...family, income: 7100 });
  expect(near.income_check).toMatchObject({ counted: 6513, result: 'between' });
  expect(near.notes.join()).toContain('advise to apply');
  const over = await ask({ ...family, income: 9000 });
  expect(over.income_check.result).toBe('over');
  expect(over.notes.join()).toContain('do not present it as a rule');
  expect((await ask({ income: 50 })).income_check).toMatchObject({ kilometres: null, deductions: 100, counted: 0 });
  expect((await ask({ income: 7000, disabled: 1, siblings: 2 })).income_check.deductions).toBe(300);
});

test('dates only for the office whose notice was read', async () => {
  // Frozen at 28 December 2026.
  expect(await ask({ study: 'Bizerte' })).toMatchObject({ office: { id: 'north' }, apply: { online_until: '2026-12-31', post_until: '2027-01-15', days_left: 3 } });
  expect((await ask({ study: 'Tunis', year_of_study: 'phd' })).apply).toMatchObject({ online_until: '2027-05-15', post_until: '2027-05-31' });
  for (const [study, id] of [['Sousse', 'centre'], ['Sfax', 'south']]) {
    const { office, apply, notes } = await ask({ study });
    expect([office.id, apply]).toEqual([id, null]);
    expect(notes.join()).toContain('northern office only');
  }
  for (const region of regions) expect(officeOf(region), region).toBeTruthy();
});

test('housing: age and distance, unsure when it is close', async () => {
  const far = async (home: string, study: string) => (await ask({ home, study })).housing.far_enough;
  expect(await far('Gafsa', 'Tunis')).toBe(true);
  expect(await far('Ariana', 'Tunis')).toBe(false);
  expect(await far('Monastir', 'Sousse')).toBeNull();
  expect([(await ask({ age: 26 })).housing.age_ok, (await ask({ age: 27 })).housing.age_ok]).toEqual([true, false]);
});

test('warns about scams, refuses unknown places and later years', async () => {
  expect((await ask()).notes.join()).toContain('PIN');
  await expect(ask({ home: 'Atlantis' })).rejects.toThrow('Ask in which governorate');
  const later = await connect({ now: () => new Date('2027-09-10T10:00:00Z') });
  expect((await later.call('tunisia_student_life', {})).error).toContain('do not guess');
});
