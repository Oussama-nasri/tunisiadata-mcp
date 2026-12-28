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
    'A governorate, a city (délégation), a neighbourhood or village, or a 4-digit postal code. The name only, without "code postal" or "gouvernorat". Neighbourhoods are known in Latin letters only. Use "Tunisia" to compare the 24 governorates.',
  ),
  governorate: z.string().trim().min(2).max(80).optional().describe('Search in this governorate only. Useful for names found all over the country, such as "Cité Ennasr".'),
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
    main_code: z.string().nullable(), ...facts, codes: z.array(area).describe('Postal codes. Empty when our list has none for this city'),
  })).describe('Cities (délégations). Empty for the whole country.'),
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
/** Whether the words of `part` appear in `whole`, as whole words. */
const holds = (whole: string, part: string) => ` ${bare(whole)} `.includes(` ${part} `);

/** Areas of one city; `keep` says which places to show, and how many. */
function areas(city: City, limit: number, keep?: (place: string) => boolean): z.infer<typeof area>[] {
  return Object.entries(city.codes).flatMap(([code, all]) => {
    const places = keep ? all.filter(keep) : all;
    return keep && !places.length ? [] : [{ code, places: places.slice(0, limit), more_places: all.length - Math.min(places.length, limit) }];
  });
}

type Found = Omit<Answer, keyof typeof provenance>;
export function search(text: string, within?: string): Found {
  if (!within && ['tunisia', 'tunisie', 'تونس كامله', 'الجمهوريه التونسيه'].some((name) => key(name) === key(text)))
    return { matched: 'country', main_code: null, governorates: governorates.map(about), cities: [], more_codes: 0 };
  const found = lookup(text, within);
  const in_ = governorates.filter((item) => found.cities.some(({ governorate }) => governorate === item.fr));
  return { ...found, governorates: in_.length > 3 ? [] : in_.map(about) };
}

function lookup(text: string, within?: string): Omit<Found, 'governorates'> {
  let scope = governorates;
  if (within) {
    scope = governorates.filter((item) => same(item, wanted(within)));
    if (!scope.length) throw new ToolError(`"${within}" is not a governorate. The 24 are: ${governorates.map((item) => item.fr).join(', ')}.`);
  }
  const all = scope.flatMap((governorate) => governorate.cities.map((city) => ({ governorate, city })));
  const row = ({ governorate, city }: (typeof all)[number], codes: z.infer<typeof area>[]) => ({
    city: city.fr, city_ar: city.ar, governorate: governorate.fr, governorate_ar: governorate.ar, main_code: city.main, ...factsOf(city), codes,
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
  if (towns.length) return { matched: 'city', main_code: towns.length === 1 ? towns[0]!.city.main : null, cities: towns.map((item) => row(item, areas(item.city, 12))), more_codes: 0 };

  const places = (test: (place: string) => boolean) => all.map((item) => row(item, areas(item.city, 12, test))).filter(({ codes }) => codes.length);
  // "Ennasr" also means "Ennasr 1" and "Ennasr 2".
  let cities = places((place) => equal(bare(place), name) || equal(bare(place).replace(/ \d+$/, ''), name));
  if (!cities.length) cities = places((place) => holds(place, name));
  if (!cities.length) {
    const names = scope.flatMap((governorate) => [governorate.fr, ...governorate.cities.flatMap((city) => [city.fr, ...Object.values(city.codes).flat()])]);
    const near = [...new Set(names)].map((other) => ({ other, score: distance(key(other), name) })).filter(({ score }) => score <= Math.max(1, name.length / 3)).sort((a, b) => a.score - b.score).slice(0, 5);
    throw new ToolError(
      `No postal code found for "${text}"${within ? ` in ${scope[0]!.fr}` : ''}. ${near.length ? `Close names: ${near.map(({ other }) => other).join(', ')}. ` : ''}${/\p{Script=Arabic}/u.test(text) ? 'Neighbourhoods are known in Latin letters only, so try that spelling. ' : ''}You can also look up its city. Do not guess a code.`,
    );
  }
  const limit = 25;
  let left = limit;
  const shown = cities.map((city) => {
    const codes = city.codes.slice(0, left);
    left -= codes.length;
    return { ...city, codes };
  });
  const total = cities.reduce((sum, city) => sum + city.codes.length, 0);
  return { matched: 'place', main_code: null, cities: shown.filter(({ codes }) => codes.length), more_codes: Math.max(0, total - limit) };
}

export function registerPlaces(server: McpServer) {
  server.registerTool(
    'tunisia_places',
    {
      title: 'Places and postal codes in Tunisia',
      description:
        'Governorates and cities of Tunisia, with the postal codes of 4,800 neighbourhoods and villages: population, area, density, region, position, phone area code, neighbouring governorates; or which places a postal code belongs to. ' +
        'For questions like "chnowa el code postal mta3 hammamet?", "9addech men wa7ed yoskon fi sfax?", "شنوة الولايات اللي بجنب قفصة؟" or "le 2037, c’est où ?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ search: text, governorate }) => {
      const found = search(text, governorate);
      const several = found.cities.reduce((sum, city) => sum + city.codes.length, 0) > 1;
      const structuredContent: Answer = {
        ...found,
        source: { name: 'INS census and OpenStreetMap, through map-tunisia; postal codes from TuniPost', url: 'https://github.com/Alaa-Taieb/map-tunisia', licence: 'ODbL, © OpenStreetMap contributors. Postal codes: MIT, https://github.com/walidsa3d/tunipost' },
        freshness: 'published',
        notes: [
          'Population: the statistics institute’s censuses of 2014 and 2024. Areas are measured on OpenStreetMap, so official ones can differ by a few percent, and more for Tunis with its lakes.',
          ...(found.matched === 'country' ? [] : ['Postal codes: an independent list from 2015, not the Tunisian Post’s own. It misses some post offices and recent neighbourhoods. For something important, check with the post office.']),
          ...(found.cities.some(({ codes }) => !codes.length) ? ['A city without codes is newer than our list. Say that its postal code is not known; do not guess it.'] : []),
          ...(found.matched === 'place' ? ['Many places share a name. Say which governorate this one is in; if that is not the one the person means, theirs is not in the list.'] : []),
          ...(several && found.matched !== 'code' ? ['More than one postal code fits. Give the one of the person’s neighbourhood, or ask which it is; the main code is that of the centre.'] : []),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
