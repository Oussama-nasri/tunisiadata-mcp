import * as z from 'zod';
import { daysBetween, expectShape, getJson, ToolError, tunisNow, type Deps } from '../core.ts';
import { metSteps, source as metSource } from './met-norway.ts';

export interface Hour { date: string; hour: number; temperature: number; humidity: number | null; wind: number; rain: number }
export interface FarmDay { date: string; min: number; max: number; rain: number; wind: number; gusts: number | null; /** Reference evapotranspiration, mm. Null: not enough of the day is known. */ et0: number | null }
export interface FarmWeather { days: FarmDay[]; hours: Hour[]; source: typeof metSource; backup: boolean }

const numbers = z.array(z.number());
const shape = z.object({
  daily: z.object({ time: z.array(z.string()).min(1), temperature_2m_min: numbers, temperature_2m_max: numbers, precipitation_sum: numbers, wind_speed_10m_max: numbers, wind_gusts_10m_max: numbers, et0_fao_evapotranspiration: numbers })
    .refine((daily) => Object.values(daily).every((list) => list.length === daily.time.length)),
  hourly: z.object({ time: z.array(z.string()).min(1), temperature_2m: numbers, relative_humidity_2m: numbers, precipitation: numbers, wind_speed_10m: numbers })
    .refine((hourly) => Object.values(hourly).every((list) => list.length === hourly.time.length)),
});

async function openMeteo(deps: Deps, spot: { lat: number; lon: number }, days: number): Promise<FarmWeather> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: String(spot.lat), longitude: String(spot.lon), timezone: 'Africa/Tunis', forecast_days: String(days),
    daily: 'temperature_2m_min,temperature_2m_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,et0_fao_evapotranspiration',
    hourly: 'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m',
  }).toString();
  const { status, body } = await getJson(deps, 'Open-Meteo', url, 900);
  if (status !== 200) throw new ToolError(`Open-Meteo refused the request (HTTP ${status}).`);
  const { daily, hourly } = expectShape('Open-Meteo', shape, body);
  return {
    days: daily.time.map((date, i) => ({ date, min: daily.temperature_2m_min[i]!, max: daily.temperature_2m_max[i]!, rain: daily.precipitation_sum[i]!, wind: daily.wind_speed_10m_max[i]!, gusts: daily.wind_gusts_10m_max[i]!, et0: daily.et0_fao_evapotranspiration[i]! })),
    // Their rain is that of the hour before: the rain of 08:00-09:00 stands at 09:00.
    hours: hourly.time.slice(0, -1).map((time, i) => ({ date: time.slice(0, 10), hour: Number(time.slice(11, 13)), temperature: hourly.temperature_2m[i]!, humidity: hourly.relative_humidity_2m[i]!, wind: hourly.wind_speed_10m[i]!, rain: hourly.precipitation[i + 1]! })),
    source: { name: 'Weather data by Open-Meteo.com', url: 'https://open-meteo.com/', licence: 'CC BY 4.0; free for non-commercial use' },
    backup: false,
  };
}

/** Radiation at the top of the air, MJ/m² a day (FAO 56, equation 21). */
export function radiation(lat: number, date: string): number {
  const day = daysBetween(`${date.slice(0, 4)}-01-01`, date) + 1;
  const phi = (lat * Math.PI) / 180;
  const near = 1 + 0.033 * Math.cos((2 * Math.PI * day) / 365);
  const tilt = 0.409 * Math.sin((2 * Math.PI * day) / 365 - 1.39);
  const sunset = Math.acos(-Math.tan(phi) * Math.tan(tilt));
  return ((24 * 60) / Math.PI) * 0.082 * near * (sunset * Math.sin(phi) * Math.sin(tilt) + Math.cos(phi) * Math.cos(tilt) * Math.sin(sunset));
}
/** Reference evapotranspiration from temperatures alone (Hargreaves; FAO 56, equation 52). */
export const hargreaves = (min: number, max: number, lat: number, date: string) => 0.0023 * ((min + max) / 2 + 17.8) * Math.sqrt(Math.max(0, max - min)) * radiation(lat, date) * 0.408;

const round = (value: number) => Math.round(value * 10) / 10;
async function metNorway(deps: Deps, spot: { lat: number; lon: number }, days: number): Promise<FarmWeather> {
  const steps = (await metSteps(deps, spot)).map((step) => ({ ...step, ...tunisNow(step.at) }));
  const today = tunisNow(deps.now()).date;
  const dates = [...new Set(steps.map(({ date }) => date))].filter((date) => date >= today).slice(0, days);
  if (!dates.length || dates[0] !== today) throw new ToolError('MET Norway sent an old forecast. Say so; do not guess the weather.');
  return {
    days: dates.map((date) => {
      const all = steps.filter((step) => step.date === date);
      const temperatures = all.flatMap(({ here, next }) => [here.air_temperature, next?.details.air_temperature_min, next?.details.air_temperature_max]).filter((value) => value !== undefined);
      const [min, max] = [Math.min(...temperatures), Math.max(...temperatures)];
      const whole = all[0]!.minutes <= 6 * 60;
      return { date, min, max, rain: round(all.reduce((sum, { next }) => sum + (next?.details.precipitation_amount ?? 0), 0)), wind: round(Math.max(...all.map(({ here }) => here.wind_speed)) * 3.6), gusts: null, et0: whole ? round(hargreaves(min, max, spot.lat, date)) : null };
    }),
    hours: steps.filter(({ hourly, date }) => hourly && dates.includes(date)).map(({ date, minutes, here, next }) => ({ date, hour: Math.floor(minutes / 60), temperature: here.air_temperature, humidity: here.relative_humidity ?? null, wind: round(here.wind_speed * 3.6), rain: next?.details.precipitation_amount ?? 0 })),
    source: metSource,
    backup: true,
  };
}

/** The forecast for a field, hour by hour. MET Norway answers when Open-Meteo can't. */
export async function farmWeather(deps: Deps, spot: { lat: number; lon: number }, days: number): Promise<FarmWeather> {
  try { return await openMeteo(deps, spot, days); } catch (error) { if (!(error instanceof ToolError)) throw error; }
  return metNorway(deps, spot, days);
}
