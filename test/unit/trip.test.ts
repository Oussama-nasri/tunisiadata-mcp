import { expect, test } from 'vitest';
import coaches from '../../src/data/coaches.json' with { type: 'json' };
import { places } from '../../src/places.ts';
import { findStations, stationById, timetable } from '../../src/timetable.ts';
import { find } from '../../src/tools/coaches.ts';
import { kilometres } from '../../src/tools/places.ts';
import { connect, fakeFetch } from '../helpers.ts';

const trip = async (now: string, args: Record<string, unknown>) => (await connect({ ...fakeFetch({}), now: () => new Date(now) })).call('tunisia_trip', args);
const morning = '2026-12-28T08:00:00Z'; // 09:00 in Tunisia
const mode = (data: any, name: string) => data.options.find((one: any) => one.mode === name);

test('puts the three ways side by side for tomorrow, from 05:00', async () => {
  const { data, error } = await trip(morning, { from: 'sfa9es', to: 'تونس', date: '2026-12-29' });
  expect(error).toBeUndefined();
  expect(data).toMatchObject({ from: 'Sfax', to: 'Tunis', unavailable: [], cheapest: 'train', shortest: { mode: 'coach', departs: '12:00', duration_min: 255 }, arrives_first: null });
  expect(mode(data, 'train')).toMatchObject({ to: 'Tunis Ville', night_departures: 1, price: { dinars: 15, up_to: 20, basis: 'indicative' } });
  expect(mode(data, 'train').departures[0]).toMatchObject({ departs: '05:15', arrives: '10:12', duration_min: 297 });
  expect(mode(data, 'coach')).toMatchObject({ departures: [{ departs: '08:25' }, {}, {}, {}, {}], price: { dinars: 18.9, basis: 'worked out' } });
  expect(mode(data, 'coach').night_departures).toBeGreaterThan(0);
  expect(mode(data, 'louage')).toMatchObject({ date: null, departures: [], price: { dinars: 21.6, basis: 'estimate' } });
});

test('today, starts from now and says who arrives first', async () => {
  const { data } = await trip('2026-12-28T17:30:00Z', { from: 'Tunis', to: 'Sousse' });
  expect(mode(data, 'train').departures.map((one: any) => one.departs)).toEqual(['21:15']);
  expect(mode(data, 'coach').departures[0].departs).toBe('19:30');
  expect(data.arrives_first).toBe('coach');
});

test('gives the next day when nothing is left, and never invents a train fare', async () => {
  const { data } = await trip('2026-12-28T17:30:00Z', { from: 'Tunis', to: 'Bizerte' });
  expect(mode(data, 'train')).toMatchObject({ date: '2026-12-29', price: null });
  expect(data.cheapest).toBeNull();
  expect(data.notes.join()).toContain('No train is left on 2026-12-28');
  expect(data.notes.join()).toContain('no published fare');
});

test('says why a way is out, and where a louage changes', async () => {
  expect((await trip(morning, { from: 'Tunis', to: 'jerba' })).data.unavailable).toEqual([{ mode: 'train', reason: 'no stop' }]);
  const { data } = await trip(morning, { from: 'Le Kef', to: 'Tozeur' });
  expect(data.unavailable.map((one: any) => one.reason)).toEqual(['no direct line', 'no direct line']);
  expect(data.options).toMatchObject([{ mode: 'louage', change_at: 'Gafsa' }]);
  expect((await trip(morning, { from: 'Tunis', to: 'Nabeul', date: '2027-08-10' })).data.unavailable).toContainEqual({ mode: 'train', reason: 'no timetable' });
});

test('refuses what it cannot answer', async () => {
  expect((await trip(morning, { from: 'Tunis', to: 'tounes' })).error).toContain('same town');
  expect((await trip(morning, { from: 'Tunis', to: 'Sfax', date: '2026-12-27' })).error).toContain('in the past');
  expect((await trip(morning, { from: 'Xyzzy', to: 'Sfax' })).error).toContain('do not guess');
  expect((await trip(morning, { from: 'Tunis', to: 'Khanguet' })).error).toContain('Two places');
});

test('a name means the same place for the train and the coach, but for Khanguet', () => {
  const quiet = <T>(work: () => T) => { try { return work(); } catch { return undefined; } };
  const names = [...new Set([...places.map(({ name }) => name), ...timetable.stations.map(({ fr }) => fr), ...coaches.stops.map(([fr]) => fr as string)])];
  const apart = names.filter((name) => {
    const [stations, found] = [quiet(() => findStations(name)), quiet(() => find(name))];
    if (!stations || !found) return false;
    const stops = found.exact.length ? found.exact : found.wide;
    return Math.min(...stops.map((id) => kilometres(stationById(stations[0]!), { lat: coaches.stops[id]![3] as number, lon: coaches.stops[id]![4] as number }))) > 12;
  });
  expect(apart).toEqual(['Khanguet']);
}, 30_000); // Every name is looked up twice: slow on a busy machine.
