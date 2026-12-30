import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance, ToolError } from '../core.ts';
import data from '../data/food.json' with { type: 'json' };
import { foodIds, foods, type Food, type FoodId } from '../foods.ts';
import { distance, loose } from '../text.ts';

// The Trade Ministry's list of fixed shop prices, in millimes. It is dated 2021. To update: change the prices and the dates.
export const fixedList = 'https://commerce.gov.tn/prix-a-la-consommation-des-produits-homologues_11_30';
const denied = '2026-09-24';
export const fixed: Partial<Record<FoodId, [price: number, unit: string, confirmed?: string]>> = {
  baguette: [190, 'one', '2026-04'], large_loaf: [230, 'one', '2026-04'],
  milk_carton: [1350, 'litre'], milk_bottle: [1300, 'litre'], milk_bottle_3: [1310, 'litre'], subsidised_oil: [900, 'litre'],
  sugar_loose: [1400, 'kg'], sugar_packed: [1520, 'kg'], sugar_cubes: [1945, 'kg'],
  semolina: [790, 'kg'], flour_packed: [850, 'kg'], flour_loose: [570, 'kg'], couscous: [795, 'kg'], pasta: [805, 'kg'], pasta_half: [410, '500 g'],
};
export const market = 'https://www.onagri.nat.tn/Marche-de-gros-bir-el-kasaa/fr/62';
export const wholesale = data.millimes_per_kg as Partial<Record<FoodId, Record<string, number>>>;
const latest = data.months.at(-1)!;
const groups: Record<string, Food['group']> = Object.fromEntries(
  Object.entries({ staple: 'staples, basics, fixed prices, produits de base, مواد أساسية, مواد مدعمة', vegetable: 'vegetables, légumes, khodhra, خضر, خضرة', fruit: 'fruits, fruit, ghalla, غلال, غلة', fish: 'fish, poisson, poissons, hout, 7out, حوت, سمك' }).flatMap(([group, words]) => words.split(',').map((word) => [loose(word), group as Food['group']])),
);

export const input = z.object({
  product: z.string().trim().min(2).max(60).optional().describe('One food in any language or spelling: baguette, tmatem, بطاطا, sardines. Or a group: vegetables, fruits, fish, basics. Leave out for the fixed prices.'),
  paid: z.number().positive().max(1000).optional().describe('What the user paid or was asked for, in dinars, for one unit: a loaf, a litre or a kilo. Work it out first when they bought another quantity. 1000 millimes are 1 dinar; "190" for bread is 0.19.'),
});
const output = z.object({
  products: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      name_fr: z.string(),
      name_ar: z.string(),
      kind: z.enum(['fixed', 'wholesale']).describe('fixed: the price the state sets for shops. wholesale: what traders paid on average at the market of Bir El Kassaa in Tunis, before the shop adds its costs'),
      dinars: z.number(),
      unit: z.string(),
      month: z.string().optional().describe('Wholesale: the month of this average. Always say it'),
      confirmed: z.string().nullable().optional().describe('Fixed: when the ministry last confirmed this very price. Null: it stands on the list of 2021 only'),
      year_before: z.number().optional().describe('Wholesale: the same month a year earlier'),
      change_percent: z.number().optional(),
      history: z.array(z.object({ month: z.string(), dinars: z.number() })).optional().describe('Wholesale: every month on record. For a question about another season, use the same month'),
      paid: z.object({ dinars: z.number(), difference: z.number(), percent: z.number().describe('Above (+) or below (-) `dinars`') }).optional(),
    }),
  ),
  ...provenance,
});

const round = (value: number, digits = 3) => (Math.sign(value) * Math.round(Math.abs(value) * 10 ** digits)) / 10 ** digits;
const words = (id: FoodId) => { const { en, fr, ar, also } = foods[id]; return [id, en, fr, ar, ...also].map(loose); };

