import { expect, test } from 'vitest';
import { addMonths } from '../../src/tools/customs.ts';
import { connect } from '../helpers.ts';

const { call } = await connect(); // 28 December 2026
const ask = async (input: Record<string, unknown>) => {
  const { data, error } = await call('tunisia_customs', input);
  if (error) throw new Error(error);
  return data;
};
const abroad = { years_abroad: 6, days_in_tunisia: 60, age: 40 };
const rule = (answer: any, id: string) => answer.checks.find((check: any) => check.rule === id)?.met;

test('counts months without skipping a short one', () => {
  expect(addMonths('2024-02-29', 60)).toBe('2029-02-28');
  expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
  expect(addMonths('2026-12-28', 12)).toBe('2027-12-28');
});

test('checks a car against each rule', async () => {
  const good = { topic: 'car', ...abroad, last_entry: '2026-12-20', first_registration: '2022-03-01', engine: 'diesel', cc: 1968 };
  const answer = await ask(good);
  expect(answer).toMatchObject({ result: 'rules_met', choices: [{ choice: 'total', pay_percent: 0, plate: 'RS', can_sell: false }, { choice: 'partial', pay_percent: 25, can_sell: true }] });
  expect(answer.dates).toEqual([{ what: 'finish_by', date: '2028-12-20' }, { what: 'vehicle_too_old_after', date: '2027-03-01' }]);
  expect(rule(await ask({ ...good, arrival: '2027-03-01' }), 'vehicle_age')).toBe(true);
  expect(rule(await ask({ ...good, arrival: '2027-03-02' }), 'vehicle_age')).toBe(false);
  expect(rule(await ask({ ...good, days_in_tunisia: 183 }), 'days_in_tunisia')).toBe(true);
  expect(await ask({ ...good, days_in_tunisia: 184 })).toMatchObject({ result: 'rule_not_met' });
  expect(rule(await ask({ ...good, years_abroad: 1.5 }), 'years_abroad')).toBe(false);
  expect(rule(await ask({ ...good, last_benefit: '2017-06-01' }), 'not_used_before')).toBe(false);
  expect(rule(await ask({ ...good, last_benefit: '2016-06-01' }), 'not_used_before')).toBe(true);
});

test('pays 25 or 30 percent by engine, and does not guess without one', async () => {
  const share = async (more: Record<string, unknown>) => (await ask({ topic: 'car', ...more })).choices[1].pay_percent;
  expect(await share({ engine: 'petrol', cc: 2000 })).toBe(25);
  expect(await share({ engine: 'petrol', cc: 2001 })).toBe(30);
  expect(await share({ engine: 'diesel', cc: 2500 })).toBe(25);
  expect(await share({ engine: 'diesel', cc: 2501 })).toBe(30);
  expect(await share({ engine: 'electric' })).toBe(25);
  expect(await share({ engine: 'diesel' })).toBeNull();
  expect(await ask({ topic: 'car' })).toMatchObject({ result: 'more_needed' });
});

test('gifts and furniture have their own amounts', async () => {
  expect(await ask({ topic: 'gifts', ...abroad, value: 5000 })).toMatchObject({ result: 'rules_met', tax_free_up_to: 5000, above_it: 0 });
  expect(await ask({ topic: 'gifts', ...abroad, value: 6200 })).toMatchObject({ result: 'rule_not_met', above_it: 1200 });
  expect(await ask({ topic: 'household', ...abroad, value: 50000, last_entry: '2024-12-27' })).toMatchObject({ result: 'rule_not_met', dates: [{ what: 'finish_by', date: '2026-12-27' }] });
});

test('a visiting car, cash and limits', async () => {
  expect((await ask({ topic: 'visit_car', arrival: '2027-07-15' })).dates).toEqual([{ what: 'permit_until', date: '2027-10-15' }, { what: 'permit_longest', date: '2028-07-15' }]);
  expect((await ask({ topic: 'cash', value: 20000 })).cash.must_declare).toBe(true);
  expect((await ask({ topic: 'cash', value: 19999 })).cash.must_declare).toBe(false);
  expect(await ask({ topic: 'limits' })).toMatchObject({ result: 'information', allowed: { cigarettes: 200, alcohol_over_25_litres: 1 } });
});

test('refuses details that do not fit', async () => {
  await expect(ask({ topic: 'gifts', engine: 'petrol' })).rejects.toThrow('does not belong');
  await expect(ask({ topic: 'car', last_entry: '2027-05-01' })).rejects.toThrow('future');
  await expect(ask({ topic: 'car', first_registration: '2027-05-01' })).rejects.toThrow('before it was first registered');
});
