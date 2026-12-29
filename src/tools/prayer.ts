import type { McpServer } from '@modelcontextprotocol/server';
import { CalculationParameters, Coordinates, PrayerTimes } from 'adhan';
import * as z from 'zod';
import { expectShape, getJson, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { ramadanOn } from '../timetable.ts';
import { locate } from './weather.ts';

const provider = 'The weather institute (INM)';

export const input = z.object({
  place: z.string().trim().min(2).max(80).describe('A town in Tunisia in Latin, Arabic or Arabizi letters: Sfax, صفاقس, sfa9es'),
  date: isoDate.optional().describe('Day, YYYY-MM-DD. Leave out for today.'),
});

const clock = z.string().regex(/^\d{2}:\d{2}$/);
const output = z.object({
  place: z.string(),
  date: z.string(),
  official: z.boolean().describe('true: the times INM publishes. false: calculated here, because INM had none to give.'),
  fajr: clock.describe('Sobh. The fast starts here.'),
  dhuhr: clock,
  asr: clock,
  maghrib: clock.describe('Sunset prayer. In Ramadan, iftar.'),
  isha: clock,
  ramadan: z.boolean().describe('Whether this day is expected to fall in Ramadan'),
  ...provenance,
});

const officialShape = z.object({
  data: z.object({ date: z.string(), sobh: clock, dhohr: clock, aser: clock, magreb: clock, isha: clock }),
});

/** Sun angles of 18°, as INM's own times imply, then minutes added to match them.
 * Fajr leans early and maghrib late, so that a gap never cuts a fast short. Checked against INM's
 * times of 15 February 2027 in all 31 towns it covers: fajr 0 to 5 minutes early, maghrib 0 to 4 late. */
export function calculate(lat: number, lon: number, date: string) {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const rules = new CalculationParameters(null, 18, 18);
  rules.adjustments = { fajr: -5, sunrise: 0, dhuhr: 7, asr: 0, maghrib: 6, isha: 2 };
  const times = new PrayerTimes(new Coordinates(lat, lon), new Date(year, month - 1, day), rules);
  const show = (time: Date) => {
    const { minutes } = tunisNow(time);
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  };
  return { fajr: show(times.fajr), dhuhr: show(times.dhuhr), asr: show(times.asr), maghrib: show(times.maghrib), isha: show(times.isha) };
}

async function askInm(deps: Deps, town: string, date: string) {
  try {
    const { body } = await getJson(deps, provider, new URL(`https://www.meteo.tn/horaire_gouvernorat/${date}/${town}`), 86_400);
    const { data } = expectShape(provider, officialShape, body);
    if (!data.date.startsWith(date)) return undefined;
    return { fajr: data.sobh, dhuhr: data.dhohr, asr: data.aser, maghrib: data.magreb, isha: data.isha };
  } catch (error) {
    if (error instanceof ToolError) return undefined; // the calculation takes over
    throw error;
  }
}

export const prayerNames = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

/** Official times when INM has them, calculated ones otherwise. */
export async function prayerTimes(deps: Deps, spot: { lat: number; lon: number; inm?: string | undefined }, date: string) {
  const official = spot.inm ? await askInm(deps, spot.inm, date) : undefined;
  const ramadan = ramadanOn(date);

  const notes: string[] = [];
  if (!official)
    notes.push(
      `${spot.inm ? 'INM gave no times for this day' : 'This server only has official times for the main towns'}, so these are calculated. They can be a few minutes off. For iftar, wait for the call to prayer.`,
    );
  if (ramadan) notes.push('Expected to be in Ramadan: iftar is at maghrib and the fast starts at fajr. The first and last days depend on the moon and the official announcement.');
  return { times: official ?? calculate(spot.lat, spot.lon, date), official: !!official, ramadan: !!ramadan, notes };
}

export function registerPrayer(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_prayer_times',
    {
      title: 'Prayer times in Tunisia',
      description:
        'The five prayer times for a town in Tunisia, on any day, and so the time of iftar and the start of the fast in Ramadan. ' +
        'For questions like "wa9tech el maghreb fi Sousse?", "وقتاش شقان الفطر؟" or "à quelle heure est le fajr demain à Tunis ?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ place, date = tunisNow(deps.now()).date }) => {
      const spot = await locate(deps, place);
      const { times, official, ramadan, notes } = await prayerTimes(deps, spot, date);
      const structuredContent = {
        place: spot.label,
        date,
        official,
        ...times,
        ramadan,
        source: official
          ? { name: 'Institut National de la Météorologie (INM)', url: 'https://www.meteo.tn/fr/heures-prieres', licence: 'INM asks for its written agreement before its services are passed on: https://www.meteo.tn/fr/droits-de-reproduction' }
          : { name: 'Calculated with adhan-js, at sun angles of 18°', url: 'https://github.com/batoulapps/adhan-js', licence: 'MIT' },
        freshness: official ? ('published' as const) : ('calculated' as const),
        notes,
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
