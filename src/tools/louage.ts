import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance, ToolError } from '../core.ts';
import data from '../data/louage.json' with { type: 'json' };
import type { Louage } from '../data/types.ts';
import { findPlace } from '../places.ts';
import { distance, key } from '../text.ts';
import { governorates } from './places.ts';

const { names, governorates: lists, routes } = data as unknown as Louage;
/** The ministry's own file for each list. */
const files: Record<string, string> = { 'Le Kef': 'Kef', Béja: 'Beja', Gabès: 'Gabes', Médenine: 'Medenine', Kébili: 'Kebeli', 'Sidi Bouzid': 'SidiBouzid', 'Ben Arous': 'BenArous', Manouba: 'Mannouba' };
const listUrl = (governorate: string) => `https://www.transport.tn/uploads/tarif/2020/${files[governorate] ?? governorate}-2020.pdf`;

export const input = z.object({
  from: z.string().trim().min(2).max(80).describe('Town where the trip starts, in any spelling. The town only, such as "Tunis" or "sfa9es".'),
  to: z.string().trim().min(2).max(80).optional().describe('Town where it ends. Leave out to list where louages go from the first town.'),
});
const price = z.object({
  official_2020: z.number().describe('Dinars a seat, in the ministry’s list of February 2020'),
  estimated_now: z.number().describe('Dinars a seat, our own estimate since the rise of December 2022. Always call it an estimate'),
  lists: z.array(z.string()).describe('Governorates whose list gives this fare'),
});
const fare = z.object({
  from: z.string(), from_ar: z.string(), to: z.string(), to_ar: z.string(),
  via: z.array(z.string()).describe('Towns or roads the line passes, when the list says so. One trip can have several lines at different fares'),
  via_ar: z.array(z.string()),
  prices: z.array(price).describe('Normally one. Two when the official lists contradict each other'),
});
const output = z.object({
  fares: z.array(fare).describe('Direct lines. Empty when no list has one'),
  more_fares: z.number().describe('Lines from this town that are not listed here. Give `to` to get one of them'),
  with_change: z.array(z.object({ at: z.string(), at_ar: z.string(), official_2020: z.number(), estimated_now: z.number() })).describe('Only when there is no direct line: towns where one can change, with the two fares added up. Cheapest first'),
  ...provenance,
});
type Answer = z.infer<typeof output>;
type Route = Louage['routes'][number];

/** The rise of 15 December 2022 was close to 15% at every distance, and the lowest fare went from 750 to 850 millimes. */
export const estimate = (millimes: number) => (millimes <= 750 ? 850 : Math.round((millimes * 1.15) / 50) * 50);
const dinars = (millimes: number) => millimes / 1000;

/** "Souassi" is "Essouassi", and "Houmet Souk" is written with or without the space. */
const loose = (text: string) => key(text).replaceAll(' ', '').replace(/ou/g, 'u').replace(/^e(?=[nsztrdl]|ch)/, '');
const ends = [...new Set(routes.flatMap(([a, b]) => [a, b]))];
const byName = new Map<string, number>();
for (const id of ends) for (const name of names[id]!) byName.set(loose(name), id);
// The map often writes a town another way in French. The Arabic name ties the two together.
for (const item of governorates.flatMap((governorate) => governorate.cities)) {
  const id = byName.get(loose(item.ar));
  if (id !== undefined && !byName.has(loose(item.fr))) byName.set(loose(item.fr), id);
}
const id = (name: string) => names.findIndex(([fr]) => fr === name);
for (const [name, others] of Object.entries({ 'Ras Jedir': ['ras ajdir', 'ras jdir'], 'Ben Gardane': ['ben guerdane', 'ben guerdene'], 'Houmt Souk': ['houmet essouk'], Jammel: ['jemmal', 'jemmel'], 'Ksar Hellal': ['ksar hlel'], Msaken: ['msakin'], Mareth: ['maret'] })) for (const other of others) byName.set(loose(other), id(name));
/** To most people Djerba is one place. The lists have a line for the island, and one for each town on it. */
const island = ['Djerba', 'Houmt Souk', 'Midoun', 'Ajim'].map(id);

