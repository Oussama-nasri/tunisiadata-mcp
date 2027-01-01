import * as z from 'zod';
import { expectShape, getJson, ToolError, tunisNow, type Deps } from '../core.ts';

export const provider = 'MET Norway';
export const source = { name: 'Based on data from MET Norway', url: 'https://api.met.no/', licence: 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); daily figures worked out by this server' };

/** MET Norway asks every application for its name and a link to its owner. Change both if you run your own copy. */
const agent = 'tunisiadata-mcp github.com/Oussama-nasri/tunisiadata-mcp';

const period = z.object({ summary: z.object({ symbol_code: z.string() }), details: z.object({ precipitation_amount: z.number().optional(), air_temperature_max: z.number().optional(), air_temperature_min: z.number().optional() }) });
const step = z.object({
  time: z.string(),
  data: z.object({ instant: z.object({ details: z.object({ air_temperature: z.number(), wind_speed: z.number(), relative_humidity: z.number().optional() }) }), next_1_hours: period.optional(), next_6_hours: period.optional() }),
});
const shape = z.object({ properties: z.object({ timeseries: z.array(step).min(1) }) });

/** Their symbols in the words of the other provider, from the calmest to the worst: the worst one names the day. */
const skies: [RegExp, string][] = [
  [/^clearsky/, 'clear sky'], [/^fair/, 'mainly clear'], [/^partlycloudy/, 'partly cloudy'], [/^cloudy/, 'overcast'], [/^fog/, 'fog'],
  [/^lightrainshowers_/, 'light showers'], [/^lightrain$/, 'light rain'], [/^rainshowers_/, 'showers'], [/^rain$/, 'rain'], [/^heavyrain(showers_|$)/, 'heavy rain'],
  [/^(light|heavy)?sleet(showers_|$)/, 'sleet'], [/^lightsnow(showers_|$)/, 'light snow'], [/^snow(showers_|$)/, 'snow'], [/^heavysnow(showers_|$)/, 'heavy snow'], [/thunder/, 'thunderstorm'],
];
const rank = (symbol: string) => skies.findIndex(([pattern]) => pattern.test(symbol));
const words = (symbol: string) => skies[rank(symbol)]?.[1] ?? `unknown (${symbol})`;
const round = (value: number) => Math.round(value * 10) / 10;

/** Their forecast as it comes: steps of one hour, and after two or three days of six. */
export async function metSteps(deps: Deps, spot: { lat: number; lon: number }) {
  const url = new URL('https://api.met.no/weatherapi/locationforecast/2.0/complete');
  // They ask for four decimals at most; two are about a kilometre, and let neighbours share an answer.
  url.search = new URLSearchParams({ lat: spot.lat.toFixed(2), lon: spot.lon.toFixed(2) }).toString();
  const { status, body } = await getJson(deps, provider, url, 1800, { 'User-Agent': agent });
  if (status !== 200) throw new ToolError(`${provider} refused the request (HTTP ${status}). Say so; do not guess the weather.`);
  return expectShape(provider, shape, body).properties.timeseries.map(({ time, data }) => {
    const next = data.next_1_hours ?? data.next_6_hours;
    return { at: new Date(time), next, hourly: !!data.next_1_hours, here: data.instant.details };
  });
}

/** The forecast of MET Norway, in days of Tunisia. */
export async function metForecast(deps: Deps, spot: { lat: number; lon: number }, days: number) {
  const now = deps.now();
  const steps = await metSteps(deps, spot);
  const started = steps.filter(({ at }) => at <= now);
  const current = started.at(-1) ?? steps[0]!;
  if (Math.abs(current.at.getTime() - now.getTime()) > 3 * 3_600_000) throw new ToolError(`${provider} sent an old forecast. Say so; do not guess the weather.`);

  const byDay = new Map<string, typeof steps>();
  for (const one of steps.slice(Math.max(0, started.length - 1))) {
    const { date } = tunisNow(one.at);
    byDay.set(date, [...(byDay.get(date) ?? []), one]);
  }
  const clock = tunisNow(current.at);
  return {
    current: {
      time: `${clock.date}T${String(Math.floor(clock.minutes / 60)).padStart(2, '0')}:${String(clock.minutes % 60).padStart(2, '0')}`,
      conditions: words(current.next?.summary.symbol_code ?? ''),
      temperature_c: round(current.here.air_temperature),
      wind_kmh: round(current.here.wind_speed * 3.6),
    },
    days: [...byDay].slice(0, days).map(([date, all]) => {
      const temperatures = all.flatMap(({ here, next }) => [here.air_temperature, next?.details.air_temperature_min, next?.details.air_temperature_max]).filter((value) => value !== undefined);
      const symbols = all.flatMap(({ next }) => (next ? [next.summary.symbol_code] : []));
      return {
        date,
        conditions: words(symbols.reduce((x, y) => (rank(y) > rank(x) ? y : x), symbols[0] ?? '')),
        min_c: round(Math.min(...temperatures)),
        max_c: round(Math.max(...temperatures)),
        rain_mm: round(all.reduce((sum, { next }) => sum + (next?.details.precipitation_amount ?? 0), 0)),
        rain_chance_percent: null,
        max_wind_kmh: round(Math.max(...all.map(({ here }) => here.wind_speed)) * 3.6),
      };
    }),
  };
}
