import { expect, test } from 'vitest';
import { bundles, home } from '../../src/tools/plans.ts';
import { connect } from '../helpers.ts';

const { call } = await connect();
const later = await connect({ now: () => new Date('2027-04-20T08:00:00Z') });
const ask = async (input: Record<string, unknown> = {}, using = call) => {
  const { data, error } = await using('tunisia_phone_plans', input);
  if (error) throw new Error(error);
  return data;
};

test('a bigger bundle of the same length never costs less', () => {
  for (const [id, rows] of Object.entries(bundles))
    for (const [size, dinars, days] of rows) for (const [bigger, price, length] of rows) if (bigger > size && length >= days) expect(price, `${id} ${size} ${bigger}`).toBeGreaterThanOrEqual(dinars);
  for (const plan of home) if (plan.promo) expect(plan.promo[0]).toBeLessThan(plan.dinars);
});

test('spreads a long bundle over its months, and still says what is paid at once', async () => {
  const { plans } = await ask({ gigabytes: 25 });
  expect(plans[0]).toMatchObject({ operator: 'Orange', per_month: 20.548, pay_at_once: 250, days: 365, gigabytes_per_month: 41.1 });
  expect(plans.find((plan: any) => plan.operator === 'Tunisie Telecom')).toMatchObject({ per_month: 25, gigabytes_per_month: 50, pay_at_once: 100, days: 120 });
  for (const plan of plans) expect(plan.gigabytes_per_month).toBeGreaterThanOrEqual(25);
});

test('drops a promotion after its last day', async () => {
  const fast = { kind: 'home', mbps: 100, operator: 'ooredoo' };
  expect((await ask(fast)).plans[0]).toMatchObject({ per_month: 64.9, commitment_months: 24, promotion: { until: '2026-12-31', normal_per_month: 99.9 } });
  const after = await ask(fast, later.call);
  expect(after.plans[0]).toMatchObject({ per_month: 99.9 });
  expect(after.plans[0].promotion).toBeUndefined();
  expect(after.notes[0]).toContain('112 days ago');
});

test('keeps to the budget, and says when nothing fits', async () => {
  for (const plan of (await ask({ kind: 'home', budget: 56 })).plans) expect(plan.per_month).toBeLessThanOrEqual(56);
  const { plans, notes } = await ask({ kind: 'home', mbps: 500, budget: 100 });
  expect(plans).toEqual([]);
  expect(notes.join()).toContain('No plan on record fits');
});

test('finds an operator in any spelling, and refuses what it does not have', async () => {
  for (const [asked, name] of [['أوريدو', 'Ooredoo'], ['ooredo', 'Ooredoo'], ['Télécom', 'Tunisie Telecom'], ['TT', 'Tunisie Telecom'], ['ORANGE', 'Orange']] as const) expect((await ask({ operator: asked })).plans[0].operator, asked).toBe(name);
  await expect(ask({ operator: 'gnet' })).rejects.toThrow('do not guess');
  await expect(ask({ operator: 'topnet' })).rejects.toThrow('home only');
  await expect(ask({ mbps: 50 })).rejects.toThrow('kind "home"');
  await expect(ask({ kind: 'home', gigabytes: 50 })).rejects.toThrow('mbps');
});
