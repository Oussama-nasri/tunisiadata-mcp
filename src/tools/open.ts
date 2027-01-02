import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { type Deps, provenance, ToolError } from '../core.ts';
import { findKind, type KindId, kindIds, label, listedTowns } from './business.ts';
import { governorates, kilometres, nearestTown, point } from './places.ts';

/** Below this many expected, a count says nothing. */
export const enough = 8;
const decree = 'https://inkyfada.com/wp-content/uploads/2021/07/1-liste-des-secteurs-soumis-a-autorisation-FR.pdf';
const changes = 'https://www.tuniscope.com/article/329865/business/services/autorisation-471110';
/** From annexes 1 and 3 of the decree 2018-417, read page by page for these kinds, with the changes of decree 2022-317. To update: read a newer decree. */
export const rules = {
  cafe: { kinds: ['cafes', 'bars', 'restaurants'], text: 'A café of the second or third category, and any place that serves alcohol with food, needs a permit. The file goes to the police or the National Guard; the decree gives 4 months for an answer. Tunisian nationality and a clean criminal record are asked for, and the holder can’t also be a public servant, have a liberal profession or run another business for profit. The list does not name cafés of the first category.', link: decree },
  bakery: { kinds: ['bakeries'], text: 'A bakery that makes subsidised bread needs a baker’s card, and it is given only for a new district or one that no bakery serves. A regional commission decides, by the needs the Ministry of Trade counted in the area.', link: decree },
  food: { kinds: ['food_shops'], text: 'Only for alcohol to take away: a permit, at least 300 metres from mosques, schools, health and sports places, 2,000 dinars for the decision and 500 dinars a year. A shop with 1,500 m² or more to sell in, or 3,000 m² built, also needs a permit.', link: decree },
  pharmacy: { kinds: ['pharmacies'], text: 'Only a pharmacist can open one, with a permit from the Ministry of Health, and only when their turn comes on the waiting list of that delegation or municipality. A surveyor’s paper must give the distance to the nearest pharmacy.', link: decree },
  lab: { kinds: ['labs'], text: 'A permit from the Ministry of Health, for a doctor, pharmacist or vet with the right speciality. The decree gives 60 days for an answer.', link: decree },
  school: { kinds: ['private_schools'], text: 'A permit from the Ministry of Education, asked for at the regional office. The decree gives 60 days for an answer. The building must be separate, fenced and used only for teaching.', link: decree },
  nursery: { kinds: ['nurseries'], text: 'A nursery school (jardin d’enfants) follows a book of rules (cahier des charges) published on 24 January 2022, and the ministry in charge of children checks it.', link: 'https://www.webdo.tn/fr/actualite/national/tunisie-nouvelle-reglementation-pour-les-jardins-denfants/133957/' },
  hotel: { kinds: ['hotels'], text: 'A hotel needs a first and then a final approval from the tourism authorities.', link: changes },
  guest_house: { kinds: ['guest_houses'], text: 'For guest houses (maisons d’hôtes) the approval was ended in 2022, and the decree lets a book of rules replace it. Ask the tourism office which rules hold now.', link: changes },
  other: { kinds: [] as string[], text: 'We did not find this kind on the official list of activities that need a permit (decree 2018-417, changed in 2022). That is not "no rules": a book of rules (cahier des charges), a diploma or the rules of a profession can still apply.', link: decree },
} as const;
export type RuleId = keyof typeof rules;
const ruleOf = (kind: KindId) => (Object.keys(rules) as RuleId[]).find((id) => (rules[id].kinds as readonly string[]).includes(kind)) ?? 'other';

