import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance, ToolError } from '../core.ts';
import data from '../data/places.json' with { type: 'json' };
import type { City, Facts, Governorate } from '../data/types.ts';
import { findPlace } from '../places.ts';
import { distance, key } from '../text.ts';

export const governorates = data as unknown as Governorate[];

export const input = z.object({
  search: z.string().trim().min(2).max(80).describe(
    'A governorate, a city (délégation), a neighbourhood or village, or a 4-digit postal code. The name only, without "code postal" or "gouvernorat". The 2,083 imadas (smallest official areas) are known in Arabic too, other neighbourhoods in Latin letters only. Use "Tunisia" to compare the 24 governorates.',
  ),
  governorate: z.string().trim().min(2).max(80).optional().describe('Search in this governorate only. Useful for names found all over the country, such as "Cité Ennasr".'),
  to: z.string().trim().min(2).max(80).optional().describe('A second place, to get the distance between the two. Same kinds of names as `search`. If the name is found in several places, add the governorate after a comma: "Ennasr, Ariana".'),
});
const facts = {
  population_2024: z.number().describe('Census of November 2024'),
  population_2014: z.number().describe('Census of 2014, within today’s borders'),
  area_km2: z.number(),
  people_per_km2: z.number(),
  lat: z.number().describe('Of the town, or of the middle of the area when the town itself is not on the map'),
  lon: z.number(),
};
const area = z.object({
  code: z.string(),
  places: z.array(z.string()).describe('Neighbourhoods and villages with this code'),
  more_places: z.number().describe('How many others have it and are not listed here'),
});
const near = z.object({ city: z.string(), city_ar: z.string(), governorate: z.string(), governorate_ar: z.string(), km: z.number() });
const end = z.object({ name: z.string(), name_ar: z.string(), governorate: z.string(), governorate_ar: z.string(), position: z.enum(['town', 'middle of the area']) });
const output = z.object({
  matched: z.enum(['country', 'governorate', 'city', 'place', 'code']).describe('What the search was found as'),
  main_code: z.string().nullable().describe('For a governorate or a single city: the postal code of its centre. null when there is no single answer; then the neighbourhood is needed.'),
  governorates: z.array(z.object({
    governorate: z.string(), governorate_ar: z.string(), region: z.string(), main_code: z.string(),
    phone_prefix: z.string().describe('First two digits of its landline numbers'),
    neighbours: z.array(z.string()).describe('Governorates that touch it'),
    neighbours_ar: z.array(z.string()),
    ...facts,
  })).describe('The governorates of the places found. All 24 for the whole country. Empty when the places are in more than 3.'),
  cities: z.array(z.object({
    city: z.string(), city_ar: z.string(), governorate: z.string(), governorate_ar: z.string(),
    main_code: z.string().nullable(), ...facts,
    imadas: z.array(z.object({ imada: z.string(), imada_ar: z.string() })).describe('Its smallest official areas. For a place search, only those with that name'),
    codes: z.array(area).describe('Postal codes. Empty when our list has none for this city, or none for the imada found'),
  })).describe('Cities (délégations). Empty for the whole country.'),
  nearest: z.array(near).describe('The closest other cities, in a straight line. Only when one city was found'),
  distance: z.object({ from: end, to: end, km: z.number().describe('In a straight line. The road is longer'), direction: z.enum(['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']).describe('Which way `to` lies from `from`') }).nullable().describe('Only when `to` was given'),
  more_codes: z.number().describe('Codes that matched and are not listed here. Narrow the search with `governorate`.'),
  ...provenance,
});
type Answer = z.infer<typeof output>;

const density = ({ population_2024, area_km2 }: Facts) => Math.round(population_2024 / area_km2);
const factsOf = (item: Facts) => ({ population_2024: item.population_2024, population_2014: item.population_2014, area_km2: item.area_km2, people_per_km2: density(item), lat: item.lat, lon: item.lon });
/** The seven regions of the statistics institute. */
const regions: Record<string, string> = { 'grand-tunis': 'Greater Tunis', 'nord-est': 'North East', 'nord-ouest': 'North West', 'centre-est': 'Centre East', 'centre-ouest': 'Centre West', 'sud-est': 'South East', 'sud-ouest': 'South West' };
export const about = (item: Governorate) => ({ governorate: item.fr, governorate_ar: item.ar, region: regions[item.region]!, main_code: item.main, phone_prefix: item.phone, neighbours: item.neighbours, neighbours_ar: item.neighbours.map((name) => governorates.find((other) => other.fr === name)!.ar), ...factsOf(item) });