/** The places on the lists that a name stands for. */
export function stops(text: string): number[] {
  const found = byName.get(loose(text)) ?? byName.get(loose(findPlace(text)?.name ?? text));
  if (found === island[0]) return island;
  if (found !== undefined) return [found];
  const near = ends.flatMap((end) => names[end]!.map((name) => ({ end, score: distance(loose(name), loose(text)) }))).filter(({ score }) => score <= Math.max(1, loose(text).length / 3)).sort((a, b) => a.score - b.score);
  const close = [...new Set(near.map(({ end }) => names[end]![0]))].slice(0, 5);
  throw new ToolError(`"${text}" is not on the official louage lists. ${close.length ? `Close names: ${close.join(', ')}. ` : ''}It may be served without being listed, or people may leave from the nearest big town: try that town. Do not guess a fare.`);
}

const lowest = ([, , , prices]: Route) => Math.min(...prices.map(([millimes]) => millimes));
const show = (route: Route, start: number[]): z.infer<typeof fare> => {
  const [a, b, via, prices] = route;
  const [from, to] = start.includes(a) ? [names[a]!, names[b]!] : [names[b]!, names[a]!];
  return {
    from: from[0], from_ar: from[1], to: to[0], to_ar: to[1], via: via.map((stop) => names[stop]![0]), via_ar: via.map((stop) => names[stop]![1]),
    prices: prices.map(([millimes, given]) => ({ official_2020: dinars(millimes), estimated_now: dinars(estimate(millimes)), lists: given.map((list) => lists[list]!) })),
  };
};
const seats = new Set(governorates.map((governorate) => byName.get(loose(governorate.fr))));
const limit = 40;

export function search(from: string, to?: string): Pick<Answer, 'fares' | 'more_fares' | 'with_change'> {
  const start = stops(from);
  const leaving = routes.filter(([a, b]) => start.includes(a) || start.includes(b));
  if (!to) {
    // The big towns first, then the shortest trips.
    const other = ([a, b]: Route) => (start.includes(a) ? b : a);
    const sorted = [...leaving].sort((x, y) => Number(seats.has(other(y))) - Number(seats.has(other(x))) || lowest(x) - lowest(y));
    return { fares: sorted.slice(0, limit).map((route) => show(route, start)), more_fares: Math.max(0, sorted.length - limit), with_change: [] };
  }
  const end = stops(to);
  if (start.some((stop) => end.includes(stop)) && !(start === end && start.length > 1)) {
    const inside = leaving.filter(([a, b]) => (start.includes(a) && end.includes(b)) || (start.includes(b) && end.includes(a)));
    if (!inside.length) throw new ToolError(`"${from}" and "${to}" are the same place on the lists.`);
  }
  const direct = leaving.filter(([a, b]) => (start.includes(a) && end.includes(b)) || (start.includes(b) && end.includes(a))).sort((x, y) => lowest(x) - lowest(y));
  if (direct.length) return { fares: direct.map((route) => show(route, start)), more_fares: 0, with_change: [] };

  /** The cheapest way from here to every town with a direct line. */
  const reach = (here: number[]) => {
    const best = new Map<number, number>();
    for (const route of routes) for (const [a, b] of [[route[0], route[1]], [route[1], route[0]]] as const) if (here.includes(a)) best.set(b, Math.min(best.get(b) ?? Infinity, lowest(route)));
    return best;
  };
  const onward = reach(end);
  const with_change = [...reach(start)].filter(([stop]) => onward.has(stop)).map(([stop, first]) => {
    const second = onward.get(stop)!;
    return { at: names[stop]![0], at_ar: names[stop]![1], official_2020: dinars(first + second), estimated_now: dinars(estimate(first) + estimate(second)) };
  }).sort((a, b) => a.official_2020 - b.official_2020).slice(0, 3);
  return { fares: [], more_fares: 0, with_change };
}

