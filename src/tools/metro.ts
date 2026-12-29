import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import data from '../data/city.json' with { type: 'json' };
import type { CityData, CityLine } from '../data/types.ts';
import { finder } from '../stops.ts';
import { ramadanOn } from '../timetable.ts';
import { loose } from '../text.ts';

const { stops, near, lines } = data as unknown as CityData;
/** What people call the centre: the stations where most lines start. */
const centre = ['Tunis', 'تونس', 'centre ville', 'wast lebled', 'west el bled', 'وسط البلاد', 'وسط العاصمة', 'downtown'];
export const find = finder(
  stops,
  {
    'Place de Barcelone': [...centre, 'Barcelone', 'gare de Tunis'], 'Place de la République': [...centre, 'République', 'Republique'], 'Tunis Marine': centre, 'Jardin Thameur': centre, 'La Marsa Plage': ['La Marsa', 'المرسى'], 'La Goulette (Vieille)': ['La Goulette'],
    'Aéroport Tunis-Carthage': ['aéroport', 'airport', 'المطار', 'مطار', 'el matar'], 'Campus Universitaire El Manar': ['campus', 'el manar'], ...Object.fromEntries(['Salammbô', 'Byrsa', 'Dermech', 'Hannibal', 'Présidence', 'Amilcar'].map((name) => [`Carthage ${name}`, ['Carthage', 'قرطاج']])),
  },
  'This tool knows the stops of the metro, the TGM and most TRANSTU buses in Greater Tunis only. Try a bigger stop or a neighbourhood nearby, or say that you cannot tell. Do not guess a line.',
  // The open data writes some districts in an unusual way.
  (name) => (/menzeh|nacer/i.test(name) ? [name.replace(/menzeh/i, 'Menzah').replace(/(?:en)?nacer/i, 'Ennasr')] : []),
);

const stopName = z.string().trim().min(2).max(80);
export const input = z.object({
  from: stopName.optional().describe('Stop, station or neighbourhood in Greater Tunis where the trip starts, in any spelling: Bardo, باردو, "La Marsa"'),
  to: stopName.optional().describe('Where it ends. Leave out to list the lines that call at the first stop.'),
  line: z.string().trim().min(1).max(20).optional().describe('A line by its number, instead of two stops: "TGM", "metro 4", "20B", "28ث". Gives its stops.'),
});
const departures = z.object({ first: z.string().nullable(), last: z.string().nullable() });
const lineShape = z.object({
  line: z.string().describe('Number as TRANSTU writes it in Latin letters'), line_ar: z.string().describe('Number as the poster writes it'),
  kind: z.enum(['metro', 'tgm', 'bus']),
  centre_end: z.string().nullable().describe('End of the line in the centre. null when the poster does not name it'), centre_end_ar: z.string().nullable(),
  outer_end: z.string(), outer_end_ar: z.string(),
  from_centre: departures.describe('First and last departure from centre_end, on the poster. null: not printed'),
  to_centre: departures.describe('First and last departure from outer_end, on the poster'),
  peak_minutes: z.number().nullable().describe('Minutes between two at PEAK times only. At other times the wait is longer and unknown'),
});
const leg = lineShape.extend({
  way: z.enum(['from_centre', 'to_centre']).describe('Which of the two departure pairs is for this trip'),
  board: z.string(), board_ar: z.string(), alight: z.string(), alight_ar: z.string(),
  stops_on_the_way: z.number().describe('Number of stops from boarding to leaving'),
});
const output = z.object({
  asked_at: z.string().describe('Date and time in Tunisia now, to compare with the last departure'),
  direct: z.array(leg).describe('Lines that go from one stop to the other without a change. Metro and TGM first, then the shortest ride'),
  with_change: z.array(z.object({ change_at: z.array(z.string()), change_at_ar: z.array(z.string()), legs: z.array(leg) })).describe('Only when nothing is direct: up to three ways, best first'),
  lines: z.array(lineShape.extend({ stops: z.array(z.string()).describe('In order, away from the centre. Empty when no list is published, or when many lines are listed'), stops_ar: z.array(z.string()) })).describe('For a question about one line or one stop'),
  more_lines: z.number().describe('Lines that are not listed here'),
  tickets: z.object({ metro_and_bus: z.array(z.number()), tgm_second_class: z.array(z.number()), tgm_first_class: z.array(z.number()) }).describe('Dinars for one trip, from the shortest distance to the longest, since June 2021. Metro and bus: one, two or three zones. TGM: short or whole line'),
  ...provenance,
});
type Answer = z.infer<typeof output>;
type Leg = z.infer<typeof leg>;