/** The name alone: "Hay Ennasr", "Cité Ennasr" and "Ennasr" are the same to the people who live there. */
const bare = (text: string) => key(key(text).replace(/^(?:cite|hay|حي|gouvernorat|governorate|wilaya|wileya|wilayet|ولايه) (?:de |of )?(?=\S)/, ''));
/** A town in any spelling people use, or the text itself. */
const wanted = (text: string) => bare(findPlace(text)?.name ?? text);
/** "Sidi Bousaid" is "Sidi Bou Said": people put the spaces where they like. */
const equal = (a: string, b: string) => a.replaceAll(' ', '') === b.replaceAll(' ', '');
const same = (item: { fr: string; ar: string }, name: string) => equal(bare(item.fr), name) || equal(bare(item.ar), name);
/** "Nasr 1" on the map is "Cité Ennasr 1" in the list of codes: one of them wrote the article. */
const stem = (text: string) => bare(text).replace(/^e(?=[nsztrdl]|ch)/, '');
/** Whether the words of `part` appear in `whole`, as whole words. */
const holds = (whole: string, part: string) => ` ${bare(whole)} `.includes(` ${part} `);

/** Areas of one city; `keep` says which places to show, and how many. */
function areas(city: City, limit: number, keep?: (place: string) => boolean): z.infer<typeof area>[] {
  return Object.entries(city.codes).flatMap(([code, all]) => {
    const places = keep ? all.filter(keep) : all;
    return keep && !places.length ? [] : [{ code, places: places.slice(0, limit), more_places: all.length - Math.min(places.length, limit) }];
  });
}

export interface Point { lat: number; lon: number }
/** Kilometres in a straight line, on a round Earth. */
export function kilometres(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
/** Short distances keep one decimal; for longer ones it would only look precise. */
const round = (km: number) => (km < 10 ? Math.round(km * 10) / 10 : Math.round(km));
const winds = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;
function direction(a: Point, b: Point) {
  const angle = (Math.atan2((b.lon - a.lon) * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180)), b.lat - a.lat) * 180) / Math.PI;
  return winds[(Math.round(angle / 45) + 8) % 8]!;
}
const cities = governorates.flatMap((governorate) => governorate.cities.map((city) => ({ governorate, city })));
const nearest = (from: City) =>
  cities.filter(({ city }) => city !== from).map(({ governorate, city }) => ({ city: city.fr, city_ar: city.ar, governorate: governorate.fr, governorate_ar: governorate.ar, exact: kilometres(from, city) }))
    .sort((a, b) => a.exact - b.exact).slice(0, 5).map(({ exact, ...item }) => ({ ...item, km: round(exact) }));

const greater = ['Tunis', 'Ariana', 'Ben Arous', 'Manouba'];
/** The governorate of a place, with Greater Tunis as one. `only`: the name must be that of a governorate. Undefined when it is unknown or in several. */
export function regionOf(text: string, only = false): string | undefined {
  if (/^(?:grand|greater) tunis$|^تونس الكبر/.test(key(text))) return 'Tunis';
  const whole = governorates.find((item) => same(item, wanted(text)));
  if (whole || only) return whole && (greater.includes(whole.fr) ? 'Tunis' : whole.fr);
  let found: Omit<Found, 'governorates' | 'nearest' | 'distance'>;
  try { found = lookup(text); } catch { return undefined; }
  const names = new Set(found.cities.map(({ governorate }) => (greater.includes(governorate) ? 'Tunis' : governorate)));
  return names.size === 1 ? [...names][0] : undefined;
}

/** The one point a name stands for. A name found in several cities is refused, not guessed. */
export function point(full: string, scope?: string): Point & { end: z.infer<typeof end> } {
  const [text = '', within = scope] = full.split(/[,،]/).map((part) => part.trim());
  // Djerba is three cities on the map, but one place to everybody.
  const known = within ? undefined : findPlace(text);
  const found = lookup(text, within);
  if (known && found.cities.length > 1 && found.matched === 'city') {
    const { governorate, governorate_ar } = found.cities[0]!;
    return { lat: known.lat, lon: known.lon, end: { name: known.name, name_ar: known.ar, governorate, governorate_ar, position: 'town' } };
  }
  if (found.matched === 'country' || found.matched === 'code') throw new ToolError('A distance needs the name of a town or neighbourhood, not a code.');
  if (found.matched === 'governorate') {
    const item = governorates.find(({ fr }) => fr === found.cities[0]!.governorate)!;
    return { lat: item.lat, lon: item.lon, end: { name: item.fr, name_ar: item.ar, governorate: item.fr, governorate_ar: item.ar, position: 'town' } };
  }
  const [first, ...others] = found.cities;
  if (!first) throw new ToolError(`"${text}" was not found.`);
  const place = first.imadas[0];
  if (others.length || (found.matched === 'place' && first.imadas.length > 1))
    throw new ToolError(`"${text}" is the name of several places: ${found.cities.slice(0, 8).map(({ city, governorate }) => `${city} (${governorate})`).join(', ')}. Ask which one is meant, then add its governorate after a comma: "${text}, ${first.governorate}".`);
  const { city } = cities.find((item) => item.city.fr === first.city && item.governorate.fr === first.governorate)!;
  const imada = found.matched === 'place' && place ? city.imadas.find(([fr]) => fr === place.imada) : undefined;
  const where = { governorate: first.governorate, governorate_ar: first.governorate_ar };
  if (imada) return { lat: imada[2], lon: imada[3], end: { name: imada[0], name_ar: imada[1], ...where, position: 'middle of the area' } };
  return { lat: city.lat, lon: city.lon, end: { name: city.fr, name_ar: city.ar, ...where, position: city.middle ? 'middle of the area' : 'town' } };
}

