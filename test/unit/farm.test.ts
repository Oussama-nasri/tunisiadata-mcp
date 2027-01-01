import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { rememberRain, writeArchive } from '../../src/memory.ts';
import { bulletin, daily, idOf, links, rainShape, read, sheet, stationOf, stations, writeRain, type Rain } from '../../src/rain.ts';
import { findCrop, soFar, sprayHours, type Answer } from '../../src/tools/farm.ts';
import { hargreaves, radiation, type Hour } from '../../src/tools/farm-weather.ts';
import past from '../../src/data/rain.json' with { type: 'json' };
import { connect } from '../helpers.ts';

const text = (name: string) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8');
const at = 'https://www.onagri.nat.tn/uploads/x.pdf';

test('reads a sheet of the day, in real Arabic letters or in the old font', () => {
  const rows = sheet(text('rain-sheet.xml'));
  expect(rows).toHaveLength(32);
  expect(rows[0]).toEqual({ governorate: 'جندوبة', station: 'عين دراهم', mm: 4 });
  expect(rows.at(-1)).toEqual({ governorate: 'منوبة', station: 'منوبة المدينة', mm: 0.5 });
  expect(rows.every((row) => stationOf(row) !== undefined)).toBe(true);
  const old = sheet(text('rain-sheet-old-font.xml'));
  expect(old.length).toBeGreaterThan(5);
  expect(old.every((row) => stationOf(row) !== undefined)).toBe(true);
  expect(read('Üâ]…<°Â')).toMatch(/^عين/);
  expect(() => sheet('<page width="600">nothing</page>')).toThrow('No row');
});

test('finds a station whose name lost letters, and refuses one that is not clear', () => {
  const name = (governorate: string, station: string) => { const i = stationOf({ governorate, station }); return i === undefined ? undefined : idOf(stations[i]!); };
  expect(name('نابل', 'الميدة')).toBe('Nabeul/El Mida');
  expect(name('باجة', 'مجاز ال اب')).toBe('Béja/Medjez El Bab');
  expect(name('باجة', 'الميدة')).toBeUndefined();
  expect(name('نابل', 'ق')).toBeUndefined();
});

test('reads a full bulletin: 123 main stations, with their rain since 1 September', () => {
  const rows = bulletin(text('rain-bulletin.txt'));
  expect(rows.length).toBeGreaterThan(140);
  const { sheet: one, season } = daily('2026-12-25', at, text('rain-bulletin.txt'), () => '');
  expect(Object.keys(season!)).toHaveLength(123);
  expect(season!['Béja/Nefza']).toBe(270.2);
  expect(one.main).toBe(true);
  expect(daily('2026-12-30', at, 'no bulletin', () => text('rain-sheet.xml')).sheet).toMatchObject({ date: '2026-12-30', other: 0, rain: expect.arrayContaining([['Jendouba/Aïn Draham', 4]]) });
});

test('the list of stations and the past seasons fit together', () => {
  const main = stations.filter(({ bulletin }) => bulletin).map(idOf);
  expect(Object.keys(past.stations).sort()).toEqual(main.sort());
  expect(new Set(stations.map(idOf)).size).toBe(stations.length);
  for (const one of stations) if (one.lat !== null) { expect(one.lat).toBeGreaterThan(30); expect(one.lat).toBeLessThan(37.6); expect(one.lon).toBeGreaterThan(7.4); expect(one.lon).toBeLessThan(11.7); }
  for (const { seasons, year } of Object.values(past.stations)) { expect(year).toBeGreaterThan(30); expect(seasons).toHaveLength(11); for (const marks of seasons) expect(marks).toHaveLength(36); }
});

