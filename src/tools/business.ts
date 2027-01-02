import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { type Deps, expectShape, getText, provenance, ToolError } from '../core.ts';
import inside from '../data/business.json' with { type: 'json' };
import kindData from '../data/business-kinds.json' with { type: 'json' };
import { distance, loose } from '../text.ts';
import { governorates, point } from './places.ts';

/** [listed, with an own website, with a free page at a site builder] */
const cellShape = z.tuple([z.number(), z.number(), z.number()]);
type Cell = z.infer<typeof cellShape>;
const townShape = z.record(z.string(), z.record(z.string(), z.record(z.string(), z.number())));
const counted = z.object({
  release: z.iso.date(), chain_branches_left_out: z.number(), kinds: z.record(z.string(), z.record(z.string(), cellShape)),
  /** Governorate, town, kind: how many are listed, branches of chains included. For tunisia_where_to_open. */
  towns: townShape.optional(),
});
/** What a program on GitHub counts at each release of the map (scripts/build-business.py), in the branch "memory". */
export const businessShape = z.object({
  checked: z.string(),
  latest: counted,
  /** `same`: the businesses in this release and in the one of `since`: [how many, with a website then, with one now]. */
  months: z.array(z.object({ release: z.iso.date(), kinds: z.record(z.string(), cellShape), same: z.object({ since: z.iso.date(), kinds: z.record(z.string(), cellShape) }).nullable() })),
});
export const businessAt = 'https://raw.githubusercontent.com/Oussama-nasri/tunisiadata-mcp/memory/business.json';
export type KindId = keyof typeof kindData;
export const kindIds = Object.keys(kindData) as KindId[];
export const kindNames = (lang: 'en' | 'fr' | 'ar') => Object.fromEntries(kindIds.map((id) => [id, kindData[id][lang]])) as Record<KindId, string>;
/** With fewer businesses than this, a share says little, so none is given. */
export const fewest = 30;
const places = 'https://docs.overturemaps.org/guides/places/';

// How many shops really sell online. No source splits these by kind of business. To update: replace a line by a newer one.
export const online = [
  { id: 'paying_sites', value: 1005, period: '2025', what: 'Websites that take electronic payment, counted by the Central Bank', reported: '2026-04-07', link: 'https://www.tuniscope.com/article/428896/business/economie/commerce-electronique-201611' },
  { id: 'dinars', value: 1_229_000_000, period: 'January to September 2026', what: 'Dinars paid in e-commerce, 24% more than in the same months of 2025, in nearly 18 million payments', reported: '2026-12-08', link: 'https://www.lapresse.tn/2026/12/08/commerce-electronique-1229-milliard-de-dinars-de-transactions-en-tunisie-sur-neuf-mois-en-hausse-de-24/' },
  { id: 'shops', value: 5565, period: 'October and November 2026', what: 'Active online shops found by the private directory Fiable.tn', reported: '2026-11-23', link: 'https://kapitalis.com/tunisie/2026/11/23/les-boutiques-en-ligne-tunisiennes-sont-rarement-identifiables/' },
  { id: 'named_pct', value: 18.5, period: 'October and November 2026', what: 'Percent of those shops that say who the seller is (company name, tax number or register number)', reported: '2026-11-23', link: 'https://kapitalis.com/tunisie/2026/11/23/les-boutiques-en-ligne-tunisiennes-sont-rarement-identifiables/' },
] as const;

export const input = z.strictObject({
  kind: z.string().trim().min(1).max(60).optional().describe('One kind of business, in any language, e.g. "fast food", "bijouterie", "مقهى". Leave out to compare all kinds.'),
  governorate: z.string().trim().min(2).max(80).optional().describe('Governorate or town; a town counts for its whole governorate. Leave out for all Tunisia.'),
  order: z.enum(['most', 'least']).default('most').describe('"most": kinds that most often have a website first. "least": those that rarely have one first, e.g. to find customers for a web agency.'),
  limit: z.number().int().min(1).max(60).default(15).describe('How many kinds to list.'),
});

