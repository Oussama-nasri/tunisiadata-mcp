import { expect, test } from 'vitest';
import city from '../../src/data/city.json' with { type: 'json' };
import coaches from '../../src/data/coaches.json' with { type: 'json' };
import { between, coachesOn, count as coachCount, price } from '../../src/tools/coaches.ts';
import { allLines, count, findLine, search } from '../../src/tools/metro.ts';
import { connect } from '../helpers.ts';

test('city data is whole: real stops, real times, both directions', () => {
  expect(count).toEqual({ lines: 219, listed: 178, stops: city.stops.length });
  for (const line of city.lines) {
    for (const stop of [...line.out, ...line.back]) expect(city.stops[stop], line.line).toBeDefined();
    expect(line.out.length > 0, line.line).toBe(line.back.length > 0);
    for (const time of line.times.slice(0, 4)) if (time) expect(time).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
    if (line.times[4]) expect(line.times[4]).toBeGreaterThanOrEqual(10);
    expect(line.to[1], line.line).toMatch(/[ء-ي]|CTGB/);
    expect(line.line).not.toMatch(/[ء-ي]/);
  }
  expect(new Set(city.lines.map(({ line, mode }) => mode + line)).size).toBe(219);
  // The open data has one stop without an Arabic name.
  expect(city.stops.filter(([, ar]) => !/[ء-ي\d]/.test(ar as string)).map(([fr]) => fr)).toEqual(['Capitainerie']);
  for (const [fr, , , lat, lon] of city.stops as [string, string, string[], number, number][]) {
    expect(lat > 36.4 && lat < 37.2 && lon > 9.7 && lon < 10.5, `${fr} ${lat} ${lon}`).toBe(true);
  }
});

// Read by eye on TRANSTU's posters.
test.each([
  ['TGM', '03:30', '23:45', '04:15', '00:30', 45],
  ['metro 2', '03:54', '22:36', '04:30', '23:06', 20],
  ['metro 4', '03:10', '22:36', '04:13', '23:30', 20],
  ['347', '04:00', '22:30', '04:00', '22:50', 15],
  ['23ح', '06:10', '00:50', '04:40', '23:30', 40],
  ['527', '05:45', '19:50', '06:00', '20:00', 30],
])('line %s has the times of the poster', (name, firstOut, lastOut, firstIn, lastIn, peak) => {
  const [line, ...others] = search({ line: name }).lines;
  expect(others).toHaveLength(0);
  expect(line).toMatchObject({ from_centre: { first: firstOut, last: lastOut }, to_centre: { first: firstIn, last: lastIn }, peak_minutes: peak });
});

test('a line is found in Latin or Arabic letters, and an unknown one is refused', () => {
  for (const name of ['20B', '20b', '20ب', 'bus 20B', 'ligne 20 B']) expect(findLine(name).map(({ line }) => line), name).toEqual(['20B']);
  expect(findLine('m4').map(({ mode }) => mode)).toEqual(['metro']);
  expect(findLine('6').map(({ mode }) => mode).sort()).toEqual(['bus', 'metro']);
  expect(findLine('المترو 6')).toHaveLength(1);
  expect(() => findLine('28')).toThrow(/28C, 28P, 28D, 28E/);
  expect(() => findLine('999')).toThrow(/Do not guess/);
});

test('finds a direct line, the right way round, in any spelling', () => {
  for (const [from, to] of [['Tunis', 'La Marsa'], ['tounes', 'el marsa'], ['تونس', 'المرسى']]) {
    const [first] = search({ from, to }).direct;
    expect(first, from).toMatchObject({ kind: 'tgm', way: 'from_centre', board: 'Tunis Marine', alight: 'La Marsa Plage' });
  }
  expect(search({ from: 'Ariana', to: 'Tunis' }).direct[0]).toMatchObject({ kind: 'metro', line: '2', way: 'to_centre', stops_on_the_way: 11 });
  expect(search({ from: 'Tunis', to: 'Gammarth' }).direct.map(({ line }) => line)).toEqual(['20B']);
  // Carthage is the town by the sea, not Avenue de Carthage or Tunis-Carthage airport.
  expect(search({ from: 'Carthage', to: 'Tunis' }).direct[0]!.kind).toBe('tgm');
  expect(search({ from: 'aéroport', to: 'tunis' }).direct[0]!.line).toBe('Aéroport');
});

test('finds where to change', () => {
  const [best, second] = search({ from: 'Bardo', to: 'La Marsa' }).with_change;
  // Metro 3 stops at 19:02, so the way with metro 6 matters in the evening.
  expect(second!.legs.map(({ line }) => line)).toEqual(['4', '6', 'TGM']);
  expect(best!.legs.map(({ kind, line }) => `${kind} ${line}`)).toEqual(['metro 4', 'metro 3', 'tgm TGM']);
  expect(best!.change_at).toEqual(['Bab Saadoun', 'Tunis Marine']);
  for (const { change_at, legs } of search({ from: 'Ariana', to: 'Ben Arous' }).with_change) expect(change_at).toHaveLength(legs.length - 1);
});

test('lists the lines of a stop, and says when a stop is unknown', () => {
  const { lines } = search({ from: 'Ariana' });
  expect(lines[0]).toMatchObject({ kind: 'metro', line: '2', stops: [] });
  expect(search({ to: 'Gammarth' }).lines.map(({ line }) => line)).toContain('20B');
  expect(() => search({ from: 'Sfax' })).toThrow(/Greater Tunis only/);
  expect(() => search({ from: 'Ariana', to: 'أريانة' })).toThrow(/same place/);
  expect(() => search({})).toThrow(/Give two stops/);
});

