import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { addDays, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import data from '../data/coaches.json' with { type: 'json' };
import type { Call, CoachData } from '../data/types.ts';
import { finder } from '../stops.ts';
import { ramadanOn } from '../timetable.ts';

const { read, stops, trips } = data as unknown as CoachData;
export const find = finder(
  stops,
  {
    'Gare routière Tunis Nord (Bab Saadoun)': ['Tunis', 'تونس'], 'Gare routière Tunis Sud (Bab Alioua)': ['Tunis', 'تونس'], 'Djerba – Houmt Souk': ['Djerba'], Midoune: ['Djerba'], Ajim: ['Djerba'],
    Mejez: ['Medjez El Bab', 'Mejez El Bab', 'مجاز الباب'], Feriana: ['Fériana'], 'Sakiet Sidi Youssef': ['ساقية سيدي يوسف'], Makthar: ['Makther', 'مكثر'],
  },
  'SNTRI, the national coach company, does not stop there. A louage or a regional bus may; this tool has only SNTRI coaches. Do not guess a time.',
);

const stopName = z.string().trim().min(2).max(80);
export const input = z.object({
  from: stopName.describe('Town where the trip starts, in any spelling: Tunis, تونس, sfa9es'),
  to: stopName.describe('Town where it ends'),
  date: isoDate.optional().describe('Day of travel. Leave out for today in Tunisia.'),
  after: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM').optional().describe('Earliest departure, Tunisian time. Leave out for now (today) or the whole day (another date).'),
  limit: z.number().int().min(1).max(20).default(5),
});
const coach = z.object({
  line: z.string().describe('SNTRI line number'),
  from: z.string(), from_ar: z.string(), departs: z.string(),
  to: z.string(), to_ar: z.string(), arrives: z.string(), arrives_next_day: z.boolean(),
  duration_min: z.number(), km: z.number(),
  price_about: z.number().describe('Dinars, worked out from the distance. Within 0.1 dinar of every price we checked on SNTRI’s site. Say "about"'),
});
const output = z.object({
  date: z.string(),
  coaches: z.array(coach),
  more_coaches: z.number().describe('Later coaches that day, beyond the limit'),
  next_service: z.object({ date: z.string(), first_coach: coach }).nullable().describe('When no coach is left that day: the first one on the next day with service'),
  ...provenance,
});
type Coach = z.infer<typeof coach>;

/** SNTRI's price grows with the distance: 3 dinars at least, 75 millimes a kilometre up to 150, about 62 after.
 * Fitted to 41 prices on its site: 38 come out exact, 3 are 0.1 dinar away. */
export const price = (km: number) => Math.max(3, Math.ceil((km <= 150 ? 0.075 * km : 11.25 + 0.0616 * (km - 150)) * 10 - 0.4) / 10);

const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const clock = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** The shortest part of one trip between two sets of stops. */
function ride(calls: Call[], from: number[], to: number[]): [Call, Call] | undefined {
  const start = calls.findLastIndex(([stop], i) => from.includes(stop) && calls.slice(i + 1).some(([end]) => to.includes(end)));
  if (start < 0) return undefined;
  return [calls[start]!, calls.slice(start + 1).find(([stop]) => to.includes(stop))!];
}

/** Coaches leaving on `date`, including those that left their first stop the evening before. */
export function coachesOn(from: number[], to: number[], date: string): (Coach & { at: number })[] {
  return trips.flatMap(({ line, not_on, calls }) => {
    const part = ride(calls, from, to);
    if (!part) return [];
    const [[a, leaves, start], [b, arrives, end]] = part;
    const late = Math.floor(leaves / 1440);
    if (not_on === days[new Date(`${addDays(date, -late)}T00:00:00Z`).getUTCDay()]) return [];
    const at = leaves - late * 1440;
    const km = Math.abs(end - start);
    return [{ at, line, from: stops[a]![0], from_ar: stops[a]![1], departs: clock(leaves), to: stops[b]![0], to_ar: stops[b]![1], arrives: clock(arrives), arrives_next_day: at + arrives - leaves >= 1440, duration_min: arrives - leaves, km, price_about: price(km) }];
  }).sort((x, y) => x.at - y.at || x.duration_min - y.duration_min);
}
const direct = (from: number[], to: number[]) => trips.some(({ calls }) => ride(calls, from, to));

/** The stops to use for two names: the exact ones, or the wider ones when only those have a direct coach. */
export function between(from: string, to: string): [number[], number[]] {
  const [start, end] = [find(from), find(to)];
  for (const [a, b] of [[start.exact, end.exact], [start.wide, end.exact], [start.exact, end.wide], [start.wide, end.wide]] as const) if (direct(a, b)) return [a, b];
  if (start.wide.some((stop) => end.wide.includes(stop))) throw new ToolError('Departure and arrival are the same place.');
  throw new ToolError(`No direct SNTRI coach goes from "${from}" to "${to}". Say so. A louage, a train or a regional bus may; this tool has only SNTRI coaches and does not plan a change.`);
}

/** For the website: every departure from its first stop, the towns with the most departures first. */
export const allCoaches = trips.map(({ line, calls }) => {
  const [[a, leaves], [b, arrives]] = [calls[0]!, calls.at(-1)!];
  return { line, at: leaves, from: stops[a]![0], from_ar: stops[a]![1], departs: clock(leaves), to: stops[b]![0], to_ar: stops[b]![1], arrives: clock(arrives), size: trips.filter((trip) => trip.calls[0]![0] === a).length };
}).sort((x, y) => y.size - x.size || x.from.localeCompare(y.from, 'fr') || x.at - y.at);

export const towns = stops.filter((_, i) => trips.filter(({ calls }) => calls.some(([stop]) => stop === i)).length > 1).map(([fr, ar]) => [fr, ar] as const);
export const count = { lines: new Set(trips.map(({ line }) => line)).size, trips: trips.length, stops: stops.length };

export function registerCoaches(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_intercity_bus',
    {
      title: 'Intercity bus times in Tunisia',
      description:
        `Next direct SNTRI coaches (the national bus company, كار, الشركة الوطنية للنقل بين المدن) between two Tunisian towns: ${trips.length} daily departures, ${stops.length} stops, with times, length of the trip and about what a ticket costs. ` +
        'For questions like "wa9tech el kar men tounes l jerba?", "وقتاش الكار لقفصة؟" or "Quel bus pour Tozeur ce soir ?". ' +
        'Not for city buses in Tunis (tunisia_metro_bus), regional companies such as Soretras or STS, trains or louages.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ from, to, date: requested, after, limit }) => {
      const now = tunisNow(deps.now());
      const date = requested ?? now.date;
      if (date < read) throw new ToolError(`These times were read on ${read}. There is no timetable for ${date}.`);
      const [start, end] = between(from, to);
      const earliest = after ? Number(after.slice(0, 2)) * 60 + Number(after.slice(3)) : date === now.date ? now.minutes : 0;
      const show = ({ at: _, ...item }: Coach & { at: number }): Coach => item;
      const left = coachesOn(start, end, date).filter(({ at }) => at >= earliest);
      let next: z.infer<typeof output>['next_service'] = null;
      for (let i = 1; !left.length && !next && i <= 7; i++) {
        const first = coachesOn(start, end, addDays(date, i))[0];
        if (first) next = { date: addDays(date, i), first_coach: show(first) };
      }
      const notes = [
        `Times come from SNTRI’s own site, read on ${read}. SNTRI gives no end date and can change them, and delays are not included. Check at the station before an important trip.`,
        'SNTRI prints no days of service. We take every coach as daily, except five lines that its open data says skip one day a week. Public holidays may differ.',
      ];
      if (from !== to && [...start, ...end].filter((stop) => stops[stop]![0].startsWith('Gare routière Tunis')).length) notes.push('Tunis has two coach stations: Bab Saadoun for the north and Bab Alioua for the south. Say which one the coach uses.');
      if (date > addDays(read, 180)) notes.push(`These times are more than six months older than ${date}, and may have changed.`);
      if (ramadanOn(date)) notes.push(`${date} falls in Ramadan (estimated dates). Times may change then; this server has no Ramadan timetable.`);
      const structuredContent = {
        date, coaches: left.slice(0, limit).map(show), more_coaches: Math.max(0, left.length - limit), next_service: next,
        source: { name: 'SNTRI, the national intercity bus company; stop positions and Arabic names from Thniya', url: 'https://sntri.com.tn', licence: 'No licence stated by SNTRI; Thniya’s part is under ODbL 1.0' },
        freshness: 'published' as const, notes,
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