const show = ({ line, ar, mode, from, to, times: [firstOut, firstIn, lastOut, lastIn, peak] }: CityLine): z.infer<typeof lineShape> => ({
  line, line_ar: ar, kind: mode, centre_end: from?.[0] ?? null, centre_end_ar: from?.[1] ?? null, outer_end: to[0], outer_end_ar: to[1],
  from_centre: { first: firstOut, last: lastOut }, to_centre: { first: firstIn, last: lastIn }, peak_minutes: peak,
});
interface Hop { line: CityLine; way: 'from_centre' | 'to_centre'; list: number[]; a: number; b: number }
const ways = lines.flatMap((line) => [{ line, way: 'from_centre' as const, list: line.out }, { line, way: 'to_centre' as const, list: line.back }].filter(({ list }) => list.length));
const length = ({ a, b }: Hop) => b - a;
const rail = ({ line }: { line: CityLine }) => line.mode !== 'bus';
/** Lines the poster prints no time for may not run at all. */
const dead = (line: CityLine) => line.times.every((cell) => cell === null);
const leave = (hop: Hop): Leg => {
  const [board, alight] = [stops[hop.list[hop.a]!]!, stops[hop.list[hop.b]!]!];
  return { ...show(hop.line), way: hop.way, board: board[0], board_ar: board[1], alight: alight[0], alight_ar: alight[1], stops_on_the_way: length(hop) };
};

/** The shortest ride on one line in one direction. */
function hop(way: (typeof ways)[number], from: Set<number>, to: Set<number>): Hop | undefined {
  let best: Hop | undefined;
  let a = -1;
  way.list.forEach((stop, i) => {
    if (a >= 0 && to.has(stop) && (!best || i - a < length(best))) best = { ...way, a, b: i };
    if (from.has(stop)) a = i;
  });
  return best;
}
const direct = (from: number[], to: number[], through = ways): Hop[] => {
  const [start, end] = [new Set(from), new Set(to)];
  return through.flatMap((way) => hop(way, start, end) ?? []).sort((x, y) => Number(rail(y)) - Number(rail(x)) || length(x) - length(y));
};

/** Ways with one change, or two between metro lines and the TGM. */
function changing(from: number[], to: number[]): Hop[][] {
  const open = ways.filter(({ line }) => !dead(line));
  const end = new Set(to);
  const found: { hops: Hop[]; score: number }[] = [];
  const step = (hops: Hop[], here: number[], through: typeof ways, left: number) => {
    const start = new Set(here);
    for (const way of through) {
      if (hops.some(({ line }) => line === way.line)) continue;
      const last = hop(way, start, end);
      if (last && hops.length) { const all = [...hops, last]; found.push({ hops: all, score: all.reduce((sum, item) => sum + length(item) + (rail(item) ? 0 : 4), 0) + all.length * 6 }); }
      if (!left) continue;
      // Ride on from the last place where one can board, and look at every stop after it.
      const a = way.list.findLastIndex((stop) => start.has(stop));
      if (a >= 0) for (let b = a + 1; b < way.list.length; b++) if (!start.has(way.list[b]!)) step([...hops, { ...way, a, b }], [way.list[b]!, ...near[way.list[b]!]!], through, left - 1);
    }
  };
  step([], from, open.filter(rail), 2);
  if (!found.length) step([], from, open, 1);
  // Metro lines share many stops. One way for each set of lines, and for each place to change, is enough.
  const best: (typeof found)[number][] = [];
  const known = new Set<string>();
  for (const item of found.sort((x, y) => x.score - y.score)) {
    const ids = [item.hops.map(({ line, way }) => line.mode + line.line + way).join(), item.hops.slice(1).map(({ list, a }) => list[a]).join()];
    if (ids.some((id) => known.has(id))) continue;
    best.push(item);
    ids.forEach((id) => known.add(id));
  }
  return best.slice(0, 3).map(({ hops }) => hops);
}

