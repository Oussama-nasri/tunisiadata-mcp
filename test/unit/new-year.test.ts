import { expect, test } from 'vitest';
import { changeIds, homeDuty, input, newYear, pensionCharges, people, solarSaving } from '../../src/tools/new-year.ts';
import { languages } from '../../src/tools/paperwork.ts';
import { payslip } from '../../src/tools/salary.ts';
import { connect } from '../helpers.ts';

const on = (day: string, asked: Record<string, unknown>) => newYear({ now: () => new Date(`${day}T08:00:00Z`) }, input.parse(asked));
const ask = (asked: Record<string, unknown>) => on('2027-01-02', asked);

test('first home: the accountants’ worked example, a villa of 350 m² for 2 million dinars', () => {
  expect(homeDuty(2_000_000, 350)).toBeCloseTo(36_000, 2);
  expect(homeDuty(200_000, 120)).toBe(2_000);
  expect(ask({ who: 'home_buyer', home_price: 200_000, home_size: 120 }).yours).toEqual({ what: 'home_duty', before: 10_000, after: 2_000, difference: 8_000, per: 'once' });
});

test('pension: the accountants’ worked example, 15,714 dinars a year', () => {
  expect(pensionCharges(15_714, 0.25, 0)).toBe(1_196.5);
  expect(pensionCharges(15_714, 0.3, 0.01)).toBeCloseTo(1_000 + 110, 0);
  const { before, after, difference } = ask({ who: 'retired', pension_monthly: 1_309.5 }).yours!;
  expect(after - before!).toBeCloseTo(difference, 3);
  expect(difference).toBeGreaterThan(0);
  expect(ask({ who: 'retired', pension_monthly: 400 }).yours).toMatchObject({ before: 400, after: 400, difference: 0 }); // too small to be taxed
});

test('pay: only the solidarity rate moves', () => {
  const { yours } = ask({ who: 'employee', gross_monthly: 1_500 });
  expect(yours!.difference).toBeCloseTo((-payslip(1_500, 12, 0, 0.01).taxable * 0.005) / 12, 2);
  expect(ask({ who: 'employee' }).yours).toBeNull();
});

test('solar: never over 1,000 dinars for each, and nothing for someone who pays no tax', () => {
  expect(solarSaving(3_000, [20_000])).toBe(1_000);
  expect(solarSaving(3_000, [20_000, 20_000])).toBe(2_000);
  expect(solarSaving(2_500, [1_000])).toBeCloseTo(300, 2);
  expect(solarSaving(450, [9_000])).toBe(0);
});

test('figures that do not fit are refused, not dropped', () => {
  expect(() => ask({ who: 'farmer', gross_monthly: 900 })).toThrow('employee or solar');
  expect(() => ask({ who: 'home_buyer', home_price: 100_000 })).toThrow('together');
  expect(() => ask({ who: 'solar', solar_cost: 9_000 })).toThrow('gross_monthly');
});

test('every person has changes, in each language, and every change belongs to somebody', () => {
  const seen = new Set<string>();
  for (const who of people) for (const language of languages) {
    const answer = ask({ who, language });
    expect(answer.changes.length, who).toBeGreaterThan(0);
    for (const one of [...answer.changes, ...answer.for_everyone]) {
      seen.add(one.id);
      for (const text of [one.title, one.after, one.before ?? 'x', one.todo ?? 'x']) expect(text, one.id).toBeTruthy();
      expect(/[\u0600-\u06ff]/.test(one.after), one.id).toBe(language === 'ar');
      if (one.status === 'needs_decree') expect(one.source_url).toMatch(/^https:/);
    }
    const ids = [...answer.changes, ...answer.for_everyone].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  }
  expect([...seen].sort()).toEqual([...changeIds].sort());
});

test('a draft is not a law: leaving the country stays at 60 dinars', () => {
  expect(ask({ who: 'abroad' }).unchanged.find(({ id }) => id === 'travel_tax')!.text).toContain('stays 60 dinars');
});

test('the family car still waits for a decree, and the answer says so', () => {
  const answer = ask({ who: 'car_buyer' });
  expect(answer.changes[0]).toMatchObject({ id: 'family_car', status: 'needs_decree' });
  expect(answer.notes.join(' ')).toContain('nobody can ask for it yet');
  expect(ask({ who: 'retired' }).notes.join(' ')).not.toContain('needs_decree');
});

test('dates: before the year, after a deadline, months later and the year after', () => {
  expect(on('2026-12-28', { who: 'employee' }).started).toBe(false);
  const rne = (day: string) => on(day, { who: 'shop_owner' }).changes.find(({ id }) => id === 'rne')!;
  expect(rne('2027-06-29').days_left).toBe(1);
  expect(rne('2027-07-01').days_left).toBe(-1);
  expect(ask({ who: 'farmer' }).notes.join(' ')).not.toContain('last looked for');
  expect(on('2027-05-01', { who: 'farmer' }).notes[0]).toContain('last looked for');
  expect(on('2028-02-01', { who: 'farmer' }).notes[0]).toContain('out of date');
});

test('over MCP, with an unknown field refused', async () => {
  const { call } = await connect({});
  expect((await call('tunisia_new_rules_2027', { who: 'solar', gross_monthly: 2_000, solar_cost: 8_000, language: 'ar' })).data).toMatchObject({ freshness: 'calculated', yours: { what: 'solar_saving', after: 1_000 } });
  expect((await call('tunisia_new_rules_2027', { who: 'employee', salary: 900 })).error).toBeDefined();
});