const page = (items: [string, string][]) => items.map(([title, name]) => `<a  href="https://www.onagri.nat.tn/uploads/${name}.pdf" target="_blank" style="x">\n ${title}</a>`).join('');
test('the robot saves new sheets, and says which ones it could not read', async () => {
  const saved: Rain = { read: '2026-12-25', bulletin: { date: '2026-10-01', link: at, season: {} }, sheets: [], unread: [] };
  const list = page([['Pluviométrie journalière du 30 Décembre 2026', 'a'], ['du 1er décembre 2026', 'b'], ['du 25 décembre 2026', 'c'], ['du 29 Décembre 2026', 'broken'], ['Rapport annuel', 'd']]);
  expect(links(list).map(({ date }) => date)).toEqual(['2026-12-01', '2026-12-25', '2026-12-29', '2026-12-30']);
  const fetch = async (url: string) => (url.endsWith('.pdf') ? new Response(url.at(-5)) : new Response(list));
  const textOf = (pdf: Uint8Array) => { const name = new TextDecoder().decode(pdf); return { layout: name === 'c' ? text('rain-bulletin.txt') : '', boxes: () => text({ a: 'rain-sheet.xml', b: 'rain-sheet-old-font.xml' }[name] ?? 'rain-bulletin.txt') }; };
  const now = () => new Date('2026-12-30T12:00:00Z');
  const first = await rememberRain({ now, fetch }, saved, [], textOf);
  expect(first.added).toBe(3);
  expect(first.problems).toEqual([expect.stringContaining('2026-12-29')]);
  expect(first.saved).toMatchObject({ read: '2026-12-30', bulletin: { date: '2026-12-25' }, unread: [{ date: '2026-12-29' }] });
  expect(rainShape.parse(JSON.parse(writeRain(first.saved)))).toEqual(first.saved);
  expect(JSON.parse(writeArchive(first.archive))).toEqual(first.archive);
  const again = await rememberRain({ now, fetch }, first.saved, first.archive, textOf);
  expect([again.added, again.archive.length]).toEqual([0, 3]);
  // A page that changed must not look like a day without rain.
  const empty = await rememberRain({ now, fetch: async () => new Response('<p>new site</p>') }, first.saved, first.archive, textOf);
  expect(empty.problems[0]).toContain('has changed');
  expect(empty.saved.read).toBe('2026-12-30');
});

test('worked examples of FAO', () => {
  expect(radiation(-20, '2026-09-03')).toBeCloseTo(32.2, 1); // FAO 56, example 8
  expect(hargreaves(14.8, 26.6, 45.72, '2026-07-15')).toBeCloseTo(5.0, 1); // FAO 56, example 20
});

test('hours to spray: dry for three more hours, some wind, not hot', () => {
  const hours = (change: (hour: number) => Partial<Hour>): Hour[] => Array.from({ length: 24 }, (_, hour) => ({ date: '2026-12-29', hour, temperature: 15, humidity: 60, wind: 10, rain: 0, ...change(hour) }));
  const spray = (change: (hour: number) => Partial<Hour>, now = { date: '2026-12-28', minutes: 0 }) => sprayHours(hours(change), '2026-12-29', now).map(({ from, to }) => `${from}-${to}`);
  expect(spray(() => ({}))).toEqual(['06:00-18:00']);
  expect(spray((hour) => ({ rain: hour === 12 ? 1 : 0 }))).toEqual(['06:00-09:00', '13:00-18:00']);
  expect(spray((hour) => ({ wind: hour < 10 ? 1 : hour > 14 ? 25 : 10 }))).toEqual(['10:00-15:00']);
  expect(spray((hour) => ({ temperature: hour > 10 ? 30 : 20 }))).toEqual(['06:00-11:00']);
  expect(spray(() => ({ humidity: 20 }))).toEqual([]);
  expect(spray(() => ({}), { date: '2026-12-29', minutes: 9 * 60 + 5 })).toEqual(['10:00-18:00']);
});