const digits = (text: string) => loose(text).replace(/^(?:ligne|line|bus|khat|metro|lmetro|tram|train|كار|حافله|خط|مترو|m|l)+(?=[\d/])/u, '');
export function findLine(text: string): CityLine[] {
  const wanted = digits(text);
  const metro = /metro|métro|مترو|tram|^m\d/i.test(text);
  const bus = /bus|كار|حافلة/i.test(text);
  const clean = (name: string) => name.toLowerCase().replaceAll(' ', '');
  const exact = clean(text).replace(/^.*?(?=\d)/, '');
  const found = lines.filter((line) => (metro ? line.mode === 'metro' : bus ? line.mode === 'bus' : true) && ([clean(line.line), line.ar.replaceAll(' ', '')].includes(exact) || loose(line.line) === wanted));
  if (found.length) return found;
  const base = /\d+/.exec(text)?.[0];
  const close = base ? lines.filter((line) => line.line.replace(/\D.*$/, '') === base).map(({ line }) => line) : [];
  throw new ToolError(`TRANSTU's winter posters have no line "${text}". ${close.length ? `Close numbers: ${close.join(', ')}. ` : ''}Other companies run some buses in Greater Tunis; this tool does not have them. Do not guess.`);
}

const limit = 30;
type Search = Pick<Answer, 'direct' | 'with_change' | 'lines' | 'more_lines'>;
export function search({ from, to, line }: z.infer<typeof input>): Search {
  const none: Search = { direct: [], with_change: [], lines: [], more_lines: 0 };
  const names = (list: number[], lang: 0 | 1) => list.map((stop) => stops[stop]![lang]);
  if (line) return { ...none, lines: findLine(line).map((item) => ({ ...show(item), stops: names(item.out, 0), stops_ar: names(item.out, 1) })) };
  if (!from && !to) throw new ToolError('Give two stops, one stop, or a line.');
  if (!from || !to) {
    const name = (from ?? to)!;
    const { exact, wide } = find(name);
    const calls = (list: number[]) => lines.filter(({ out, back }) => [...out, ...back].some((stop) => list.includes(stop)));
    // A line whose stops nobody lists still names its two ends.
    const ends = lines.filter(({ out, from: a, to: b }) => !out.length && [a, b].some((end) => end?.some((text) => loose(text) === loose(name))));
    const list = [...new Set([...calls(exact.length ? exact : wide), ...ends])].sort((x, y) => Number(rail({ line: y })) - Number(rail({ line: x })) || (x.times[4] ?? 999) - (y.times[4] ?? 999));
    return { ...none, lines: list.slice(0, limit).map((item) => ({ ...show(item), stops: [], stops_ar: [] })), more_lines: Math.max(0, list.length - limit) };
  }
  const [start, end] = [find(from), find(to)];
  const same = (a: number[], b: number[]) => a.some((stop) => b.includes(stop));
  if (same(start.exact, end.exact)) throw new ToolError(`"${from}" and "${to}" are the same place here. Ask for the exact stop.`);
  const best = [start.exact.length ? start.exact : start.wide, end.exact.length ? end.exact : end.wide] as const;
  let hops = direct(...best);
  if (!hops.length) hops = direct(start.wide.filter((stop) => !best[1].includes(stop)), end.wide.filter((stop) => !best[0].includes(stop)));
  if (hops.length) return { ...none, direct: hops.slice(0, 8).map(leave), more_lines: Math.max(0, hops.length - 8) };
  const trips = changing(...best);
  return { ...none, with_change: trips.map((legs) => ({ change_at: legs.slice(1).map(({ list, a }) => stops[list[a]!]![0]), change_at_ar: legs.slice(1).map(({ list, a }) => stops[list[a]!]![1]), legs: legs.map(leave) })) };
}