/** Each list, with its lines, for the website. A line of the governorate's own seat comes first. */
export const byList = lists.flatMap((governorate, list) => {
  const seat = byName.get(loose(governorate));
  const own = routes.filter(([, , , prices]) => prices.some(([, given]) => given.includes(list)));
  if (!own.length) return [];
  const rows = own.map((route) => {
    const start = route[1] === seat ? route[1] : route[0];
    const { from, from_ar, to, to_ar, via, via_ar } = show(route, [start]);
    const millimes = route[3].find(([, given]) => given.includes(list))![0];
    return { seat: start === seat, from, from_ar, to, to_ar, via, via_ar, official_2020: dinars(millimes), estimated_now: dinars(estimate(millimes)) };
  });
  return [{ governorates: governorate === 'Tunis' ? ['Tunis', 'Ariana', 'Ben Arous', 'Manouba'] : [governorate], url: listUrl(governorate), rows: rows.sort((a, b) => Number(b.seat) - Number(a.seat) || a.from.localeCompare(b.from, 'fr') || a.to.localeCompare(b.to, 'fr')) }];
});
export const towns = ends.map((end) => names[end]!).sort(([a], [b]) => a.localeCompare(b, 'fr'));
export const count = { routes: routes.length, towns: ends.length };

export function registerLouage(server: McpServer) {
  server.registerTool(
    'tunisia_louage',
    {
      title: 'Louage fares in Tunisia',
      description:
        `Fares of louages, the shared taxis that link Tunisian towns: ${routes.length} direct lines between ${ends.length} places, from the Transport Ministry’s lists of 2020, with an estimate for today. Says where louages go from a town, and where to change when there is no direct line. No timetable: they leave when full. ` +
        'For questions like "9addech el louage men sousse l sfax?", "فما لواج من قابس لقبلي؟" or "Où peut-on aller en louage depuis Béja ?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ from, to }) => {
      const found = search(from, to);
      const first = found.fares[0]?.prices[0]?.lists[0];
      const structuredContent: Answer = {
        ...found,
        source: { name: 'Ministère du Transport, louage fares of 15 February 2020', url: first ? listUrl(first) : 'https://www.transport.tn/', licence: 'No reuse terms found; the ministry publishes the fares' },
        freshness: 'published',
        notes: [
          'Two prices, and only one is official. official_2020 is the ministry’s last full list that we found. Fares rose on 15 December 2022 without a new list, so estimated_now is our own estimate: the 2020 fare plus 15%. It came within 50 millimes of six fares published for Sfax that month. Say "about", and that the fare posted at the station is the right one.',
          'Another rise was under discussion in 2026. We could not confirm that it was applied, so the real fare may be higher.',
          'For one seat, one way; the fare back is the same. Motorway tolls are not included. Since December 2022, a bag over 10 kg costs 1 dinar more, and an air-conditioned car can cost 12 to 15% more.',
          'Louages leave when they are full. There is no timetable, and we do not know the stations, so do not invent a departure time or a station.',
          ...(found.fares.some(({ prices }) => prices.length > 1) ? ['The official lists give two fares for the same line. Give both.'] : []),
          ...(to && new Set(found.fares.map(({ via }) => via.join())).size > 1 ? ['There are several lines, by different roads and at different fares. Tell the user which is which.'] : []),
          ...(to && !found.fares.length ? [found.with_change.length ? 'No list has a direct line. with_change adds up two official fares. Nobody confirmed that the two louages connect, so present it as an idea.' : 'No list has a direct line, or a trip with a single change. Say so; do not guess a fare.'] : []),
          ...(!to && first ? ['Zaghouan has no list of its own, so only its lines to other governorates are known.'].filter(() => found.fares.some((item) => item.from === 'Zaghouan')) : []),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