export const input = z.strictObject({
  kind: z.string().trim().min(1).max(60).optional().describe('The kind of business, in any language, e.g. "gym", "salle de sport", "مقهى". Leave out to see which kinds are rare or common in `place`.'),
  place: z.string().trim().min(2).max(80).optional().describe('Town (délégation) or governorate, e.g. "Hammamet", "Sousse". Leave out to compare the whole country.'),
  limit: z.number().int().min(1).max(30).default(8).describe('How many towns or kinds to give in each list.'),
});
const level = z.enum(['fewer', 'usual', 'more', 'too_few_to_say']);
const measure = {
  listed: z.number().describe('Of this kind, on the map list. Not all that exist'),
  usual: z.number().describe('How many there would be with the same mix of businesses as all Tunisia'),
  level: level.describe('fewer or more: clearly different from the usual number, beyond chance. usual: no clear difference'),
};
const where = z.object({ name: z.string(), name_ar: z.string(), governorate: z.string(), governorate_ar: z.string(), whole_governorate: z.boolean(), people: z.number(), businesses_listed: z.number().describe('Of all 59 kinds') });
const spot = z.object({ ...where.shape, ...measure });
const sort = z.object({ id: z.string(), name: z.string(), name_fr: z.string(), name_ar: z.string() });
export const output = z.object({
  kind: z.object({ ...sort.shape, listed_in_tunisia: z.number(), permit: z.object({ id: z.enum(Object.keys(rules) as [RuleId, ...RuleId[]]), text: z.string(), link: z.string() }) }).nullable(),
  place: where.nullable(),
  here: z.object(measure).nullable().describe('This kind in this place'),
  governorate: spot.nullable().describe('The same for the whole governorate, when the place is a town'),
  nearby: z.array(z.object({ ...spot.shape, km: z.number().describe('In a straight line') })).describe('The closest other towns: customers cross town borders'),
  governorates: z.object({ fewer: z.array(spot), more: z.array(spot) }).nullable().describe('Only without `place`'),
  towns: z.object({ fewer: z.array(spot), more: z.array(spot) }).nullable().describe('Only without `place`. Towns with enough businesses listed to compare'),
  kinds: z.object({ fewer: z.array(z.object({ ...sort.shape, ...measure })), more: z.array(z.object({ ...sort.shape, ...measure })) }).nullable().describe('Only without `kind`'),
  map_release: z.string(),
  ...provenance,
});
export type Answer = z.infer<typeof output>;

/** Where 99% of counts would fall around the true value (Byar's approximation for a Poisson count). */
function range(count: number): [number, number] {
  const z99 = 2.576, up = count + 1;
  return [count ? count * (1 - 1 / (9 * count) - z99 / (3 * Math.sqrt(count))) ** 3 : 0, up * (1 - 1 / (9 * up) + z99 / (3 * Math.sqrt(up))) ** 3];
}
export function measured(listed: number, expected: number): Pick<z.infer<typeof spot>, keyof typeof measure> {
  const [low, high] = range(listed);
  const ratio = listed / expected;
  return { listed, usual: Math.round(expected), level: expected < enough ? 'too_few_to_say' : high < expected && ratio <= 0.75 ? 'fewer' : low > expected && ratio >= 1.33 ? 'more' : 'usual' };
}

type Kinds = Record<string, number>;
const total = (kinds: Kinds) => Object.values(kinds).reduce((a, b) => a + b, 0);
const merge = (all: Kinds[]) => { const sum: Kinds = {}; for (const one of all) for (const [kind, count] of Object.entries(one)) sum[kind] = (sum[kind] ?? 0) + count; return sum; };
interface Area { about: z.infer<typeof where>; kinds: Kinds; at: { lat: number; lon: number } }

