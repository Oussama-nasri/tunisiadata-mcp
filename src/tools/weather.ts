import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { expectShape, getJson, provenance, ToolError, type Deps } from '../core.ts';
import { findPlace, places } from '../places.ts';
import { metForecast, source as metSource } from './met-norway.ts';
import { point } from './places.ts';

const provider = 'Open-Meteo';

// WMO weather codes: https://open-meteo.com/en/docs
const conditions: Record<number, string> = {
  0: 'clear sky', 1: 'mainly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog',
  51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 56: 'light freezing drizzle', 57: 'freezing drizzle',
  61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'light freezing rain', 67: 'freezing rain',
  71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains',
  80: 'light showers', 81: 'showers', 82: 'violent showers', 85: 'light snow showers', 86: 'snow showers',
  95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with heavy hail',
};
const describe = (code: number) => conditions[code] ?? `unknown (WMO code ${code})`;

export const input = z.object({
  place: z.string().trim().min(2).max(80).describe('A town in Tunisia in Latin, Arabic or Arabizi letters: Sfax, صفاقس, sfa9es'),
  days: z.number().int().min(1).max(7).default(3).describe('Days to return, starting today. Use 2 for tomorrow.'),
});

const output = z.object({
  place: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  current: z.object({
    time: z.string().describe('Tunisian time'),
    conditions: z.string(),
    temperature_c: z.number(),
    wind_kmh: z.number(),
  }),
  days: z.array(
    z.object({
      date: z.string(),
      conditions: z.string(),
      min_c: z.number(),
      max_c: z.number(),
      rain_mm: z.number(),
      rain_chance_percent: z.number().nullable().describe('Null: the source does not give it'),
      max_wind_kmh: z.number(),
    }),
  ),
  ...provenance,
});

const numbers = z.array(z.number());
const forecastShape = z.object({
  current: z.object({ time: z.string(), temperature_2m: z.number(), wind_speed_10m: z.number(), weather_code: z.number() }),
  daily: z
    .object({
      time: z.array(z.string()).min(1),
      weather_code: numbers,
      temperature_2m_min: numbers,
      temperature_2m_max: numbers,
      precipitation_sum: numbers,
      precipitation_probability_max: z.array(z.number().nullable()),
      wind_speed_10m_max: numbers,
    })
    .refine((daily) => Object.values(daily).every((list) => list.length === daily.time.length)),
});
const placesShape = z.object({
  results: z
    .array(z.object({ name: z.string(), latitude: z.number(), longitude: z.number(), feature_code: z.string(), country_code: z.string(), admin1: z.string().optional() }))
    .default([]),
});

/** Known towns resolve without a network call; the rest go to the provider's place search. */
export async function locate(deps: Deps, name: string) {
  const known = findPlace(name);
  if (known) return { label: known.name, lat: known.lat, lon: known.lon, inm: known.inm };

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.search = new URLSearchParams({ name, count: '10', countryCode: 'TN' }).toString();
  let answer: z.infer<typeof placesShape>;
  try {
    const { status, body } = await getJson(deps, provider, url, 86_400);
    if (status !== 200) throw new ToolError(`HTTP ${status}`);
    answer = expectShape(provider, placesShape, body);
  } catch (error) {
    if (!(error instanceof ToolError)) throw error;
    // Without their search, our own map still knows the delegations and neighbourhoods.
    const { lat, lon, end } = point(name);
    return { label: end.name === end.governorate ? end.name : `${end.name}, ${end.governorate}`, lat, lon };
  }
  // PPL* = populated places. This drops airports, mountain passes and the country itself.
  const found = answer.results.find(
    (result) => result.country_code === 'TN' && result.feature_code.startsWith('PPL'),
  );
  if (!found)
    throw new ToolError(`No town called "${name}" found in Tunisia. Try its French spelling or a larger town nearby, such as ${places.slice(0, 5).map((place) => place.name).join(', ')}.`);
  return { label: [found.name, found.admin1].filter(Boolean).join(', '), lat: found.latitude, lon: found.longitude };
}

async function openMeteo(deps: Deps, spot: { lat: number; lon: number }, days: number) {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: String(spot.lat),
    longitude: String(spot.lon),
    timezone: 'Africa/Tunis',
    forecast_days: String(days),
    current: 'temperature_2m,wind_speed_10m,weather_code',
    daily: 'weather_code,temperature_2m_min,temperature_2m_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',
  }).toString();
  const { status, body } = await getJson(deps, provider, url, 900);
  if (status !== 200) throw new ToolError(`${provider} refused the request (HTTP ${status}). Say so; do not guess the weather.`);
  const { current, daily } = expectShape(provider, forecastShape, body);

  return {
    current: {
      time: current.time,
      conditions: describe(current.weather_code),
      temperature_c: current.temperature_2m,
      wind_kmh: current.wind_speed_10m,
    },
    days: daily.time.map((date, i) => ({
      date,
      conditions: describe(daily.weather_code[i]!),
      min_c: daily.temperature_2m_min[i]!,
      max_c: daily.temperature_2m_max[i]!,
      rain_mm: daily.precipitation_sum[i]!,
      rain_chance_percent: daily.precipitation_probability_max[i]!,
      max_wind_kmh: daily.wind_speed_10m_max[i]!,
    })),
  };
}

/** The forecast from today on. When Open-Meteo is down or its free calls of the day are used up, it comes from MET Norway. */
export async function forecast(deps: Deps, spot: { label: string; lat: number; lon: number }, days: number) {
  const where = { place: spot.label, latitude: spot.lat, longitude: spot.lon };
  try {
    return { ...where, ...(await openMeteo(deps, spot, days)), source: { name: 'Weather data by Open-Meteo.com', url: 'https://open-meteo.com/', licence: 'CC BY 4.0; free for non-commercial use' }, notes: [] };
  } catch (error) {
    if (!(error instanceof ToolError)) throw error;
  }
  return { ...where, ...(await metForecast(deps, spot, days)), source: metSource, notes: ['The weather comes from MET Norway, the backup source. It gives no chance of rain, and for today only the hours that are left.'] };
}

export function registerWeather(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_weather',
    {
      title: 'Weather in Tunisia',
      description:
        'Current weather and a forecast of up to 7 days for a town in Tunisia: temperature, rain and wind. ' +
        'For questions like "chnowa el ta9s ghodwa fi Sousse?", "باش تصب المطر؟" or "do I need an umbrella in Bizerte?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ place, days }) => {
      const spot = await locate(deps, place);
      const { notes, ...sky } = await forecast(deps, spot, days);
      const structuredContent = {
        ...sky,
        freshness: 'forecast' as const,
        notes: [...notes, 'Computed by weather models, the current conditions included. For official warnings, check the national weather service (INM, meteo.tn).'],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