/** The delegation whose town is nearest to a point. */
export const nearestTown = (at: Point) => {
  const best = cities.reduce((x, y) => (kilometres(y.city, at) < kilometres(x.city, at) ? y : x));
  return { city: best.city.fr, governorate: best.governorate.fr };
};

/** From one place to another. */
export function between(from: string, to: string, within?: string): NonNullable<Answer['distance']> {
  const [a, b] = [point(from, within), point(to)];
  if (a.lat === b.lat && a.lon === b.lon) throw new ToolError(`"${from}" and "${to}" are the same place on our map, ${a.end.name}.`);
  return { from: a.end, to: b.end, km: round(kilometres(a, b)), direction: direction(a, b) };
}

type Found = Omit<Answer, keyof typeof provenance>;
export function search(text: string, within?: string, to?: string): Found {
  if (!within && ['tunisia', 'tunisie', 'تونس كامله', 'الجمهوريه التونسيه'].some((name) => key(name) === key(text)))
    return { matched: 'country', main_code: null, governorates: governorates.map(about), cities: [], nearest: [], distance: null, more_codes: 0 };
  const found = lookup(text, within);
  const in_ = governorates.filter((item) => found.cities.some(({ governorate }) => governorate === item.fr));
  return { ...found, governorates: in_.length > 3 ? [] : in_.map(about),
    nearest: found.matched === 'city' && found.cities.length === 1 ? nearest(cities.find(({ city, governorate }) => city.fr === found.cities[0]!.city && governorate.fr === found.cities[0]!.governorate)!.city) : [],
    distance: to ? between(text, to, within) : null,
  };
}

function lookup(text: string, within?: string): Omit<Found, 'governorates' | 'nearest' | 'distance'> {
  let scope = governorates;
  if (within) {
    scope = governorates.filter((item) => same(item, wanted(within)));
    if (!scope.length) throw new ToolError(`"${within}" is not a governorate. The 24 are: ${governorates.map((item) => item.fr).join(', ')}.`);
  }
  const all = scope.flatMap((governorate) => governorate.cities.map((city) => ({ governorate, city })));
  const row = ({ governorate, city }: (typeof all)[number], codes: z.infer<typeof area>[], imadas: City['imadas'] = []) => ({
    city: city.fr, city_ar: city.ar, governorate: governorate.fr, governorate_ar: governorate.ar, main_code: city.main, ...factsOf(city), imadas: imadas.map(([imada, imada_ar]) => ({ imada, imada_ar })), codes,
  });

  if (/^\d+$/.test(text)) {
    const cities = all.filter(({ city }) => city.codes[text]).map((item) => row(item, areas(item.city, 40).filter(({ code }) => code === text)));
    if (!cities.length) throw new ToolError(`${text} is not in our list of postal codes. Say so; do not guess where it is. The list is from 2015 and misses some post offices.`);
    return { matched: 'code', main_code: null, cities, more_codes: 0 };
  }

  const name = wanted(text);
  if (!name) throw new ToolError('Give a name or a 4-digit code.');
  const whole = scope.find((item) => same(item, name));
  if (whole && !within) return { matched: 'governorate', main_code: whole.main, cities: all.filter(({ governorate }) => governorate === whole).map((item) => row(item, areas(item.city, 2))), more_codes: 0 };

  const exact = all.filter(({ city }) => same(city, name));
  // "Hay Ennasr" is a neighbourhood, so it must not become the town of Nasrallah.
  const neighbourhood = /^(?:cite|hay|حي) /.test(key(text));
  const towns = exact.length || neighbourhood ? exact : all.filter(({ city }) => holds(city.fr, name) || holds(city.ar, name));
  if (towns.length) return { matched: 'city', main_code: towns.length === 1 ? towns[0]!.city.main : null, cities: towns.map((item) => row(item, areas(item.city, 12), towns.length > 3 ? [] : item.city.imadas)), more_codes: 0 };

  // An imada is found by its French or Arabic name. Its code is that of the place that bears the same name, if there is one.
  const places = (test: (place: string) => boolean) =>
    all.map((item) => {
      const imadas = item.city.imadas.filter(([fr, ar]) => test(fr) || test(ar));
      return row(item, areas(item.city, 12, (place) => test(place) || imadas.some(([fr]) => equal(stem(fr), stem(place)))), imadas);
    }).filter(({ codes, imadas }) => codes.length || imadas.length);
  // "Ennasr" also means "Ennasr 1" and "Ennasr 2".
  let cities = places((place) => equal(bare(place), name) || equal(bare(place).replace(/ \d+$/, ''), name));
  if (!cities.length) cities = places((place) => holds(place, name));
  if (!cities.length) {
    const names = scope.flatMap((governorate) => [governorate.fr, ...governorate.cities.flatMap((city) => [city.fr, city.ar, ...city.imadas.flatMap(([fr, ar]) => [fr, ar]), ...Object.values(city.codes).flat()])]);
    const near = [...new Set(names)].map((other) => ({ other, score: distance(key(other), name) })).filter(({ score }) => score <= Math.max(1, name.length / 3)).sort((a, b) => a.score - b.score).slice(0, 5);
    throw new ToolError(
      `Nothing found for "${text}"${within ? ` in ${scope[0]!.fr}` : ''}. ${near.length ? `Close names: ${near.map(({ other }) => other).join(', ')}. ` : ''}${/\p{Script=Arabic}/u.test(text) ? 'Many neighbourhoods are known in Latin letters only, so try that spelling. ' : ''}You can also look up its city. Do not guess a code.`,
    );
  }
  const limit = 25;
  let left = limit;
  const shown = cities.map((city) => {
    const codes = city.codes.slice(0, left);
    left -= Math.max(1, codes.length);
    return { ...city, codes };
  });
  const total = cities.reduce((sum, city) => sum + city.codes.length, 0);
  return { matched: 'place', main_code: null, cities: shown.filter(({ codes }, i) => codes.length || (i < limit && !cities[i]!.codes.length)), more_codes: Math.max(0, total - limit) };
}

