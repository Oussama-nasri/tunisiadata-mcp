import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance, ToolError } from '../core.ts';
import data from '../data/postal-codes.json' with { type: 'json' };
import type { City, Governorate } from '../data/types.ts';
import { findPlace } from '../places.ts';
import { distance, key } from '../text.ts';

export const governorates = data as unknown as Governorate[];

export const input = z.object({
  search: z.string().trim().min(2).max(80).describe(
    'A governorate, a city (délégation), a neighbourhood or village, or a 4-digit code to look up. The name only, without "code postal" or "gouvernorat". Neighbourhoods are known in Latin letters only.',
  ),
  governorate: z.string().trim().min(2).max(80).optional().describe('Search in this governorate only. Useful for names found all over the country, such as "Cité Ennasr".'),
});
const area = z.object({
  code: z.string(),
  places: z.array(z.string()).describe('Neighbourhoods and villages with this code'),
  more_places: z.number().describe('How many others have it and are not listed here'),
});
const output = z.object({
  matched: z.enum(['governorate', 'city', 'place', 'code']).describe('What the search was found as'),
  main_code: z.string().nullable().describe('For a governorate or a single city: the code of its centre. null when there is no single answer; then the neighbourhood is needed.'),
  cities: z.array(z.object({
    city: z.string(), city_ar: z.string(), governorate: z.string(), governorate_ar: z.string(),
    main_code: z.string().nullable(), codes: z.array(area),
  })),
  more_codes: z.number().describe('Codes that matched and are not listed here. Narrow the search with `governorate`.'),
  ...provenance,
});
type Answer = z.infer<typeof output>;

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

export function search(text: string, within?: string): Omit<Answer, keyof typeof provenance> {
  let scope = governorates;
  if (within) {
    scope = governorates.filter((item) => same(item, wanted(within)));
    if (!scope.length) throw new ToolError(`"${within}" is not a governorate. The 24 are: ${governorates.map((item) => item.fr).join(', ')}.`);
  }
  const all = scope.flatMap((governorate) => governorate.cities.map((city) => ({ governorate, city })));
  const row = ({ governorate, city }: (typeof all)[number], codes: z.infer<typeof area>[]) => ({
    city: city.fr, city_ar: city.ar, governorate: governorate.fr, governorate_ar: governorate.ar, main_code: city.main, codes,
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

export function registerPostal(server: McpServer) {
  server.registerTool(
    'tunisia_postal_codes',
    {
      title: 'Postal codes in Tunisia',
      description:
        'Postal codes of Tunisia: of a governorate with all its cities, of one city, or of a neighbourhood or village; or which places a code belongs to. ' +
        'For questions like "chnowa el code postal mta3 hammamet?", "شنوة الترقيم البريدي متاع قابس؟" or "le 2037, c’est où ?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ search: text, governorate }) => {
      const found = search(text, governorate);
      const several = found.cities.reduce((sum, city) => sum + city.codes.length, 0) > 1;
      const structuredContent: Answer = {
        ...found,
        source: { name: 'TuniPost list, with city names from map-tunisia', url: 'https://github.com/walidsa3d/tunipost', licence: 'Codes: MIT. City names: ODbL, © OpenStreetMap contributors' },
        freshness: 'published',
        notes: [
          'An independent list from 2015, not the Tunisian Post’s own. It misses some post offices and recent neighbourhoods. For something important, check with the post office.',
          ...(found.matched === 'place' ? ['Many places share a name. Say which governorate this one is in; if that is not the one the person means, theirs is not in the list.'] : []),
          ...(several && found.matched !== 'code' ? ['More than one code fits. Give the one of the person’s neighbourhood, or ask which it is; the main code is that of the centre.'] : []),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