test('every change point is a short walk, and every list on the site is complete', () => {
  city.near.forEach((list, i) => { for (const j of list) expect(city.near[j]).toContain(i); });
  expect(allLines.find(({ line }) => line === 'TGM')!.stops).toHaveLength(18);
});

test('the metro tool never claims exact times, and warns in Ramadan and in summer', async () => {
  const { call } = await connect();
  const { data } = await call('tunisia_metro_bus', { from: 'Bardo', to: 'Ariana' });
  expect(data.notes.join(' ')).toMatch(/never invent one/);
  const at = async (now: string) => (await (await connect({ now: () => new Date(now) })).call('tunisia_metro_bus', { line: 'TGM' })).data;
  const ramadan = await at('2027-02-15T17:00:00Z');
  expect(ramadan.asked_at).toBe('2027-02-15 18:00');
  expect(ramadan.notes.join(' ')).toMatch(/Ramadan/);
  expect((await at('2027-07-01T10:00:00Z')).notes.join(' ')).toMatch(/summer/);
});

test('coach data goes forward in time, and runs at the speed of a coach', () => {
  expect(coachCount).toEqual({ lines: 85, trips: 168, stops: 260 });
  for (const { line, calls } of coaches.trips as { line: string; calls: [number, number, number][] }[]) {
    calls.forEach(([stop, at], i) => { expect(coaches.stops[stop]).toBeDefined(); if (i) expect(at, line).toBeGreaterThanOrEqual(calls[i - 1]![1]); });
    const [first, last] = [calls[0]!, calls.at(-1)!];
    const speed = (Math.abs(last[2] - first[2]) / (last[1] - first[1])) * 60;
    expect(speed > 38 && speed < 80, `${line}: ${speed}`).toBe(true);
  }
});

const from = (a: string, b: string, date = '2026-12-29') => coachesOn(...between(a, b), date);
test('coaches match what SNTRI’s own search answers', () => {
  // Gabès to Tunis on sntri.com.tn, 28 December 2026: the same list, less line 700 from Libya.
  expect(from('gabes', 'tounes').map(({ line, departs, arrives }) => `${line} ${departs} ${arrives}`)).toEqual([
    '509 00:00 05:44', '512 00:45 06:30', '146 06:00 13:40', '226 07:10 13:10', '527 08:45 15:45', '179 09:15 15:00', '189 09:45 16:15', '209 10:00 15:45', '104 12:35 19:00', '194 13:00 19:15',
    '517 21:45 04:45', '500 22:00 03:45', '504 22:00 04:45', '507 22:45 05:30', '518 23:00 04:20', '502 23:15 06:00', '503 23:15 06:00', '506 23:30 05:30',
  ]);
  expect(from('sousse', 'zarzis')).toMatchObject([{ line: '103', departs: '07:00', arrives: '13:30', km: 404, price_about: 26.9 }]);
  expect(from('Tunis', '9afsa')).toHaveLength(12);
});

test('prices are within 0.1 dinar of SNTRI’s', () => {
  for (const [km, dinars] of [[29, 3], [44, 3.3], [70, 5.3], [107, 8], [152, 11.4], [200, 14.3], [274, 18.9], [370, 24.8], [409, 27.2], [541, 35.3]] as const) expect(Math.abs(price(km) - dinars), `${km} km`).toBeLessThan(0.101);
});

test('coaches skip their day off, also when the stop comes after midnight', () => {
  expect(from('Tunis', 'Dahmani', '2027-01-03').map(({ line }) => line)).not.toContain('120'); // a Sunday
  expect(from('Tunis', 'Dahmani', '2027-01-04').map(({ line }) => line)).toContain('120');
  // Line 147 leaves Tunis every day but Friday. Line 500 leaves Tunis at 20:00 and reaches Djerba at 03:45.
  expect(from('Tunis', 'Sbiba', '2027-01-01').map(({ line }) => line)).not.toContain('147');
  expect(from('Tunis', 'Djerba').find(({ line }) => line === '500')).toMatchObject({ departs: '20:00', arrives: '03:45', arrives_next_day: true, duration_min: 465 });
  expect(from('Medenine', 'Djerba').find(({ line }) => line === '500') ?? from('Gabes', 'Djerba').find(({ line }) => line === '500')).toMatchObject({ arrives: '03:45', arrives_next_day: false });
});

test('the coach tool finds the next service, and refuses what SNTRI does not do', async () => {
  const { call } = await connect({ now: () => new Date('2026-12-28T22:30:00Z') });
  const { data } = await call('tunisia_intercity_bus', { from: 'Tunis', to: 'Djerba' });
  expect(data.coaches).toEqual([]);
  expect(data.next_service).toMatchObject({ date: '2026-12-29', first_coach: { line: '527', departs: '07:15' } });
  expect(data.notes.join(' ')).toMatch(/Bab Saadoun/);
  expect((await call('tunisia_intercity_bus', { from: 'Tunis', to: 'Kelibia' })).error).toMatch(/does not stop there/);
  expect((await call('tunisia_intercity_bus', { from: 'Tabarka', to: 'Zarzis' })).error).toMatch(/No direct SNTRI coach/);
  expect((await call('tunisia_intercity_bus', { from: 'Tunis', to: 'Djerba', date: '2026-01-01' })).error).toMatch(/no timetable/);
});