export function registerPlaces(server: McpServer) {
  server.registerTool(
    'tunisia_places',
    {
      title: 'Places and postal codes in Tunisia',
      description:
        'Governorates and cities of Tunisia, with the postal codes of 4,800 neighbourhoods and villages: population, area, density, region, position, phone area code, neighbouring governorates, nearest cities, Arabic names; the straight-line distance between two places; or which places a postal code belongs to. ' +
        'For questions like "chnowa el code postal mta3 hammamet?", "9addech men wa7ed yoskon fi sfax?", "شنوة الولايات اللي بجنب قفصة؟", "9addech bin sousse w sfax?" or "le 2037, c’est où ?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ search: text, governorate, to }) => {
      const found = search(text, governorate, to);
      const several = found.cities.reduce((sum, city) => sum + city.codes.length, 0) > 1;
      const structuredContent: Answer = {
        ...found,
        source: { name: 'INS census and OpenStreetMap, through map-tunisia; postal codes from TuniPost', url: 'https://github.com/Alaa-Taieb/map-tunisia', licence: 'ODbL, © OpenStreetMap contributors. Postal codes: MIT, https://github.com/walidsa3d/tunipost' },
        freshness: 'published',
        notes: [
          'Population: the statistics institute’s censuses of 2014 and 2024. Areas are measured on OpenStreetMap, so official ones can differ by a few percent, and more for Tunis with its lakes.',
          ...(found.matched === 'country' ? [] : ['Postal codes: an independent list from 2015, not the Tunisian Post’s own. It misses some post offices and recent neighbourhoods. For something important, check with the post office.']),
          ...(found.distance || found.nearest.length ? ['Distances are in a straight line. The road is longer, often by a quarter or more, and Djerba needs a ferry or a causeway. Do not turn them into a driving time or a fare.'] : []),
          ...(found.matched !== 'place' && found.cities.some(({ codes }) => !codes.length) ? ['A city without codes is newer than our list. Say that its postal code is not known; do not guess it.'] : []),
          ...(found.matched === 'place' && found.cities.some(({ codes }) => !codes.length) ? ['An area without codes has none in our list. Say so; do not give the code of its city as its own.'] : []),
          ...(found.matched === 'place' ? ['Many places share a name. Say which governorate this one is in; if that is not the one the person means, theirs is not in the list.'] : []),
          ...(several && found.matched !== 'code' ? ['More than one postal code fits. Give the one of the person’s neighbourhood, or ask which it is; the main code is that of the centre.'] : []),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
