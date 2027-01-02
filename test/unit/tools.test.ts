import { expect, test } from 'vitest';
import { connect, fakeFetch, fixture } from '../helpers.ts';

test('lists the read-only tools, each with an output schema', async () => {
  const { client } = await connect();
  const { tools } = await client.listTools();
  expect(tools.map((tool) => tool.name)).toEqual(['tunisia_my_day', 'tunisia_trip', 'tunisia_pharmacies', 'tunisia_water_power_cuts', 'tunisia_cuts_history', 'tunisia_strikes', 'tunisia_food_prices', 'tunisia_exchange_rate', 'tunisia_weather', 'tunisia_trains', 'tunisia_prayer_times', 'tunisia_net_salary', 'tunisia_job_salary', 'tunisia_pay_check', 'tunisia_complaint', 'tunisia_rumour_check', 'tunisia_holidays', 'tunisia_fuel_prices', 'tunisia_bills', 'tunisia_car_costs', 'tunisia_paperwork', 'tunisia_university_scores', 'tunisia_school_calendar', 'tunisia_student_life', 'tunisia_bank_fees', 'tunisia_phone_plans', 'tunisia_coming_home', 'tunisia_farmers_day', 'tunisia_where_to_open', 'tunisia_new_rules_2027', 'tunisia_business_online', 'tunisia_customs', 'tunisia_ramadan', 'tunisia_tv', 'tunisia_cheaper_food', 'tunisia_price_check', 'tunisia_events', 'tunisia_what_changed', 'tunisia_places', 'tunisia_louage', 'tunisia_metro_bus', 'tunisia_intercity_bus']);
  for (const tool of tools) {
    expect(tool.annotations?.readOnlyHint).toBe(true);
    expect(tool.outputSchema).toBeDefined();
  }
});

test('converts both ways and says how old the rate is', async () => {
  const { fetch, asked } = fakeFetch({ frankfurter: fixture('eur') });
  const { call } = await connect({ fetch });
  const { data } = await call('tunisia_exchange_rate', { currency: 'EUR', amount: 100 });
  expect(data).toMatchObject({ converted: 332.63, from: 'EUR', to: 'TND', rate_date: '2026-12-24', freshness: 'published' });
  expect(data.notes.join()).toContain('none was published for 2026-12-28');
  expect(asked[0]!.searchParams.get('providers')).toBe('BCT');

  const back = await call('tunisia_exchange_rate', { currency: 'EUR', amount: 332.63, direction: 'from_tnd' });
  expect(back.data).toMatchObject({ converted: 100, from: 'TND', to: 'EUR' });
});

test('bad dates and currencies never reach the provider', async () => {
  const { call } = await connect();
  expect((await call('tunisia_exchange_rate', { currency: 'EUR', date: '2027-05-01' })).error).toMatch(/future/);
  expect((await call('tunisia_exchange_rate', { currency: 'EUR', date: '2026-02-30' })).error).toMatch(/Not a real date/);
  expect((await call('tunisia_exchange_rate', { currency: 'XXX' })).error).toBeDefined();
});

test.each([
  ['limit reached', { error: true }, 429, /unavailable \(HTTP 429\)/],
  ['new format', { value: 3.3 }, 200, /changed its data format/],
  ['no data that day', { message: 'not found' }, 404, /No EUR rate/],
])('provider problem: %s', async (_, body, status, message) => {
  const { call } = await connect(fakeFetch({ frankfurter: body }, status));
  expect((await call('tunisia_exchange_rate', { currency: 'EUR' })).error).toMatch(message);
});

test('weather in a known town, written in Arabizi, needs no place search', async () => {
  const { fetch, asked } = fakeFetch({ '/v1/forecast': fixture('forecast') });
  const { call } = await connect({ fetch });
  const { data } = await call('tunisia_weather', { place: 'sfa9es', days: 3 });
  const raw = fixture('forecast');
  expect(data.place).toBe('Sfax');
  expect(data.days).toHaveLength(3);
  expect(data.days[0]).toMatchObject({ date: raw.daily.time[0], max_c: raw.daily.temperature_2m_max[0] });
  expect(asked).toHaveLength(1);
});

test('weather in another town searches for it, in Tunisia only', async () => {
  const { fetch, asked } = fakeFetch({ geocoding: fixture('djemmal'), '/v1/forecast': fixture('forecast') });
  const { call } = await connect({ fetch });
  expect((await call('tunisia_weather', { place: 'Djemmal' })).data.place).toBe('Djemmal, Monastir Governorate');
  expect(asked[0]!.searchParams.get('countryCode')).toBe('TN');

  const none = await connect(fakeFetch({ geocoding: { generationtime_ms: 0.1 } }));
  expect((await none.call('tunisia_weather', { place: 'Atlantis' })).error).toMatch(/No town called/);
});

test('today’s trains start from now, in Tunisian time', async () => {
  const { call } = await connect();
  const { data } = await call('tunisia_trains', { from: 'Tounes', to: 'سوسة' });
  expect(data.date).toBe('2026-12-28');
  // The 07:25 has left, and the 13:05 passes Sousse by.
  expect(data.trains[0]).toMatchObject({ train: '5-12/79', from: 'Tunis Ville', departs: '15:45', arrives: '18:17' });
});

test('after the last train it gives the next day’s first', async () => {
  const { call } = await connect({ now: () => new Date('2026-12-31T22:50:00Z') });
  const { data } = await call('tunisia_trains', { from: 'Tunis', to: 'Sfax' });
  expect(data.trains).toEqual([]);
  expect(data.next_service).toMatchObject({ date: '2027-01-01', first_train: { departs: '07:25' } });
  expect(data.notes.join()).toContain('public holiday');
});

test('warns in Ramadan, and refuses dates without a timetable', async () => {
  const { call } = await connect();
  expect((await call('tunisia_trains', { from: 'Tunis', to: 'Sfax', date: '2027-02-15' })).data.notes.join()).toContain('Ramadan');
  expect((await call('tunisia_trains', { from: 'Tunis', to: 'Sfax', date: '2027-08-01' })).error).toMatch(/covers 2026-09-01 to 2027-06-30/);
});

test('says so when there is no direct train', async () => {
  const { call } = await connect();
  expect((await call('tunisia_trains', { from: 'Bizerte', to: 'Sfax' })).error).toMatch(/No direct train/);
  expect((await call('tunisia_trains', { from: 'Sousse', to: 'soussa' })).error).toMatch(/same station/);
});
