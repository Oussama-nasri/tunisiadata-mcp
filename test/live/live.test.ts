// Calls the real providers. Run by hand or on a schedule, not on every push: it can fail when they are down.
import { expect, test } from 'vitest';
import { connect } from '../helpers.ts';

const live = () => connect({ fetch: (url, init) => fetch(url, init), now: () => new Date() });

test('central bank rate', async () => {
  const { data, error } = await (await live()).call('tunisia_exchange_rate', { currency: 'EUR' });
  expect(error).toBeUndefined();
  expect(data.rate).toBeGreaterThan(1);
});

test('forecast for a searched town', async () => {
  const { data, error } = await (await live()).call('tunisia_weather', { place: 'Djemmal', days: 2 });
  expect(error).toBeUndefined();
  expect(data.days).toHaveLength(2);
});

test('headlines on cheaper food', async () => {
  const { data, error } = await (await live()).call('tunisia_cheaper_food', { place: 'Bizerte' });
  expect(error).toBeUndefined();
  expect(data.news).not.toBeNull();
});

test('the euro then and now', async () => {
  const { data, error } = await (await live()).call('tunisia_what_changed', { about: 'euro' });
  expect(error).toBeUndefined();
  expect(data.notes.join()).not.toContain('could not be read');
  expect(data.rows[0].to.value).toBeGreaterThan(2);
});

test('shows on sale', async () => {
  const { data, error } = await (await live()).call('tunisia_events', { when: 'month' });
  expect(error).toBeUndefined();
  expect(data.tickets_read).toBe(true);
  expect([...data.events, ...data.later].length).toBeGreaterThan(0);
  expect(data.news).not.toBeNull();
});

test('headlines on price limits', async () => {
  const { data, error } = await (await live()).call('tunisia_price_check', { product: 'poulet', paid: 9 });
  expect(error).toBeUndefined();
  expect(data.news).not.toBeNull();
});

test('today on national television', async () => {
  const { data, error } = await (await live()).call('tunisia_tv', {});
  expect(error).toBeUndefined();
  expect(data.not_read).toEqual([]);
  for (const { programmes } of data.channels) expect(programmes.length).toBeGreaterThan(10);
});

test('rumours: the newest checks of BN Check, and the saved list', async () => {
  const { data, error } = await (await live()).call('tunisia_rumour_check', { rumour: 'La Chine supprime le visa pour les Tunisiens', arabic: 'الصين تلغي التأشيرة على التونسيين' });
  expect(error).toBeUndefined();
  expect(data.found).toBe(true);
  expect(data.not_read).not.toContain('the saved list of checks');
  expect(data.searched).toBeGreaterThan(1200);
});

test('strikes in five papers, and the saved ones', async () => {
  const { data, error } = await (await live()).call('tunisia_strikes', {});
  expect(error).toBeUndefined();
  expect(data.not_read).toEqual([]);
});

test('the saved list of cuts', async () => {
  const { data, error } = await (await live()).call('tunisia_cuts_history', {});
  expect(error).toBeUndefined();
  expect(data.announced).toBeGreaterThan(20);
  expect(data.notes.join()).not.toContain('Tuniscope was last read on');
});

test('official prayer times', async () => {
  const { data } = await (await live()).call('tunisia_prayer_times', { place: 'Djerba' });
  expect(data.official).toBe(true);
});

test('a visit home: the rate of the day', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await (await live()).call('tunisia_coming_home', { arrival: today, departure: today, lives_in: 'france', way: 'plane', cash: 1000 });
  expect(error).toBeUndefined();
  expect(data.money.dinars).toBeGreaterThan(2000);
  expect(data.strikes_looked_up).toBe(true);
});

test('farmer’s day: measured rain from the memory branch, and a forecast', async () => {
  const { data, error } = await (await live()).call('tunisia_farmers_day', { place: 'Béja', crop: 'wheat' });
  expect(error).toBeUndefined();
  expect(data.rain.stations.length).toBeGreaterThan(0);
  expect(data.weather.days.length).toBe(3);
});

test('which businesses have a website: the saved months', async () => {
  const { data, error } = await (await live()).call('tunisia_business_online', { kind: 'fast food' });
  expect(error).toBeUndefined();
  expect(data.history.months.length).toBeGreaterThan(1);
  expect(Date.now() - Date.parse(data.map_release)).toBeLessThan(80 * 86_400_000);
});
