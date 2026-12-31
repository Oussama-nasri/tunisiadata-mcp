import { expect, test } from 'vitest';
import { countries, stepIds } from '../../src/tools/coming-home.ts';
import { languages } from '../../src/tools/paperwork.ts';
import { connect } from '../helpers.ts';

const rate = { date: '2026-12-28', base: 'EUR', quote: 'TND', rate: 3.4 };
/** The rate, and newspapers that do not answer. */
const web = (body: unknown = rate, status = 200) => async (url: string) => (url.includes('frankfurter') ? Response.json(body, { status }) : new Response('', { status: 503 }));
const at = (day = '2026-12-28', fetch = web()) => connect({ fetch, now: () => new Date(`${day}T08:00:00Z`) });
const summer = { arrival: '2027-07-10', departure: '2027-08-20', lives_in: 'france', way: 'ferry' };
const ask = async (input: Record<string, unknown>, link = at()) => {
  const { data, error } = await (await link).call('tunisia_coming_home', { ...summer, ...input });
  if (error) throw new Error(error);
  return data;
};
const ids = (answer: any) => answer.steps.map((step: any) => step.id);
const step = (answer: any, id: string) => answer.steps.find((one: any) => one.id === id);
const date = (answer: any, what: string) => answer.dates.find((one: any) => one.what === what);

test('a simple trip has no warning, and only the steps that fit it', async () => {
  const answer = await ask({});
  expect(answer).toMatchObject({ days: 42, warnings: [], money: null, days_in_a_year: null, strikes: null, strikes_looked_up: false });
  expect(ids(answer)).toEqual(expect.arrayContaining(['passports', 'health_france', 'ferry_bags', 'gifts', 'stamp', 'eu_food', 'rental']));
  for (const id of ['renew', 'car_permit', 'car_out', 'child_permission', 'pet_test', 'phone', 'other_back', 'health_other']) expect(ids(answer)).not.toContain(id);
  expect(answer.during).toMatchObject({ summer_hours: true, ramadan: null });
  expect(answer.during.holidays.map((one: any) => one.from)).toEqual(['2027-07-25', '2027-08-13', '2027-08-14']);
  expect(answer.during.office_days).toBe(29); // 30 weekdays, less Friday 13 August; 25 July is a Sunday
});

test('the car permit ends three months after the arrival', async () => {
  const short = await ask({ car: true });
  expect(date(short, 'car_permit_ends').date).toBe('2027-10-10');
  expect(ids(short)).not.toContain('car_renew');
  expect(ids(short)).not.toContain('ferry_bags');
  expect(ids(await ask({ car: true, departure: '2027-10-10' }))).not.toContain('car_renew');
  const long = await ask({ car: true, departure: '2027-10-11' });
  expect(step(long, 'car_renew').by).toBe('2027-10-10');
  expect(long.warnings.join()).toContain('10 October 2027');
});

test('compares the cash with the limits, in dinars', async () => {
  const cash = async (amount: number) => (await ask({ cash: amount })).money;
  expect(await cash(1470)).toMatchObject({ dinars: 4998, must_declare: false, declare_to_take_back: false, rate_date: '2026-12-28' });
  expect(await cash(1471)).toMatchObject({ dinars: 5001, must_declare: false, declare_to_take_back: true });
  expect(await cash(5882)).toMatchObject({ dinars: 19999, must_declare: false });
  expect(await cash(5883)).toMatchObject({ dinars: 20002, must_declare: true });
  expect((await ask({ cash: 6000 })).warnings[0]).toContain('20,400 dinars: you must declare');
});

test('without a rate it says so, and keeps the list', async () => {
  const answer = await ask({ cash: 6000 }, at('2026-12-28', web({}, 500)));
  expect(answer.money).toEqual({ amount: 6000, currency: 'EUR', dinars: null, rate_date: null, must_declare: null, declare_to_take_back: null });
  expect(answer.warnings).toEqual([]);
  expect(answer.notes.join()).toContain('No exchange rate');
  expect(ids(answer)).toContain('cash_in');
});

test('a passport must hold until the way out', async () => {
  expect((await ask({ passport_expiry: '2027-08-21' })).warnings).toEqual([]);
  const answer = await ask({ passport_expiry: '2027-08-20' });
  expect(answer.warnings[0]).toContain('20 August 2027');
  expect(step(answer, 'renew').by).toBe('2027-08-20');
  expect(step(await ask({ passport_expiry: '2027-02-01' }), 'renew').by).toBe('2027-07-10');
});