export function find(product: string, scope = 'Meat, chicken, eggs, rice, coffee and olive oil are not covered.'): FoodId[] {
  const asked = loose(product);
  const group = groups[asked];
  if (group) return foodIds.filter((id) => foods[id].group === group);
  const own = foodIds.filter((id) => [id, foods[id].en, foods[id].fr, foods[id].ar].map(loose).includes(asked));
  if (own.length) return own;
  const exact = foodIds.filter((id) => words(id).includes(asked));
  if (exact.length) return exact;
  // One slip in a long word is a typo. In a short one it can be another food.
  const near = asked.length >= 6 ? foodIds.filter((id) => words(id).some((word) => word.length >= 6 && distance(word, asked) === 1)) : [];
  if (near.length) return near;
  throw new ToolError(`No price on record for "${product}". Say so, and do not guess one. ${scope} Covered: ${foodIds.map((id) => foods[id].en).join('; ')}.`);
}

export function registerFood(server: McpServer) {
  server.registerTool(
    'tunisia_food_prices',
    {
      title: 'Food prices in Tunisia',
      description:
        'Two kinds of food price in Tunisia: the shop prices the state sets (bread, milk, subsidised oil, sugar, semolina, flour, couscous, pasta), and monthly wholesale averages of vegetables, fruits and fish, with the year before. Can compare a price the user paid. ' +
        'For questions like "b9addech el khobza?", "بقداش كيلو الطماطم؟" or "250 millimes la baguette, c’est normal ?". ' +
        'It does not have today’s market or supermarket prices.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ product, paid }) => {
      const ids = product ? find(product) : foodIds.filter((id) => fixed[id]);
      const products = ids.map((id) => {
        const { en, fr, ar } = foods[id];
        const compare = (dinars: number) => (paid === undefined ? {} : { paid: { dinars: paid, difference: round(paid - dinars), percent: round((paid / dinars - 1) * 100, 0) } });
        const names = { id, name: en, name_fr: fr, name_ar: ar };
        const official = fixed[id];
        if (official) {
          const [price, unit, confirmed] = official;
          return { ...names, kind: 'fixed' as const, dinars: price / 1000, unit, confirmed: confirmed ?? null, ...compare(price / 1000) };
        }
        const prices = wholesale[id]!;
        const month = Object.keys(prices).at(-1)!;
        const before = prices[`${Number(month.slice(0, 4)) - 1}${month.slice(4)}`]!;
        const now = prices[month]!;
        return {
          ...names, kind: 'wholesale' as const, dinars: now / 1000, unit: 'kg', month, year_before: before / 1000, change_percent: round(((now - before) * 100) / before, 0),
          ...(ids.length <= 6 && { history: Object.entries(prices).map(([at, price]) => ({ month: at, dinars: price / 1000 })) }),
          ...compare(now / 1000),
        };
      });
      const isFixed = products[0]!.kind === 'fixed';
      const structuredContent = {
        products,
        source: isFixed
          ? { name: 'Ministère du Commerce, list of fixed prices', url: fixedList, licence: 'No reuse terms found; the ministry publishes the prices' }
          : { name: 'Observatoire National de l’Agriculture (ONAGRI), monthly sheets of Bir El Kassaa', url: market, licence: 'No reuse terms found; reused as facts with their source and month' },
        freshness: 'published' as const,
        notes: isFixed
          ? [
              `The ministry’s list is dated 2021. On ${denied} it denied any rise in basic products, and it confirmed the two breads by name in April 2026. The other prices have no confirmation of their own, so say that they come from the 2021 list.`,
              'Only these exact products have a fixed price: other oils, flavoured or full-cream milk, and special breads are not on the list and can cost more. Ask which product it was before calling a price too high.',
              ...(paid === undefined ? [] : ['If the same product cost more than the fixed price, do not accuse the shop: suggest asking for the receipt and checking with the trade inspection (contrôle économique) of the ministry.']),
            ]
          : [
              `Not today’s price. The latest sheet found is for ${latest}, and some products were last on a sheet months before. Always give the month.`,
              'Wholesale, not a shop price: transport, losses and the trader’s margin come on top, so a shop is always dearer. Do not call a shop price unfair from this alone.',
              'Prices follow the season. For the time of year, look at the same month in `history`.',
            ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
