import { expect, test } from 'vitest';
import { carTax, input } from '../../src/tools/car.ts';
import { connect } from '../helpers.ts';

// As published by Business News on 7 January 2026: petrol, diesel, LPG, electric. Our amounts come from the law.
const people = { 4: [65, 215, 390, 32.5], 5: [130, 280, 455, 65], 7: [130, 280, 455, 65], 8: [180, 330, 505, 90], 9: [180, 405, 580, 90], 11: [230, 455, 630, 115], 13: [1050, 1275, 1450, 525], 15: [1400, 1625, 1800, 700], 16: [2100, 2325, 2500, 1050] };
const companies = { 4: [130, 280, 455, 65], 7: [260, 410, 585, 130], 8: [360, 510, 685, 180], 9: [360, 585, 760, 180], 10: [460, 685, 860, 230], 12: [2100, 2325, 2500, 1050], 14: [2800, 3025, 3200, 1400], 20: [4200, 4425, 4600, 2100] };

test.each([[false, people], [true, companies]])('matches the published table (company: %s)', (company, table) => {
  for (const [cv, prices] of Object.entries(table))
    expect(['petrol', 'diesel', 'lpg', 'electric'].map((fuel) => carTax(input.parse({ cv: Number(cv), fuel, company })).total), cv).toEqual(prices);
});

test('gives the next last day to pay, by plate and owner', async () => {
  const at = async (now: string, args: Record<string, unknown>) =>
    (await (await connect({ now: () => new Date(now) })).call('tunisia_car_tax', { cv: 5, ...args })).data.due;
  const december = '2026-12-28T08:00:00Z';
  expect(await at(december, { plate: 'even' })).toEqual([{ plate: 'even', date: '2027-03-05', days_left: 67 }]);
  expect((await at(december, {})).map((one: any) => one.date)).toEqual(['2027-03-05', '2027-04-05']);
  expect((await at(december, { company: true }))[0].date).toBe('2027-02-05');
  expect((await at(december, { leasing: true, plate: 'odd' }))[0]).toMatchObject({ plate: null, date: '2027-05-05' });
  expect((await at('2027-03-05T20:00:00Z', { plate: 'even' }))[0].days_left).toBe(0);
  expect((await at('2027-03-05T23:30:00Z', { plate: 'even' }))[0].date).toBe('2028-03-05'); // already the 6th in Tunisia
});

test('takes motorcycles, and never guesses the fiscal power', async () => {
  const { call } = await connect();
  expect((await call('tunisia_car_tax', { motorcycle: 'over_125cc' })).data).toMatchObject({ total: 250, due: [{ date: '2027-04-05' }] });
  expect((await call('tunisia_car_tax', { fuel: 'diesel' })).error).toContain('carte grise');
  expect((await call('tunisia_car_tax', { cv: 5, motorcycle: 'over_125cc' })).error).toBeDefined();
});
