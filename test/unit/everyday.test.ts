import { expect, test } from 'vitest';
import { findPlace } from '../../src/places.ts';
import { calculate } from '../../src/tools/prayer.ts';
import { familyDeduction, payslip } from '../../src/tools/salary.ts';
import { connect, fakeFetch, fixture } from '../helpers.ts';

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

test('gives the official prayer times, and says when it is Ramadan', async () => {
  const { fetch, asked } = fakeFetch({ 'meteo.tn': fixture('inm') });
  const { call } = await connect({ fetch });
  const { data } = await call('tunisia_prayer_times', { place: 'sfa9es', date: '2027-02-15' });
  expect(data).toMatchObject({ place: 'Sfax', official: true, freshness: 'published', fajr: '05:38', maghrib: '18:02', ramadan: true });
  expect(asked.map(String)).toEqual(['https://www.meteo.tn/horaire_gouvernorat/2027-02-15/359/632']);
});

test.each([
  ['is down', {}, 503],
  ['changes its format', { data: { sobh: '5h38' } }, 200],
  ['answers for another day', fixture('inm'), 200],
])('calculates prayer times when INM %s', async (_, body, status) => {
  const { call } = await connect(fakeFetch({ 'meteo.tn': body }, status));
  const { data } = await call('tunisia_prayer_times', { place: 'Sfax' });
  expect(data).toMatchObject({ date: '2026-12-28', official: false, freshness: 'calculated', ramadan: false });
  expect(data.notes.join()).toContain('wait for the call to prayer');
  expect(data.source.name).not.toContain('INM');
});

test('calculated times stay close to the official ones, on the safe side for fasting', () => {
  const official: Record<string, string>[] = fixture('prayer-times');
  expect(official).toHaveLength(25);
  for (const times of official) {
    const { lat, lon } = findPlace(times.place!)!;
    const ours = calculate(lat, lon, times.date!);
    const gap = (name: keyof typeof ours) => minutes(ours[name]) - minutes(times[name]!);
    const what = `${times.place} ${times.date}`;
    for (const name of ['dhuhr', 'asr', 'isha'] as const) expect(Math.abs(gap(name)), `${what} ${name}`).toBeLessThanOrEqual(2);
    expect(gap('fajr'), what).toBeGreaterThanOrEqual(-5);
    expect(gap('fajr'), what).toBeLessThanOrEqual(0);
    expect(gap('maghrib'), what).toBeGreaterThanOrEqual(0);
    expect(gap('maghrib'), what).toBeLessThanOrEqual(4);
  }
});

test('salary: agrees with a payslip an audit firm published', () => {
  // InFirst, "Impôts directs en Tunisie 2025": 10,000 a month, single, 6,384 of other deductions, at 0.5 %.
  const slip = payslip(10_000, 12, 6_384, 0.005);
  expect(slip).toMatchObject({ gross: 120_000, expenses: 2_000, taxable: 100_000, tax: 32_750, solidarity: 500 });
  expect(slip.social).toBeCloseTo(11_616, 6);
});

test('salary: the bands add up to the rates printed in the tax code', () => {
  // Effective rate at the top of each band, article 44.
  for (const [top, percent] of [[5_000, 0], [10_000, 7.5], [20_000, 16.25], [30_000, 20.83], [40_000, 23.88], [50_000, 26.3], [70_000, 29.64]] as const) {
    const gross = (top + 2_000) / (1 - 0.0968);
    const slip = gross > 24_000 ? payslip(gross / 12, 12, 0, 0) : payslip(top / 0.9 / (1 - 0.0968) / 12, 12, 0, 0);
    expect(slip.taxable).toBe(top);
    expect(Math.abs((slip.tax / top) * 100 - percent)).toBeLessThan(0.01);
  }
});

test('salary: solidarity starts above 5,000 dinars, and children count once', () => {
  expect(payslip(500, 12, 0, 0.01)).toMatchObject({ tax: 0, solidarity: 0 });
  expect(familyDeduction({ children: 2, students: 0, disabled_children: 0 })).toBe(500);
  expect(familyDeduction({ children: 3, students: 2, disabled_children: 1 })).toBe(300 + 2_000 + 200 + 2_000);
  expect(familyDeduction({ children: 0, students: 6, disabled_children: 0 })).toBe(4_300);
});

test('salary: follows the year, defaults to the minimum wage and flags what it ignored', async () => {
  const { call } = await connect();
  const now = await call('tunisia_net_salary', { gross_monthly: 2000 });
  const next = await call('tunisia_net_salary', { gross_monthly: 2000, year: 2027 });
  expect(now.data.year).toBe(2026);
  expect(now.data.monthly_deductions.solidarity_contribution * 2).toBeCloseTo(next.data.monthly_deductions.solidarity_contribution, 2);
  expect(next.data.net_monthly).toBe(1525.898); // checked by hand
  expect((await call('tunisia_net_salary', { year: 2027 })).data).toMatchObject({ gross_monthly: 582.4, minimum_wage: { hours_40: 493.304 } });

  const married = await call('tunisia_net_salary', { gross_monthly: 2000, year: 2027, head_of_family: true, children: 2 });
  expect(married.data.net_monthly).toBeGreaterThan(next.data.net_monthly);
  expect((await call('tunisia_net_salary', { gross_monthly: 2000, children: 2 })).data.notes.join()).toContain('were not counted');
  expect((await call('tunisia_net_salary', { gross_monthly: 2000, year: 2030 })).error).toMatch(/2026 and 2027, not 2030/);
});

test('holidays: today, the next ones, and a day inside Eid', async () => {
  const { call } = await connect();
  const { data } = await call('tunisia_holidays', {});
  expect(data).toMatchObject({ date: '2026-12-28', weekday: 'Monday', is_holiday: false, ramadan: { from: '2027-02-08' } });
  expect(data.holidays).toHaveLength(4);
  expect(data.holidays[0]).toMatchObject({ name_fr: "Jour de l'an", from: '2027-01-01', weekday: 'Friday', estimated: false });

  const eid = (await call('tunisia_holidays', { date: '2027-03-11', limit: 1 })).data;
  expect(eid).toMatchObject({ is_holiday: true, ramadan: null, holidays: [{ name: 'Eid al-Fitr', days: 3, estimated: true }] });
  expect(eid.notes.join()).toContain('follow the moon');

  const last = (await call('tunisia_holidays', { date: '2027-12-18' })).data;
  expect(last.holidays).toEqual([]);
  expect(last.notes.join()).toContain('stops on 2027-12-31');
  expect((await call('tunisia_holidays', { date: '2028-01-01' })).error).toMatch(/covers 2026-01-01 to 2027-12-31/);
});

test('fuel: prices, a full tank and what an amount buys', async () => {
  const { call } = await connect();
  const { data } = await call('tunisia_fuel_prices', {});
  expect(data.fuels.map((item: any) => item.dinars_per_litre)).toEqual([2.525, 2.205, 1.985]);
  expect(data).toMatchObject({ gas_bottle_13kg: 8.8, confirmed_on: '2026-07-31' });
  expect(data.notes.join()).toContain('Not live');
  expect((await call('tunisia_fuel_prices', { fuel: 'diesel_sans_soufre', litres: 45 })).data.fuels).toMatchObject([{ cost: 99.225 }]);
  expect((await call('tunisia_fuel_prices', { fuel: 'unleaded', dinars: 30 })).data.fuels[0].litres).toBe(11.88);
});