const share = z.object({ listed: z.number().describe('Businesses on the map list, not all that exist'), own_website: z.number(), own_website_pct: z.number().nullable().describe('null: too few to say') });
const named = { id: z.string(), name: z.string(), name_fr: z.string(), name_ar: z.string() };
export const output = z.object({
  area: z.object({ name: z.string(), name_ar: z.string() }),
  all_kinds: share,
  chosen: z.object({ ...named, ...share.shape, site_builder_pct: z.number().nullable().describe('Only a free page at a site builder'), place_in_ranking: z.number().nullable().describe('1 = most often has a website'), by_governorate: z.array(z.object({ governorate: z.string(), governorate_ar: z.string(), listed: z.number(), own_website_pct: z.number() })) }).nullable(),
  ranking: z.array(z.object({ place: z.number(), ...named, ...share.shape })),
  kinds_ranked: z.number(),
  too_few: z.array(z.string()).describe('Kinds with too few businesses here to rank'),
  selling_online: z.array(z.object({ id: z.enum(online.map(({ id }) => id) as [string, ...string[]]), value: z.number(), period: z.string(), what: z.string(), reported: z.string(), link: z.string() })),
  history: z.object({
    about: z.string().describe('The kind, or "All kinds", in all Tunisia'),
    months: z.array(z.object({ release: z.string(), ...share.shape })),
    same_businesses: z.array(z.object({ since: z.string(), to: z.string(), businesses: z.number(), with_website_then: z.number(), with_website_now: z.number() })).describe('Only businesses listed in both months. This shows a real change; `months` also moves when the list grows'),
  }).nullable(),
  map_release: z.string(),
  ...provenance,
});
export type Answer = z.infer<typeof output>;

const words = (id: KindId) => [id.replaceAll('_', ' '), kindData[id].en, kindData[id].fr, kindData[id].ar, ...kindData[id].also.split(/[,،]/)].map(loose);
export function findKind(text: string): KindId {
  const asked = loose(text);
  const exact = kindIds.filter((id) => words(id).includes(asked));
  if (exact.length === 1) return exact[0]!;
  const near = asked.length >= 5 ? kindIds.filter((id) => words(id).some((word) => word.length >= 5 && distance(word, asked) === 1)) : [];
  if (near.length === 1) return near[0]!;
  throw new ToolError(`No count for the kind of business "${text}". Say so, and do not guess one. Ask again with one of these, or without a kind to compare them all: ${kindIds.map((id) => kindData[id].en).join('; ')}.`);
}

const pct = (part: number, all: number) => (all < fewest ? null : Math.round((part * 100) / all));
const add = (cells: Cell[]) => cells.reduce<Cell>((sum, cell) => [sum[0] + cell[0], sum[1] + cell[1], sum[2] + cell[2]], [0, 0, 0]);
export const label = (id: KindId) => ({ id, name: kindData[id].en, name_fr: kindData[id].fr, name_ar: kindData[id].ar });

/** The newest counts, from GitHub or from inside the server; `saved` is null when GitHub can't be read. */
async function newest(deps: Deps) {
  const saved = await getText(deps, 'The saved counts', new URL(businessAt), 21_600, '').then((text) => {
    let body: unknown;
    try { body = JSON.parse(text); } catch { body = null; }
    return expectShape('The saved counts', businessShape, body);
  }).catch((error: unknown) => { if (!(error instanceof ToolError)) throw error; return null; });
  return { saved, data: saved?.latest ?? counted.parse(inside) };
}
/** What is listed in each town, and the release it was counted in. */
export async function listedTowns(deps: Deps) {
  const { data } = await newest(deps);
  return data.towns ? { release: data.release, towns: data.towns } : { release: inside.release, towns: townShape.parse(inside.towns) };
}