test('the rain of a past season at any date', () => {
  const marks = Array.from({ length: 36 }, (_, i) => (i + 1) * 10);
  expect(soFar(marks, '2025-09-10')).toBe(10);
  expect(soFar(marks, '2025-09-15')).toBe(15);
  expect(soFar(marks, '2025-12-31')).toBe(120);
  expect(soFar(marks, '2026-08-31')).toBe(360);
  expect(soFar(marks.map((one, i) => (i === 11 ? null : one)), '2025-12-25')).toBeNull();
});

test('crops in every spelling', () => {
  for (const [said, id] of [['zitoun', 'olives'], ['زيتون', 'olives'], ['blé dur', 'wheat'], ['9am7', 'wheat'], ['ch3ir', 'barley'], ['Tomate', 'tomatoes'], ['بطاطا', 'potatoes'], ['oranges', 'citrus'], ['degla', 'dates'], ['amandier', 'almonds'], ['7lib', 'milk'], ['broad_beans', 'broad_beans'], ['patatoes', undefined]] as const) {
    if (id) expect(findCrop(said), said).toBe(id);
  }
  expect(() => findCrop('coffee')).toThrow('do not guess');
});

const days = ['2026-12-28', '2026-12-29', '2026-12-30'];
const meteo = (min: number) => ({
  daily: { time: days, temperature_2m_min: [6, min, 6], temperature_2m_max: [15, 16, 17], precipitation_sum: [0, 0, 2], wind_speed_10m_max: [10, 20, 30], wind_gusts_10m_max: [20, 65, 40], et0_fao_evapotranspiration: [2, 2, 2] },
  hourly: { time: days.flatMap((date) => Array.from({ length: 24 }, (_, hour) => `${date}T${String(hour).padStart(2, '0')}:00`)), ...Object.fromEntries([['temperature_2m', 15], ['relative_humidity_2m', 60], ['precipitation', 0], ['wind_speed_10m', 10]].map(([name, value]) => [name, Array(72).fill(value)])) },
});
const season = Object.fromEntries(stations.filter(({ bulletin }) => bulletin).map((one) => [idOf(one), 100]));
const memory: Rain = { read: '2026-12-28', bulletin: { date: '2026-12-25', link: at, season: { ...season, 'Siliana/Bou Arada': 2 } }, unread: [], sheets: [
  { date: '2026-12-24', link: at, rain: [['Béja/Amdoun', 7]], other: 0 },
  { date: '2026-12-25', link: at, rain: [['Béja/Béja Nord', 5]], other: 0, main: true },
  { date: '2026-12-26', link: at, rain: [['Béja/Béja Nord', 3], ['Béja/Amdoun', 4]], other: 0 },
  { date: '2026-12-28', link: at, rain: [['Béja/Béja Nord', 1.5]], other: 0 },
] };
const ask = async (input: Record<string, unknown>, { rain = memory as unknown, sky = meteo(-1.5) as unknown, met = null as unknown } = {}): Promise<{ data: Answer; error?: string }> => {
  const { call } = await connect({ fetch: async (url) => { const body = url.includes('rain.json') ? rain : url.includes('open-meteo') ? sky : met; return body ? Response.json(body) : new Response('no', { status: 503 }); } });
  return await call('tunisia_farmers_day', input) as { data: Answer; error?: string };
};

test('adds up the rain, and says what is a minimum', async () => {
  const { data } = await ask({ place: 'باجة', crop: 'ble dur' });
  expect(data).toMatchObject({ place: 'Béja', crop: { id: 'wheat' } });
  const gauge = (name: string) => data.rain!.stations.find((one) => one.name === name)!;
  expect(gauge('Béja Nord')).toMatchObject({ latest: { date: '2026-12-28', mm: 1.5 }, week: { mm: 9.5, days_unknown: 3 } });
  // A full bulletin has the main stations only: that day is unknown for the others.
  expect(gauge('Amdoun')).toMatchObject({ latest: { date: '2026-12-28', mm: 0 }, week: { mm: 11, days_unknown: 4 } });
  expect(data.rain!.season).toMatchObject({ station: 'Béja Nord', mm: 105, up_to: '2026-12-28', days_unknown: 1, wetter_than: 0, normal_year_mm: 584 });
  expect(data.rain!.season!.same_day_before).toHaveLength(11);
  expect(data.notes.join(' ')).toContain('at least 105 mm');
  expect(data.dams).toMatchObject({ percent: 42.3 });
  // A gauge that sends almost nothing gives way to the next one.
  expect((await ask({ place: 'Bou Arada' })).data.rain!.season!.station).not.toBe('Bou Arada');
});