test('counts the days in Tunisia in a year', async () => {
  expect((await ask({ days_in_tunisia: 141 }))).toMatchObject({ days_in_a_year: { total: 183, most: 183, over: false }, warnings: [] });
  expect((await ask({ days_in_tunisia: 142 })).warnings[0]).toContain('184 days');
  expect((await ask({ days_in_tunisia: 184 })).warnings[0]).toContain('do not apply on this trip');
});

test('children, pets, phones and gifts add what they need', async () => {
  const answer = await ask({ children: 'with_other_parent', pet: true, new_phone: true, gifts_value: 6200 });
  expect(ids(answer)).toEqual(expect.arrayContaining(['child_permission', 'pet_test', 'pet_entry', 'pet_back', 'phone', 'phone_fee']));
  expect(date(answer, 'phone_by').date).toBe('2027-08-09');
  expect(answer.warnings.join()).toMatch(/1,200 dinars over.*signed by the Tunisian parent.*90 days/s);
  expect(ids(await ask({ children: 'with_tunisian_parent' }))).toContain('child_papers');
  expect(step(await ask({}), 'eu_plants').title).toContain('dates yes');
});

test('European rules are only for people who go back to the Union', async () => {
  const answer = await ask({ lives_in: 'other', pet: true });
  expect(ids(answer).filter((id: string) => id.startsWith('eu_'))).toEqual([]);
  expect(ids(answer)).toContain('other_back');
  expect(ids(answer)).not.toContain('pet_test');
  expect(answer.notes.join()).toContain('European Union only');
  expect(ids(await ask({ lives_in: 'italy' }))).toContain('health_agreement');
});

test('for someone already in Tunisia, what is behind them is left out', async () => {
  const answer = await ask({ car: true, cash: 6000, passport_expiry: '2027-08-15', children: 'with_other_parent' }, at('2027-08-01'));
  expect(answer.steps.every((one: any) => one.when !== 'before' && one.when !== 'border')).toBe(true);
  expect(ids(answer)).toEqual(expect.arrayContaining(['renew', 'child_permission', 'car_out']));
  expect(answer.warnings.join()).toContain('Without the declaration stamped');
  expect(answer.during.office_days).toBe(14);
});

test('looks for strikes only when the trip is near, and never says there is none', async () => {
  const answer = await ask({ arrival: '2027-01-05', departure: '2027-01-12' });
  expect(answer).toMatchObject({ strikes: null, strikes_looked_up: true });
  expect(answer.notes.join()).toContain('strikes could not be checked');
  expect(date(answer, 'last_office_day').date).toBe('2027-01-12');
});

test('warns when no office is open, and names Ramadan', async () => {
  expect((await ask({ arrival: '2027-01-02', departure: '2027-01-03' })).warnings.join()).toContain('No public office');
  expect((await ask({ arrival: '2027-02-20', departure: '2027-02-28' })).during.ramadan).toMatchObject({ estimated: true });
});

test('refuses dates that make no sense, and unknown fields', async () => {
  const { call } = await at();
  const error = async (input: Record<string, unknown>) => (await call('tunisia_coming_home', { ...summer, ...input })).error;
  expect(await error({ departure: '2027-07-09' })).toContain('before they arrive');
  expect(await error({ arrival: '2026-12-01', departure: '2026-12-20' })).toContain('already over');
  expect(await error({ departure: '2028-01-01' })).toContain('calendar stops');
  expect(await error({ passport_number: 'X123' })).toBeTruthy();
});

test('every step is whole in three languages, whatever the trip', async () => {
  const seen = new Set<string>();
  const { call } = await at();
  for (const language of languages) {
    for (const lives_in of countries) {
      for (const [car, children] of [[true, 'with_other_parent'], [false, 'with_tunisian_parent']]) {
        const { data } = await call('tunisia_coming_home', { ...summer, departure: '2027-11-20', lives_in, language, car, children, pet: true, new_phone: true, passport_expiry: '2027-09-01', cash: 900, days_in_tunisia: 100 });
        for (const one of data.steps) {
          seen.add(one.id);
          expect(one.do.length, one.id).toBeGreaterThan(25);
          expect(/[؀-ۿ]/.test(one.title), `${language} ${one.id}`).toBe(language === 'ar');
          expect(one.source_url === null || one.source_url.startsWith('https://')).toBe(true);
        }
      }
    }
  }
  expect([...seen].sort()).toEqual([...stepIds].sort());
});