export async function business(deps: Deps, asked: z.infer<typeof input>): Promise<Answer> {
  const { saved, data } = await newest(deps);
  const counts = (kind: KindId) => data.kinds[kind] ?? {};
  const id = asked.kind ? findKind(asked.kind) : null;
  const end = asked.governorate ? point(asked.governorate).end : null;
  const cell = (kind: KindId) => (end ? counts(kind)[end.governorate] ?? [0, 0, 0] : add(Object.values(counts(kind)))) as Cell;
  const cells = kindIds.map((kind) => ({ kind, cell: cell(kind) }));
  const shown = ([listed, own]: Cell) => ({ listed, own_website: own, own_website_pct: pct(own, listed) });
  const sorted = cells.filter((one) => one.cell[0] >= fewest).sort((a, b) => b.cell[1] / b.cell[0] - a.cell[1] / a.cell[0] || b.cell[0] - a.cell[0]);
  const ranked = sorted.map((one, i) => ({ place: i + 1, ...label(one.kind), ...shown(one.cell) }));
  const mine = id && cell(id);
  const notes = [
    'What this measures: of the businesses on a worldwide map list, how many give a website of their own. Nearly all the list comes from Facebook pages, so it says nothing about businesses without a page, and "has a Facebook page" can’t be compared between kinds. Say "of the businesses listed", never "of all businesses in Tunisia".',
    'Having a website is not the same as selling online. No source splits online sales by kind of business: do not guess which kind sells most.',
    'An estimate: owners choose the kind and the link themselves. We did not open the sites, so some are dead. In a sample read by eye, about 1 link in 15 looked wrong or belonged to somebody else. Differences of a few points mean nothing.',
    `Branches of chains and networks (the same website on 5 places or more, ${data.chain_branches_left_out} of them) are left out, or petrol brands and phone operators would hide the small shops.`,
  ];
  if (mine && mine[0] < fewest) notes.push(`Only ${mine[0]} of this kind are listed here: too few for a share. Say so, and do not work one out.`);
  else if (mine && mine[0] < 100) notes.push(`Only ${mine[0]} of this kind are listed here, so the share is rough.`);
  if (end && end.name !== end.governorate) notes.push(`The figures are for the whole governorate of ${end.governorate}, not for ${end.name} alone.`);
  if (asked.order === 'least') notes.push('A kind with few websites is not proof that its owners want one: many work well with Facebook, Instagram or the phone alone. Say so to somebody looking for customers.');
  const pick = (kinds: Record<string, Cell>) => (id ? kinds[id] ?? [0, 0, 0] : add(Object.values(kinds))) as Cell;
  const months = saved?.months.slice(-24) ?? [];
  if (!saved) notes.push(`The month-by-month counts can’t be read now. These figures are the ones of ${data.release}, kept inside the server. Say nothing about a change over time.`);
  else {
    notes.push(`\`history\` is for all Tunisia${end ? ', not for this governorate' : ''}, since ${months[0]?.release}. The list grows every month and new pages rarely have a website, so the share can fall while nobody lost a site. To say whether businesses get more websites, use \`same_businesses\` and give the numbers. A handful more or less is not a trend, and the data does not say why.`);
    if (months.length < 6) notes.push(`Only ${months.length} months are saved so far: too short to speak of a trend.`);
  }
  return {
    area: end ? { name: end.governorate, name_ar: end.governorate_ar } : { name: 'Tunisia', name_ar: 'تونس' },
    all_kinds: shown(add(cells.map((one) => one.cell))),
    chosen: id && mine && {
      ...label(id), ...shown(mine), site_builder_pct: pct(mine[2], mine[0]), place_in_ranking: ranked.find((one) => one.id === id)?.place ?? null,
      by_governorate: governorates.flatMap(({ fr, ar }) => { const [listed, own] = counts(id)[fr] ?? [0, 0]; const value = pct(own, listed); return value === null ? [] : [{ governorate: fr, governorate_ar: ar, listed, own_website_pct: value }]; }).sort((a, b) => b.own_website_pct - a.own_website_pct || b.listed - a.listed),
    },
    ranking: (asked.order === 'most' ? ranked : ranked.toReversed()).slice(0, asked.limit),
    kinds_ranked: ranked.length,
    too_few: cells.filter((one) => one.cell[0] < fewest).map((one) => kindData[one.kind].en),
    selling_online: online.map((one) => ({ ...one })),
    history: saved && {
      about: id ? kindData[id].en : 'All kinds',
      months: months.map(({ release, kinds }) => ({ release, ...shown(pick(kinds)) })),
      same_businesses: months.flatMap(({ release, same }) => { if (!same) return []; const [businesses, then, now] = pick(same.kinds); return [{ since: same.since, to: release, businesses, with_website_then: then, with_website_now: now }]; }),
    },
    map_release: data.release,
    source: { name: 'Overture Maps, places (Meta, Foursquare, Microsoft and others)', url: places, licence: 'CDLA-Permissive-2.0, Apache-2.0 and CC0-1.0; counted by this project' },
    freshness: 'calculated',
    notes,
  };
}

export function registerBusiness(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_business_online',
    {
      title: 'Which businesses in Tunisia have a website',
      description:
        'Compares about 60 kinds of business in Tunisia (fast food, jewellers, hotels, dentists, garages…) by the share that has a website of its own, for the country or one governorate, month by month since November 2026, with the official figures on online shopping. ' +
        'For questions like "chkoun 3andou site web akther, les bijouteries walla les fast-foods?", "أنو المحلات اللي ما عندهاش موقع؟" or "which shops could I sell websites to in Sfax?". It gives counts, never names of businesses.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (asked) => {
      const structuredContent = await business(deps, asked);
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