test('cold, water and prices of a crop', async () => {
  const { data } = await ask({ place: 'Béja', crop: 'wheat' });
  expect(data.cold).toMatchObject({ lowest_c: -1.5, date: '2026-12-29', limits: [{ part: 'germination', status: 'safe' }, { part: 'flowers', status: 'reached' }, { part: 'fruit', status: 'close' }] });
  expect(data.weather!.days.map(({ risks }) => risks)).toEqual([[], ['frost', 'strong_wind'], []]);
  expect(data.weather!.days[0]!.spray_hours).toEqual([{ from: '09:00', to: '18:00' }]);
  expect(data.water).toMatchObject({ evaporation_mm: 6, rain_expected_mm: 2, needs: [{ stage: 'start' }, { stage: 'full', uses_mm: 6.9, after_rain_mm: 4.9, m3_per_hectare: 49 }, { stage: 'end', after_rain_mm: 0 }] });
  expect(data.prices[0]).toMatchObject({ kind: 'state', dinars: 140, without_premium: 100, premium_until: '2026-08-31' });
  expect((await ask({ place: 'Sfax', crop: 'zitoun' })).data).toMatchObject({ water: { needs: [{ stage: 'this_month', coefficient: 0.5 }] }, prices: [{ dinars: 10 }] });
  expect((await ask({ place: 'Kasserine', crop: 'pommes' })).data.water!.needs[0]).toMatchObject({ stage: 'bare', coefficient: 0.2 });
  expect((await ask({ place: 'Bizerte', crop: 'milk' })).data).toMatchObject({ water: null, cold: null, prices: [{ dinars: 1.34 }] });
  expect((await ask({ place: 'Bizerte' })).data).toMatchObject({ crop: null, water: null, prices: [] });
});

test('one source down: says what is missing', async () => {
  const noRain = (await ask({ place: 'Béja' }, { rain: null })).data;
  expect(noRain.rain).toBeNull();
  expect(noRain.notes.join(' ')).toContain('measured rain can’t be read');
  const noSky = (await ask({ place: 'Béja', crop: 'wheat' }, { sky: null })).data;
  expect(noSky).toMatchObject({ weather: null, water: null, cold: null });
  expect((await ask({ place: 'Béja' }, { rain: { broken: 1 }, sky: null })).error).toContain('do not guess');
  expect((await ask({ place: 'Béja', corp: 'wheat' })).error).toBeTruthy();
  const time = (hour: number) => new Date(Date.UTC(2026, 11, 28, 8 + hour)).toISOString();
  const met = { properties: { timeseries: Array.from({ length: 60 }, (_, hour) => ({ time: time(hour), data: { instant: { details: { air_temperature: 10 + (hour % 5), wind_speed: 3, relative_humidity: 60 } }, next_1_hours: { summary: { symbol_code: 'fair_day' }, details: { precipitation_amount: 0 } } } })) } };
  const backup = (await ask({ place: 'Béja', crop: 'wheat' }, { sky: null, met })).data;
  expect(backup.weather!.days.map((one) => one.evaporation_mm === null)).toEqual([true, false, false]);
  expect(backup.weather!.days[1]!.spray_hours).toEqual([{ from: '06:00', to: '18:00' }]);
  expect(backup.source.name).toContain('MET Norway');
  expect(backup.water!.days_counted).toBe(2);
});
