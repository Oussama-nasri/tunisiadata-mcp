import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { addDays, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { findPlace } from '../places.ts';
import { loose } from '../text.ts';
import { findStations, holidayOn, lineById, ramadanOn, rideOn, ridesOn, stationById, timetable } from '../timetable.ts';
import { between, coachesOn, find } from './coaches.ts';
import { search, stops } from './louage.ts';
import { lastMinute, strikesOn, strikesShape } from './strikes.ts';

const town = z.string().trim().min(2).max(80);
export const input = z.object({
  from: town.describe('Town where the trip starts, in any spelling: Tunis, تونس, sfa9es'),
  to: town.describe('Town where it ends'),
  date: isoDate.optional().describe('Day of travel. Leave out for today in Tunisia.'),
  after: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM').optional().describe('Earliest departure, Tunisian time. Leave out for now (today) or 05:00 (another date).'),
});

const modes = ['train', 'coach', 'louage'] as const;
type Mode = (typeof modes)[number];
const departure = z.object({ from: z.string(), to: z.string(), departs: z.string(), arrives: z.string(), arrives_next_day: z.boolean(), duration_min: z.number(), line: z.string().describe('Train number or SNTRI line') });
const option = z.object({
  mode: z.enum(modes),
  from: z.string().describe('Station or stop of the first departure. For a louage, the town'),
  to: z.string(),
  date: z.string().nullable().describe('Day of the departures. Later than the day asked when nothing is left that day. Null for a louage: it leaves when full'),
  departures: z.array(departure).describe('The next ones, at most 5. Empty for a louage'),
  more_departures: z.number().describe('Later ones that day, beyond these'),
  night_departures: z.number().describe('Left out because they leave between midnight and 05:00. Mention them'),
  last_departure: z.string().nullable(),
  change_at: z.string().nullable().describe('Louage only: the town where to change when there is no direct line. Nobody confirmed that the two connect'),
  price: z
    .object({
      dinars: z.number().describe('Cheapest seat. For a train, second class'),
      up_to: z.number().describe('Dearest seat. For a train, first class. For a louage or a coach, the dearest road'),
      basis: z.enum(['indicative', 'worked out', 'estimate']).describe('indicative: typical fare on SNCFT’s site. worked out: from the distance, within 0.1 dinar of the prices checked. estimate: official 2020 fare plus the rise of 2022'),
    })
    .nullable()
    .describe('Always say "about". Null when unknown: say so, do not guess'),
});
type Option = z.infer<typeof option>;
const output = z.object({
  from: z.string(),
  to: z.string(),
  date: z.string(),
  options: z.array(option),
  unavailable: z.array(z.object({ mode: z.enum(modes), reason: z.enum(['no stop', 'no direct line', 'no timetable']).describe('no stop: it does not serve one of the towns under this name. no direct line: both have it, without a direct trip. no timetable: ours does not cover this day') })),
  cheapest: z.enum(modes).nullable().describe('Null when a price is missing or there is one option'),
  arrives_first: z.enum(modes).nullable().describe('Train or coach, by the timetable. Null when only one of them runs, or for another day without `after`. A louage has no timetable, so it is never compared'),
  shortest: z.object({ mode: z.enum(modes), date: z.string(), departs: z.string(), duration_min: z.number() }).nullable().describe('The one departure with the shortest ride, among all the trains and coaches left. Name its time: other departures of the same mode can be slower. Null when only one of the two runs'),
  strikes: strikesShape.describe('Strikes in transport or fuel announced for these days, and those called off. An empty list does NOT mean that there is none. Null: no newspaper answered, so say that strikes could not be checked'),
  ...provenance,
});

/** The only four fares on SNCFT's page of typical fares: second class, first class. The page has no date.
 * It could not be opened from here, so these were read in a search engine's copy, on 28 December 2026. */
const trainFares: [string, string, number, number][] = [
  ['Tunis', 'Sousse', 9, 12],
  ['Tunis', 'Sfax', 15, 20],
  ['Tunis', 'Gabès', 22, 30],
  ['Sousse', 'Monastir', 2, 3],
];
const faresUrl = 'https://www.sncft.com.tn/voyageurs/tarifs/';
const fareOf = (from: string, to: string) => trainFares.find(([a, b]) => (a === from && b === to) || (a === to && b === from));

/** The one name in both timetables that means two places: its station and its coach stop are 127 km apart. A test looks for others. */
export const twoPlaces = loose('Khanguet');

const clock = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const trainFrom = timetable.lines.map((line) => line.valid_from).sort().at(-1)!;
const trainTo = timetable.lines.map((line) => line.valid_to).sort()[0]!;

/** The lookups refuse a name with a ToolError. Here it only means that this way of travelling is out. */
export function attempt<T>(work: () => T): T | undefined {
  try {
    return work();
  } catch (error) {
    if (error instanceof ToolError) return undefined;
    throw error;
  }
}

type Leaving = z.infer<typeof departure> & { at: number };
const morning = 5 * 60;
/** The departures left on the day asked, or those of the next day with service. Without a time, a later day starts at 05:00: "tomorrow" is not midnight. */
function nextDay(on: (date: string) => Leaving[], date: string, earliest: number | undefined, last: string) {
  for (let i = 0; i <= 7 && addDays(date, i) <= last; i++) {
    const all = on(addDays(date, i)).filter(({ at }) => i > 0 || at >= (earliest ?? 0));
    const day = i > 0 || earliest !== undefined ? all : all.filter(({ at }) => at >= morning);
    if (all.length) return { date: addDays(date, i), list: day.length ? day : all, night: day.length ? all.length - day.length : 0 };
  }
  return undefined;
}

export function registerTrip(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_trip',
    {
      title: 'Trip planner between Tunisian towns',
      description:
        'Compares the direct train, the SNTRI coach and the louage between two Tunisian towns on one day: next departures, length of the ride and about what each costs, in one call. ' +
        'For questions like "kifech nemchi men sfax l tounes ghodwa?", "شنوة أرخص، التران ولا اللواج لسوسة؟" or "Quel est le plus rapide pour aller à Gabès ?". ' +
        'When the user has already chosen, use tunisia_trains, tunisia_intercity_bus or tunisia_louage for the full list. For trips inside Tunis, use tunisia_metro_bus.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ from, to, date: requested, after }) => {
      const now = tunisNow(deps.now());
      const date = requested ?? now.date;
      if (date < now.date) throw new ToolError(`${date} is in the past. Today is ${now.date} in Tunisia.`);
      const [a, b] = [findPlace(from), findPlace(to)];
      if (from === to || (a && a === b)) throw new ToolError('Departure and arrival are the same town.');
      if ([from, to].some((name) => loose(name) === twoPlaces)) throw new ToolError('Two places are called Khanguet: a train station near Grombalia (Nabeul), and a coach stop near Nefza in the north-west. Ask which one, then use tunisia_trains for the first or tunisia_intercity_bus for the second.');
      const earliest = after ? Number(after.slice(0, 2)) * 60 + Number(after.slice(3)) : date === now.date ? now.minutes : undefined;

      const options: Option[] = [];
      const unavailable: z.infer<typeof output>['unavailable'] = [];
      const add = (mode: 'train' | 'coach', found: ReturnType<typeof nextDay>, price: (list: Leaving[]) => Option['price']) => {
        if (!found) return void unavailable.push({ mode, reason: 'no timetable' });
        const first = found.list[0]!;
        options.push({
          mode, from: first.from, to: first.to, date: found.date,
          departures: found.list.slice(0, 5).map(({ at: _, ...one }) => one),
          more_departures: Math.max(0, found.list.length - 5), night_departures: found.night, last_departure: found.list.at(-1)!.departs, change_at: null, price: price(found.list),
        });
        rides.push(...found.list.map((one) => ({ mode, date: found.date, one })));
      };
      const rides: { mode: Mode; date: string; one: Leaving }[] = [];

      const [start, end] = [attempt(() => findStations(from)), attempt(() => findStations(to))];
      if (!start || !end) unavailable.push({ mode: 'train', reason: 'no stop' });
      else if (!timetable.trips.some((trip) => rideOn(trip, start, end))) unavailable.push({ mode: 'train', reason: 'no direct line' });
      else {
        const on = (day: string) => ridesOn(start, end, day).map(({ trip, from: x, to: y, departs, arrives }): Leaving => ({
          at: departs, from: stationById(x).fr, to: stationById(y).fr, departs: clock(departs), arrives: clock(arrives), arrives_next_day: arrives >= 1440, duration_min: arrives - departs, line: `${trip.train} (${lineById(trip.line).name})`,
        }));
        const fare = a && b ? fareOf(a.name, b.name) : undefined;
        add('train', date < trainFrom ? undefined : nextDay(on, date, earliest, trainTo), () => (fare ? { dinars: fare[2], up_to: fare[3], basis: 'indicative' } : null));
      }

      const coach = attempt(() => between(from, to));
      if (!coach) unavailable.push({ mode: 'coach', reason: attempt(() => find(from)) && attempt(() => find(to)) ? 'no direct line' : 'no stop' });
      else {
        const prices = new Map<Leaving, number>();
        const on = (day: string) => coachesOn(...coach, day).map((ride): Leaving => {
          const one = { at: ride.at, from: ride.from, to: ride.to, departs: ride.departs, arrives: ride.arrives, arrives_next_day: ride.arrives_next_day, duration_min: ride.duration_min, line: ride.line };
          prices.set(one, ride.price_about);
          return one;
        });
        add('coach', nextDay(on, date, earliest, '9999'), (list) => {
          const all = list.map((one) => prices.get(one)!);
          return { dinars: Math.min(...all), up_to: Math.max(...all), basis: 'worked out' };
        });
      }

      const known = attempt(() => [stops(from), stops(to)]);
      const louage = known && attempt(() => search(from, to));
      const change = louage?.with_change[0];
      if (louage && (louage.fares.length || change)) {
        const all = change ? [change.estimated_now] : louage.fares.flatMap(({ prices }) => prices.map(({ estimated_now }) => estimated_now));
        options.push({
          mode: 'louage', from: louage.fares[0]?.from ?? a?.name ?? from, to: louage.fares[0]?.to ?? b?.name ?? to, date: null, departures: [], more_departures: 0, night_departures: 0, last_departure: null,
          change_at: change?.at ?? null, price: { dinars: Math.min(...all), up_to: Math.max(...all), basis: 'estimate' },
        });
      } else unavailable.push({ mode: 'louage', reason: known ? 'no direct line' : 'no stop' });

      if (!options.length) {
        throw new ToolError(`No direct train, SNTRI coach or louage was found from "${from}" to "${to}". Say so. Check the spelling, or try the nearest big town; do not guess a time or a fare. Inside Tunis and its suburbs, use tunisia_metro_bus.`);
      }

      const priced = options.filter(({ price }) => price);
      const cheapest = options.length > 1 && priced.length === options.length ? options.reduce((x, y) => (y.price!.dinars < x.price!.dinars ? y : x)).mode : null;
      const both = new Set(rides.map(({ mode }) => mode)).size > 1;
      const ends = ({ date: day, one }: (typeof rides)[number]) => Date.parse(day) / 60_000 + one.at + one.duration_min;
      const least = (score: (ride: (typeof rides)[number]) => number) => (both ? rides.reduce((x, y) => (score(y) < score(x) ? y : x)) : undefined);
      const quickest = least(({ one }) => one.duration_min);
      const has = (mode: Mode) => options.find((one) => one.mode === mode);
      const [train, bus, shared] = [has('train'), has('coach'), has('louage')];
      const days = new Set([date, ...options.flatMap((one) => one.date ?? [])]);

      const strikes = await strikesOn(deps, now.date, [...days].sort(), [], ['transport', 'fuel', 'general']);

      const structuredContent = {
        from: a?.name ?? options[0]!.from,
        to: b?.name ?? options[0]!.to,
        date,
        options,
        unavailable,
        cheapest,
        arrives_first: earliest === undefined ? null : (least(ends)?.mode ?? null),
        shortest: quickest ? { mode: quickest.mode, date: quickest.date, departs: quickest.one.departs, duration_min: quickest.one.duration_min } : null,
        strikes,
        source: { name: 'SNCFT (trains, through Thniya), SNTRI (coaches), Ministère du Transport (louage fares of 2020), five newspapers (strikes)', url: train?.price ? faresUrl : bus ? 'https://sntri.com.tn' : train ? 'https://github.com/mohamedelhafi/thniya' : 'https://www.transport.tn/', licence: 'Train times ODbL 1.0; no reuse terms found for the others' },
        freshness: 'published' as const,
        notes: [
          strikes?.list.length ? `Begin with the strikes: say what is touched, by the titles, and which were called off. ${lastMinute}` : strikes ? 'No transport strike was found for this day. Never say that there is none.' : 'The newspapers did not answer: say that strikes could not be checked.',
          ...(rides.length ? ['Times come from printed timetables, without delays or cancellations. Check at the station before an important trip.'] : []),
          ...options.filter((one) => one.date && one.date !== date).map((one) => `No ${one.mode} is left on ${date}. The ${one.mode} shown is on ${one.date}: say so.`),
          ...(train?.price ? ['Train fares are the typical ones on SNCFT’s site, which gives no date and says they vary with the train. dinars is second class, up_to is first class. They are listed one way round; we take the way back to cost the same.'] : []),
          ...(train && !train.price ? ['We found no published fare for this train ride. Say that the price is unknown; the train can still be the cheapest.'] : []),
          ...(bus ? ['The coach price is worked out from the distance.'] : []),
          ...(bus && bus.departures.flatMap((one) => [one.from, one.to]).some((stop) => stop.startsWith('Gare routière Tunis')) ? ['Tunis has two coach stations, Bab Saadoun and Bab Alioua. Say which one the coach uses.'] : []),
          ...(shared ? ['The louage price is our own estimate: the official fare of 2020 plus the rise of December 2022. The real one can be higher. A louage leaves when it is full, so there is no time to give. Late in the evening there may be none.'] : []),
          ...(shared?.change_at ? [`No official list has a direct louage. The price adds two fares, with a change at ${shared.change_at}. Present it as an idea.`] : []),
          ...[...days].flatMap((day) => {
            const holiday = holidayOn(day);
            return [
              ...(holiday ? [`${day} is a public holiday (${holiday.name})${holiday.estimated ? ', estimated date' : ''}: trains follow the Sunday timetable, and coaches may differ.`] : []),
              ...(ramadanOn(day) ? [`${day} falls in Ramadan (estimated dates). Times usually change then, and we have no Ramadan timetable, so these may be wrong.`] : []),
            ];
          }),
          'Only direct trains and SNTRI coaches are compared. Regional buses, trips with a change of train and driving are not.',
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
