import { expect, test } from 'vitest';
import { connect, fakeFetch, fixture } from '../helpers.ts';
import { strings } from '../../src/site/strings.ts';

/** Invented steps in the form of MET Norway. `hours` is how long the step lasts. */
const step = (time: string, temperature: number, symbol: string, rain: number, hours: 1 | 6 = 1, extra = {}) => ({
  time,
  data: { instant: { details: { air_temperature: temperature, wind_speed: 5 } }, [`next_${hours}_hours`]: { summary: { symbol_code: symbol }, details: { precipitation_amount: rain, ...extra } }, ...(hours === 1 && { next_6_hours: { summary: { symbol_code: 'rain' }, details: { precipitation_amount: 99 } } }) },
});
const sky = { properties: { timeseries: [
  step('2026-12-28T06:00:00Z', 1, 'clearsky_day', 50), // over: not counted
  step('2026-12-28T08:00:00Z', 12.04, 'fair_day', 0.2),
  step('2026-12-28T22:00:00Z', 9, 'lightrain', 0.3), // 23:00 in Tunisia
  step('2026-12-28T23:00:00Z', 8, 'cloudy', 0), // already the 29th in Tunisia
  step('2026-12-29T12:00:00Z', 15, 'rainandthunder', 4, 6, { air_temperature_min: 7, air_temperature_max: 18 }),
  step('2026-12-30T12:00:00Z', 5, 'lightsleet', 1, 6),
] } };
const ask = async (answers: Record<string, unknown>, args: Record<string, unknown> = { place: 'Sfax', days: 3 }, now = '2026-12-28T08:30:00Z') => {
  const { fetch, asked } = fakeFetch(answers);
  const agents: unknown[] = [];
  const { call } = await connect({ now: () => new Date(now), fetch: (url, init) => {
    if (url.includes('api.met.no')) agents.push((init?.headers as Record<string, string>)['User-Agent']);
    return fetch(url, init);
  } });
  return { ...(await call('tunisia_weather', args)), asked, agents };
};

test('takes over when Open-Meteo refuses, in days of Tunisia', async () => {
  const { data, error, agents, asked } = await ask({ 'open-meteo': { error: true, reason: 'Daily API request limit exceeded.' }, 'met.no': sky });
  expect(error).toBeUndefined();
  expect(data.source.name).toContain('MET Norway');
  expect(data.current).toEqual({ time: '2026-12-28T09:00', conditions: 'mainly clear', temperature_c: 12, wind_kmh: 18 });
  expect(data.days).toEqual([
    { date: '2026-12-28', conditions: 'light rain', min_c: 9, max_c: 12, rain_mm: 0.5, rain_chance_percent: null, max_wind_kmh: 18 },
    { date: '2026-12-29', conditions: 'thunderstorm', min_c: 7, max_c: 18, rain_mm: 4, rain_chance_percent: null, max_wind_kmh: 18 },
    { date: '2026-12-30', conditions: 'sleet', min_c: 5, max_c: 5, rain_mm: 1, rain_chance_percent: null, max_wind_kmh: 18 },
  ]);
  expect(data.notes[0]).toContain('backup');
  expect(agents).toEqual(['tunisiadata-mcp github.com/Oussama-nasri/tunisiadata-mcp']);
  expect(asked.at(-1)!.search).toBe('?lat=34.74&lon=10.76');
  for (const lang of ['fr', 'ar'] as const) expect(strings[lang].sky.sleet).toBeTruthy();
});

test('is not asked when Open-Meteo answers', async () => {
  const { data, agents } = await ask({ 'open-meteo': fixture('forecast') });
  expect(data.source.name).toContain('Open-Meteo');
  expect(agents).toEqual([]);
});

test('gives no weather when both fail, or when the backup is old', async () => {
  expect((await ask({ 'open-meteo': 'down', 'met.no': 'down' })).error).toContain('do not guess');
  expect((await ask({ 'open-meteo': 'down', 'met.no': sky }, undefined, '2027-01-05T08:00:00Z')).error).toContain('old forecast');
});

test('finds a town on our own map when the place search is down too', async () => {
  const { data } = await ask({ 'open-meteo': 'down', 'met.no': sky }, { place: 'Ghomrassen', days: 1 });
  expect(data.place).toBe('Ghomrassen, Tataouine');
  expect(data.latitude).toBeCloseTo(33.06, 1);
});

test('my day names the backup', async () => {
  const { fetch } = fakeFetch({ 'open-meteo': 'down', 'met.no': sky, 'meteo.tn': 'down' });
  const { call } = await connect({ now: () => new Date('2026-12-28T08:30:00Z'), fetch });
  const { data } = await call('tunisia_my_day', { place: 'Sfax' });
  expect(data.weather).toMatchObject({ now_c: 12, rain_mm: 0.5 });
  expect(data.source.name).toContain('MET Norway');
});