export async function open(deps: Deps, asked: z.infer<typeof input>): Promise<Answer> {
  if (!asked.kind && !asked.place) throw new ToolError('Give a kind of business, a place, or both.');
  const id = asked.kind ? findKind(asked.kind) : null;
  const { release, towns: listed } = await listedTowns(deps);
  const area = (name: string, name_ar: string, gov: (typeof governorates)[number], whole: boolean, people: number, kinds: Kinds, at: Area['at']): Area =>
    ({ about: { name, name_ar, governorate: gov.fr, governorate_ar: gov.ar, whole_governorate: whole, people, businesses_listed: total(kinds) }, kinds, at });
  const towns = governorates.flatMap((gov) => gov.cities.map((city) => area(city.fr, city.ar, gov, false, city.population_2024, listed[gov.fr]?.[city.fr] ?? {}, city)));
  const wholes = governorates.map((gov) => area(gov.fr, gov.ar, gov, true, gov.population_2024, merge(Object.values(listed[gov.fr] ?? {})), gov));
  const country = merge(wholes.map((one) => one.kinds));
  const all = total(country);
  const of = (one: Area, kind: KindId) => measured(one.kinds[kind] ?? 0, (one.about.businesses_listed * (country[kind] ?? 0)) / all);
  const show = (one: Area, kind: KindId) => ({ ...one.about, ...of(one, kind) });
  const ratio = (one: { listed: number; usual: number }) => one.listed / one.usual;
  const split = <T extends z.infer<typeof spot> | (z.infer<typeof sort> & ReturnType<typeof of>)>(rows: T[]) => ({
    fewer: rows.filter((one) => one.level === 'fewer').sort((a, b) => ratio(a) - ratio(b) || b.usual - a.usual).slice(0, asked.limit),
    more: rows.filter((one) => one.level === 'more').sort((a, b) => ratio(b) - ratio(a)).slice(0, asked.limit),
  });

  let here: Area | null = null, wide: Area | null = null, extra: string | null = null;
  if (asked.place) {
    const found = point(asked.place);
    const { end } = found;
    wide = wholes.find((one) => one.about.name === end.governorate)!;
    if (end.name === end.governorate) { here = wide; wide = null; }
    else {
      const exact = towns.find((one) => one.about.name === end.name && one.about.governorate === end.governorate);
      const close = nearestTown(found);
      here = exact ?? towns.find((one) => one.about.name === close.city && one.about.governorate === close.governorate)!;
      if (here.about.governorate !== end.governorate) here = towns.filter((one) => one.about.governorate === end.governorate).reduce((a, b) => (kilometres(a.at, found) < kilometres(b.at, found) ? a : b));
      if (!exact) extra = `${end.name} is smaller than, or spread over, the areas we count. The figures are for the town of ${here.about.name}. Say so.`;
    }
  }
  const mine = id && here && of(here, id);
  const dense = (name: string) => { const { about } = wholes.find((one) => one.about.name === name)!; return Math.round((about.businesses_listed * 10_000) / about.people); };
  const notes = [
    'This is a hint, not advice to open. "fewer" can mean room for one more, or that there are not enough customers, that rents are high, or that the shops there have no page. The data can’t tell which. Never say "open here" or promise that it will work.',
    `What is counted: businesses on a worldwide map list, nearly all from Facebook pages. Many real shops are missing: of about 2,375 pharmacies in Tunisia it has ${country.pharmacies ?? 0}. Never say "there are N gyms in Sousse", say "N are listed".`,
    `Shops in big coastal towns have pages far more often than inland: ${dense('Tunis')} businesses are listed per 10,000 people in Tunis, and ${dense('Kasserine')} in Kasserine. So never divide listed by people to compare towns. The field usual corrects this: it is the number this place would have if its listed businesses were split between kinds as in all Tunisia.`,
    'Pages that give only the name of the town are placed in its centre, so the centre looks fuller and the outskirts emptier. Owners choose the kind themselves, and a closed shop can stay listed.',
  ];
  if (extra) notes.push(extra);
  if (mine?.level === 'too_few_to_say') notes.push(`Too few businesses are listed in ${here!.about.name} to compare this kind there. Say so, and use the governorate or nearby towns instead. Do not read the small number as room in the market.`);
  if (id === 'pharmacies') notes.push('For pharmacies the count is useless, since 9 in 10 are missing. Talk about the permit and the waiting list, not about the numbers.');
  if (id) notes.push('`permit` comes from the decree of May 2018 and its changes of April 2022. The minister said in December 2025 that more permits would be ended; we found no newer list. Before paying for anything, ask the municipality and the ministry in charge.');
  notes.push('What decides is on the street: count the shops by foot, at the hours customers come, ask the rent, and ask two owners what they sell in a day.');
  return {
    kind: id && { ...label(id), listed_in_tunisia: country[id] ?? 0, permit: (({ text, link }, rule) => ({ id: rule, text, link }))(rules[ruleOf(id)], ruleOf(id)) },
    place: here && here.about,
    here: mine,
    governorate: id && wide ? show(wide, id) : null,
    nearby: id && here && wide ? towns.filter((one) => one !== here).map((one) => ({ one, km: kilometres(one.at, here!.at) })).sort((a, b) => a.km - b.km).slice(0, 5).map(({ one, km }) => ({ ...show(one, id), km: Math.round(km * 10) / 10 })) : [],
    governorates: id && !here ? split(wholes.map((one) => show(one, id))) : null,
    towns: id && !here ? split(towns.map((one) => show(one, id))) : null,
    kinds: here && !id ? split(kindIds.filter((kind) => kind !== 'pharmacies').map((kind) => ({ ...label(kind), ...of(here!, kind) }))) : null,
    map_release: release,
    source: { name: 'Overture Maps, places (Meta, Foursquare, Microsoft and others), and the decree 2018-417', url: 'https://docs.overturemaps.org/guides/places/', licence: 'CDLA-Permissive-2.0, Apache-2.0 and CC0-1.0; counted by this project' },
    freshness: 'calculated',
    notes,
  };
}

export function registerOpen(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_where_to_open',
    {
      title: 'Where to open a business in Tunisia',
      description:
        'For somebody who wants to open a shop or business: whether a kind (59 kinds: café, gym, bakery, dentist, garage…) is rarer or more common than usual in a town or governorate of Tunisia, which towns have few, which kinds a town lacks, the towns around, and whether the official list asks for a permit. ' +
        'For questions like "nheb n7ell salle de sport fi Sousse, fama barcha?", "وين ننجم نحل قهوة؟" or "quel commerce manque à Kélibia ?". Give `kind`, `place` or both. It corrects for towns where few shops have a page. It gives counts, never names.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (asked) => {
      const structuredContent = await open(deps, asked);
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
