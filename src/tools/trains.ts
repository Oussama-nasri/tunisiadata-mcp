import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { addDays, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { findStations, holidayOn, lineById, ramadanOn, rideOn, ridesOn, stationById, timetable, type Ride } from '../timetable.ts';

const stationName = z.string().trim().min(2).max(80);
export const input = z.object({
  from: stationName.describe('Departure town or station in Latin, Arabic or Arabizi letters: Tunis, تونس, sfa9es'),
  to: stationName.describe('Arrival town or station'),
  date: isoDate.optional().describe('Day of travel. Leave out for today in Tunisia.'),
  after: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM')
    .optional()
    .describe('Earliest departure, Tunisian time. Leave out for now (today) or the whole day (another date).'),
  limit: z.number().int().min(1).max(20).default(5),
});

const train = z.object({
  train: z.string().describe('Train number'),
  line: z.string(),
  from: z.string(),
  departs: z.string(),
  to: z.string(),
  arrives: z.string(),
  arrives_next_day: z.boolean(),
  duration_min: z.number(),
  runs: z.string().describe('When this train runs, in the words of the source'),
});
const output = z.object({
  date: z.string(),
  trains: z.array(train),
  more_trains: z.number().describe('Later trains that day, beyond the limit'),
  next_service: z
    .object({ date: z.string(), first_train: train })
    .nullable()
    .describe('When no train is left that day: the first one on the next day with service'),
  ...provenance,
});

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

const show = ({ trip, from, to, departs, arrives }: Ride) => ({
  train: trip.train,
  line: lineById(trip.line).name,
  from: stationById(from).fr,
  departs: clock(departs),
  to: stationById(to).fr,
  arrives: clock(arrives),
  arrives_next_day: arrives >= 1440,
  duration_min: arrives - departs,
  runs: trip.runs,
});

const validFrom = timetable.lines.map((line) => line.valid_from).sort().at(-1)!;
const validTo = timetable.lines.map((line) => line.valid_to).sort()[0]!;

export function registerTrains(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_trains',
    {
      title: 'Train times in Tunisia',
      description:
        'Next direct SNCFT trains between two stations: main lines, Tunis suburbs and the Sahel metro. Printed timetable, without delays. ' +
        'For questions like "wa9tech el train el jey men Tounes l Sousse?", "وقتاش التران لصفاقس؟" or "last train to Hammam Lif". ' +
        'Not covered: fares and trips with a change. The Tunis light metro and TGM are in tunisia_metro_bus, coaches in tunisia_intercity_bus, louages in tunisia_louage.',
      inputSchema: input,
      outputSchema: output,
      // The timetable ships with the server, so the tool reaches nothing outside.
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ from, to, date: requested, after, limit }) => {
      const now = tunisNow(deps.now());
      const date = requested ?? now.date;
      if (date < validFrom || date > validTo)
        throw new ToolError(`The timetable covers ${validFrom} to ${validTo} only. For ${date}, send the user to https://www.sncft.com.tn.`);

      const [start, end] = [findStations(from), findStations(to)];
      if (start.some((id) => end.includes(id))) throw new ToolError('Departure and arrival are the same station.');
      if (!timetable.trips.some((trip) => rideOn(trip, start, end)))
        throw new ToolError(`No direct train links ${stationById(start[0]!).fr} and ${stationById(end[0]!).fr}. A trip with a change may exist; this tool does not plan those.`);

      const earliest = after ? Number(after.slice(0, 2)) * 60 + Number(after.slice(3)) : date === now.date ? now.minutes : 0;
      const rides = ridesOn(start, end, date).filter((ride) => ride.departs >= earliest);

      let next: z.infer<typeof output>['next_service'] = null;
      for (let i = 1; !rides.length && !next && i <= 7; i++) {
        const day = addDays(date, i);
        const first = ridesOn(start, end, day)[0];
        if (first) next = { date: day, first_train: show(first) };
      }

      const notes = ['Times come from the printed winter 2026-2027 timetable. Delays and cancellations are not included; check with the station for an important trip.'];
      for (const day of new Set([date, ...(next ? [next.date] : [])])) {
        const holiday = holidayOn(day);
        if (holiday)
          notes.push(`${day} is a public holiday (${holiday.name}), so the Sunday timetable applies.${holiday.estimated ? ' The date of this holiday is an estimate.' : ''}`);
        if (ramadanOn(day)) notes.push(`${day} falls in Ramadan (estimated dates). SNCFT usually changes its times then; this server has no Ramadan timetable, so these times may be wrong.`);
      }

      const structuredContent = {
        date,
        trains: rides.slice(0, limit).map(show),
        more_trains: Math.max(0, rides.length - limit),
        next_service: next,
        source: { name: 'SNCFT timetables, transcribed by Thniya', url: 'https://github.com/mohamedelhafi/thniya', licence: 'ODbL 1.0' },
        freshness: 'published' as const,
        notes,
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