/** For the website: every line, and the names to suggest. */
export const allLines = lines.map((line) => ({ ...show(line), stops: line.out.map((stop) => stops[stop]!) }));
export const stopNames = [...new Set(lines.filter((line) => line.mode !== 'bus').flatMap(({ out }) => out))].map((stop) => stops[stop]!);
export const count = { lines: lines.length, listed: lines.filter(({ out }) => out.length).length, stops: stops.length };

export function registerMetro(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_metro_bus',
    {
      title: 'Metro, TGM and city buses in Tunis',
      description:
        `Light metro, TGM and TRANSTU buses of Greater Tunis: which line to take between two stops and where to change, first and last departure each way, and how often it runs at peak times. ${lines.length} lines, winter 2026-2027. It has no exact time for each departure: nobody publishes those. ` +
        'For questions like "e5er metro lel Ariana?", "وقتاش آخر TGM للمرسى؟", "kifech nemchi mel Bardo lel Marsa?" or "Quel bus va à Gammarth ?". Also city bus numbers such as 20B. ' +
        'Not for suburban trains to Hammam Lif or Borj Cedria (tunisia_trains) or coaches between towns (tunisia_intercity_bus).',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (asked) => {
      const now = tunisNow(deps.now());
      const found = search(asked);
      const notes = [
        'First and last times are when the vehicle leaves the end of the line, not when it reaches the stop you wait at. The frequency is for peak times only. No timetable gives the time of each departure: never invent one.',
        'The posters do not say which days they are for. On Sundays and public holidays expect fewer departures, and some buses do not run at all. Delays and cuts are common and are not included.',
      ];
      const used = [...found.direct, ...found.with_change.flatMap(({ legs }) => legs), ...found.lines];
      if (used.some(({ kind }) => kind === 'bus')) notes.push('The lists of bus stops come from TRANSTU’s open data, mostly recorded before September 2023. A route may have changed: tell the user to check with the driver.');
      if (used.some(({ from_centre: a, to_centre: b, peak_minutes: peak }) => !a.first && !a.last && !b.first && !b.last && !peak)) notes.push('Some of these lines have no time at all on the poster. They may not run now.');
      if (asked.from && asked.to && !found.direct.length) notes.push(found.with_change.length ? 'No direct line found. The ways with a change are worked out here from the lists of stops, not published by TRANSTU.' : `No way found with our lists of stops. ${count.lines - count.listed} lines have no list, so one of them may still go there. Say that you cannot tell.`);
      if (ramadanOn(now.date)) notes.push('It is Ramadan (estimated dates). TRANSTU then uses other times: in 2026 the metro stopped around iftar and ended earlier. These winter times do not apply. Use tunisia_ramadan with the topic "transport".');
      else if (now.date > '2027-05-31') notes.push('These are the winter times. TRANSTU normally replaces them for the summer, so they may be out of date.');
      const structuredContent = {
        asked_at: `${now.date} ${String(Math.floor(now.minutes / 60)).padStart(2, '0')}:${String(now.minutes % 60).padStart(2, '0')}`,
        ...found,
        tickets: { metro_and_bus: [0.5, 1, 1.5], tgm_second_class: [0.5, 0.8], tgm_first_class: [0.9, 1.25] },
        source: { name: 'TRANSTU winter posters 2026-2027, copied by hand; stops from TRANSTU open data, through Thniya', url: 'https://www.transtu.tn/fr/0143-marche-horaire-hiver-2026-2027.html', licence: 'Posters: no licence stated. Stops: ODbL 1.0' },
        freshness: 'published' as const, notes,
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
