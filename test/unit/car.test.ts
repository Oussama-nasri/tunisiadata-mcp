import { expect, test } from 'vitest';
import { carTax, input, insurance, nextInspection, transferCost } from '../../src/tools/car.ts';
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
    (await (await connect({ now: () => new Date(now) })).call('tunisia_car_costs', { cv: 5, ...args })).data.vignette.due;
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
  expect((await call('tunisia_car_costs', { motorcycle: 'over_125cc' })).data).toMatchObject({ vignette: { total: 250, due: [{ date: '2027-04-05' }] }, insurance: [{ bonus_class: null, before_tax: 168 }] });
  expect((await call('tunisia_car_costs', { fuel: 'diesel' })).error).toContain('carte grise');
  expect((await call('tunisia_car_costs', { cv: 5, motorcycle: 'over_125cc' })).error).toBeDefined();
});

test('insurance follows the official price, class and taxes', async () => {
  const of = (args: object) => insurance(input.parse(args));
  // The authority says the prices for personal use run from 94 to 264 dinars.
  expect([2, 3, 4, 5, 6, 7, 10, 11, 14, 15, 40].map((cv) => of({ cv, bonus_class: 4 })[0]!.before_tax)).toEqual([94, 110, 110, 140, 140, 170, 170, 220, 220, 264, 264]);
  expect(of({ cv: 5 })).toEqual([
    { bonus_class: 1, percent: 70, before_tax: 98, total: 112.02 },
    { bonus_class: 4, percent: 100, before_tax: 140, total: 159.9 },
    { bonus_class: 8, percent: 200, before_tax: 280, total: 319.5 },
  ]);
  expect(of({ cv: 5, bonus_class: 11 })[0]!.percent).toBe(350);
  expect(of({ motorcycle: 'under_50cc' })).toEqual([{ bonus_class: null, percent: 100, before_tax: 62, total: 70.98 }]);
  expect(of({ cv: 5, company: true })).toEqual([]);
  const { data } = await (await connect()).call('tunisia_car_costs', { cv: 5 });
  expect(data.notes.join()).toContain('do not guess');
});

test('the inspection comes after 4 years, then every 2, then every year from 10 on', () => {
  const next = (first: string, last?: string) => { const { date, every_years } = nextInspection(first, '2026-12-28', last); return [date, every_years]; };
  expect(next('2025-03-10')).toEqual(['2029-03-10', 2]);
  expect(next('2022-12-28')).toEqual(['2026-12-28', 2]); // today counts
  expect(next('2022-12-27')).toEqual(['2028-12-27', 2]);
  expect(next('2017-02-01')).toEqual(['2027-02-01', 1]); // the 10-year one, yearly afterwards
  expect(next('2010-06-15')).toEqual(['2027-06-15', 1]);
  expect(next('2019-05-01', '2025-01-20')).toEqual(['2027-01-20', 2]);
  expect(next('2010-06-15', '2025-10-01')).toEqual(['2026-10-01', 1]); // late
  expect(next('2024-05-01', '2025-05-01')).toEqual(['2028-05-01', 2]); // checked early, for a sale
});

test('the inspection price is the sum of the official fees, and a wrong date is refused', async () => {
  const { call } = await connect();
  const { data } = await call('tunisia_car_costs', { cv: 5, first_registered: '2010-06-15', last_inspection: '2025-10-01' });
  expect(data.inspection).toEqual({ price: 36.5, second_visit: 21, next: { date: '2026-10-01', days_left: -88, every_years: 1 } });
  expect(data.inspection.price).toBeCloseTo(15.7 + 5 + 10 + 0.3 + 0.5 + 5, 6);
  expect((await call('tunisia_car_costs', { cv: 5 })).data.inspection.next).toBeNull();
  expect((await call('tunisia_car_costs', { cv: 5, leasing: true, first_registered: '2020-01-01' })).data.inspection.next).toBeNull();
  for (const wrong of [{ last_inspection: '2025-01-01' }, { first_registered: '2030-01-01' }, { first_registered: '2020-01-01', last_inspection: '2019-01-01' }])
    expect((await call('tunisia_car_costs', { cv: 5, ...wrong })).error).toBeDefined();
});

test('the price of a new carte grise is the one the press publishes', async () => {
  // https://www.tuniscope.com/article/438188: under 4 years, 4 to 10, over 10. It leaves out the 15 dinars of the certificate.
  const table = { 5: [145, 195, 245], 6: [160, 210, 260], 7: [175, 275, 325], 8: [190, 290, 340], 9: [205, 305, 355], 10: [220, 370, 420], 11: [235, 385, 435], 12: [250, 400, 450] };
  for (const [cv, prices] of Object.entries(table))
    expect(['2024-01-01', '2020-01-01', '2010-01-01'].map((first) => transferCost(Number(cv), first, '2026-12-28').total - 15), cv).toEqual(prices);
  const { call } = await connect();
  expect((await call('tunisia_car_costs', { cv: 7, first_registered: '2015-03-01' })).data.transfer).toEqual({ total: 340, registration: 175, older_car_tax: 150, identification: 15 });
  expect((await call('tunisia_car_costs', { cv: 7 })).data.transfer).toBeNull();
});
