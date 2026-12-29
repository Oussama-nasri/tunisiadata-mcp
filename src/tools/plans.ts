import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { daysBetween, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { loose } from '../text.ts';

// Prices the operators show on their own pages. Orange and Topnet: read on the page itself.
// Tunisie Telecom and Ooredoo refused our connection: their prices are those a search engine quotes from their pages.
// Globalnet is left out: its price page still shows an offer that ended in 2019.
// To update: read the pages again, change the lines below, then `read`.
const read = '2026-12-29';
export const operators = {
  tt: { name: 'Tunisie Telecom', ar: 'اتصالات تونس', seen: 'search', menu: '*140#', url: 'https://www.tunisietelecom.tn/particulier/mobile/internet-mobile/forfaits/', also: ['telecom', 'tunisie telecom', 'tunisia telecom', 'اتصالات', 'تيليكوم'] },
  ooredoo: { name: 'Ooredoo', ar: 'أوريدو', seen: 'search', menu: '*124#', url: 'https://www.ooredoo.tn/Personal/en/content/category/81-internet-mobile', also: ['oredoo', 'ooredo', 'tunisiana'] },
  orange: { name: 'Orange', ar: 'أورنج', seen: 'page', menu: '*147#', url: 'https://www.orange.tn/', also: ['أورانج', 'اورنج'] },
  topnet: { name: 'Topnet', ar: 'توب نت', seen: 'page', menu: null, url: 'https://www.topnet.tn/', also: ['توبنت'] },
} as const;
type OperatorId = keyof typeof operators;

// [gigabytes, dinars, days]
export const bundles: Partial<Record<OperatorId, [number, number, number][]>> = {
  tt: [[1.5, 6, 30], [4, 10, 30], [6, 15, 30], [25, 30, 30], [30, 36, 30], [45, 50, 30], [60, 60, 30], [110, 80, 60], [200, 100, 120]],
  ooredoo: [[1.25, 5, 30], [4, 10, 30], [6, 15, 30], [8, 20, 30], [10, 25, 30], [25, 30, 30], [30, 36, 30], [42, 46.2, 30], [55, 55, 55], [75, 67.5, 60], [100, 72, 90], [200, 100, 120], [500, 250, 150], [1000, 500, 365]],
  orange: [[1.25, 5, 30], [4, 10, 30], [6, 15, 30], [25, 30, 30], [42, 46.2, 30], [60, 60, 60], [100, 72, 60], [200, 100, 60], [500, 250, 365]],
};
// A monthly contract with unlimited calls to every operator, for 12 months: [gigabytes, dinars a month]
const contract: [number, number][] = [[29, 29.93], [35, 35.93], [42, 39.985], [55, 49.985], [100, 75.04], [200, 100.04]];

type Home = { operator: OperatorId; name: string; line: 'fibre' | 'fibre_or_vdsl' | '5g'; mbps: number; months: number; dinars: number; promo?: [dinars: number, until: string]; connection?: number };
const lines = (operator: OperatorId, name: string, line: Home['line'], rows: [mbps: number, months: number, dinars: number, promo?: [number, string]][], connection?: number): Home[] =>
  rows.map(([mbps, months, dinars, promo]) => ({ operator, name, line, mbps, months, dinars, ...(promo ? { promo } : {}), ...(connection === undefined ? {} : { connection }) }));
const end = '2026-12-31';
export const home: Home[] = [
  ...lines('orange', 'Darbox+', 'fibre_or_vdsl', [[20, 12, 50.9], [30, 12, 54.9], [50, 12, 64.9], [100, 12, 99.9]]),
  ...lines('orange', 'Maxbox 5G', '5g', [[30, 12, 59.9], [30, 24, 55], [50, 12, 69.9], [50, 24, 64.9], [100, 12, 110.9], [100, 24, 99.9]]),
  ...lines('topnet', 'Smart Fibre', 'fibre', [[50, 24, 64.9], [100, 24, 74.9, [64.9, end]], [500, 12, 349.9], [1000, 12, 549.9]]),
  ...lines('tt', 'LaFibre Rapido', 'fibre', [[50, 12, 69.9], [50, 24, 64.9], [100, 12, 110.9], [100, 24, 99.9], [500, 12, 349.9], [1000, 12, 549.9]], 39.9),
  ...lines('tt', 'Box 5G TT', '5g', [[30, 24, 59.9], [30, 36, 55], [50, 24, 69.9], [50, 36, 64.9], [100, 24, 110.9], [100, 36, 99.9]]),
  ...lines('ooredoo', 'Fiber Box', 'fibre', [[30, 12, 59.9], [30, 24, 55.9], [50, 12, 69.9, [59.9, end]], [50, 24, 64.9, [55.9, end]], [100, 12, 110.9, [69.9, end]], [100, 24, 99.9, [64.9, end]], [200, 24, 159.9, [99.9, end]], [500, 12, 349.9], [1000, 12, 549.9]], 40),
];

export const kinds = ['mobile', 'home'] as const;
export const input = z.object({
  kind: z.enum(kinds).default('mobile').describe('mobile: internet on a phone. home: fibre, VDSL or a 5G box'),
  gigabytes: z.number().positive().max(2000).optional().describe('Mobile: how many gigabytes the user needs in a month'),
  mbps: z.number().positive().max(1000).optional().describe('Home: the lowest speed wanted, in Mbps ("50 méga" is 50)'),
  budget: z.number().positive().max(5000).optional().describe('The most to pay a month, in dinars'),
  operator: z.string().trim().min(2).max(60).optional().describe('One operator, in any spelling: Ooredoo, Orange, Tunisie Telecom, Topnet (home only)'),
});
const output = z.object({
  plans: z.array(
    z.object({
      operator: z.string(),
      operator_ar: z.string(),
      name: z.string(),
      type: z.enum(['bundle', 'contract', 'fibre', 'fibre_or_vdsl', '5g']).describe('bundle: prepaid data, no commitment. contract: monthly, with unlimited calls'),
      per_month: z.number().describe('Dinars a month. For a bundle of more than 30 days, its price spread over its days'),
      gigabytes_per_month: z.number().nullable(),
      mbps: z.number().nullable().describe('"Up to", never guaranteed'),
      pay_at_once: z.number().nullable().describe('Bundle: the real price, paid in one go. Always say it with per_month'),
      gigabytes: z.number().nullable(),
      days: z.number().nullable().describe('Bundle: after these days what is left is lost'),
      commitment_months: z.number().nullable(),
      connection_fee: z.number().nullable().describe('Paid once. Null: not known, which does not mean free'),
      promotion: z.object({ until: z.string(), normal_per_month: z.number() }).optional().describe('The price is for those who sign by this date'),
      checked: z.enum(['page', 'search']).describe('page: read on the operator’s site. search: quoted from it by a search engine. Say that the second kind must be checked'),
    }),
  ).describe('Lowest cost a month first, the ten first ones'),
  more: z.number().int().describe('Plans that also fit but are not shown'),
  read: z.string().describe('The day the prices were read'),
  ...provenance,
});
const round = (value: number, digits = 3) => Math.round(value * 10 ** digits) / 10 ** digits;

function findOperator(asked: string): OperatorId {
  const wanted = loose(asked);
  const found = (Object.keys(operators) as OperatorId[]).find((id) => [id, operators[id].name, operators[id].ar, ...operators[id].also].map(loose).includes(wanted));
  if (!found) throw new ToolError(`No prices on record for "${asked}". Say so, and do not guess them. Covered: Tunisie Telecom, Ooredoo and Orange, and Topnet for the home.`);
  return found;
}

export function registerPlans(server: McpServer, { now }: Pick<Deps, 'now'>) {
  server.registerTool(
    'tunisia_phone_plans',
    {
      title: 'Phone and internet plans in Tunisia',
      description:
        'Mobile data bundles and home internet (fibre, VDSL, 5G box) of Tunisie Telecom, Ooredoo, Orange and Topnet, compared by their real cost a month. ' +
        'For questions like "a7sen forfait internet b 30 dinars?", "أرخص إنترنت للدار؟" or "Quelle fibre à 100 Mbps ?". ' +
        'It does not have calls-only plans, roaming, or whether an address is covered.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ kind, gigabytes, mbps, budget, operator }) => {
      const only = operator === undefined ? null : findOperator(operator);
      if (kind === 'mobile' && only === 'topnet') throw new ToolError('Topnet is on record for the home only: ask again with kind "home".');
      if (kind === 'mobile' && mbps) throw new ToolError('A speed is for home internet: ask again with kind "home". For a phone, give gigabytes a month.');
      if (kind === 'home' && gigabytes) throw new ToolError('Home internet has no limit of gigabytes here: ask again with a speed in mbps.');
      const today = tunisNow(now()).date;
      const base = (id: OperatorId) => ({ operator: operators[id].name, operator_ar: operators[id].ar, checked: operators[id].seen, id });
      const all =
        kind === 'mobile'
          ? [
              ...(Object.entries(bundles) as [OperatorId, [number, number, number][]][]).flatMap(([id, rows]) =>
                rows.map(([size, dinars, days]) => ({
                  ...base(id), name: `${size} GB, ${days} days`, type: 'bundle' as const, per_month: round((dinars * 30) / days), gigabytes_per_month: round((size * 30) / days, 1), mbps: null,
                  pay_at_once: dinars, gigabytes: size, days, commitment_months: null, connection_fee: null,
                })),
              ),
              ...contract.map(([size, dinars]) => ({
                ...base('orange'), name: `Giga Klem ${size} GB`, type: 'contract' as const, per_month: dinars, gigabytes_per_month: size, mbps: null, pay_at_once: null, gigabytes: size, days: null, commitment_months: 12, connection_fee: null,
              })),
            ]
          : home.map((item) => {
              const promo = item.promo && today <= item.promo[1] ? item.promo : null;
              return {
                ...base(item.operator), name: `${item.name} ${item.mbps} Mbps`, type: item.line, per_month: promo ? promo[0] : item.dinars, gigabytes_per_month: null, mbps: item.mbps, pay_at_once: null, gigabytes: null, days: null,
                commitment_months: item.months, connection_fee: item.connection ?? null, ...(promo ? { promotion: { until: promo[1], normal_per_month: item.dinars } } : {}),
              };
            });
      const fitting = all
        .filter((plan) => (!only || plan.id === only) && plan.per_month <= (budget ?? Infinity) && (plan.gigabytes_per_month ?? Infinity) >= (gigabytes ?? 0) && (plan.mbps ?? Infinity) >= (mbps ?? 0))
        .sort((a, b) => a.per_month - b.per_month || (b.gigabytes_per_month ?? b.mbps ?? 0) - (a.gigabytes_per_month ?? a.mbps ?? 0) || (a.commitment_months ?? 0) - (b.commitment_months ?? 0));
      const plans = fitting.slice(0, 10).map(({ id: _, ...plan }) => plan);
      const age = daysBetween(read, today);
      const structuredContent = {
        plans,
        more: fitting.length - plans.length,
        read,
        source: { name: 'The operators’ own price pages', url: operators[only ?? 'orange'].url, licence: 'Prices shown to the public; reused as facts with their source' },
        freshness: 'published' as const,
        notes: [
          ...(age > 90 ? [`These prices were read ${age} days ago and may have changed: say so first.`] : []),
          ...(plans.length ? [] : ['No plan on record fits. Say so, and suggest a higher budget or a smaller need.']),
          ...(plans.some((plan) => plan.checked === 'search') ? ['Tunisie Telecom and Ooredoo refused our connection. Their prices are quoted from their pages by a search engine, and some of their pages disagree: check before buying.'] : []),
          ...(kind === 'mobile'
            ? [
                'A long bundle costs less a month, but it is paid at once, and what is left after its days is lost. Prices and codes: *140# (Tunisie Telecom), *124# (Ooredoo), *147# (Orange). Tunisie Telecom takes 10 % off in its MY TT app with a bank card.',
                'Only Orange’s contracts are on record. The two others have contracts too, and all three may offer a customer a bundle of their own that is not listed.',
              ]
            : [
                'Before signing: test the address on the operator’s site or in a shop, ask the price after the promotion, and ask what leaving early costs. Prices include tax.',
                'Topnet’s pages show more than one price for 50 Mbps: 64.9 dinars, or 55.9 the first year then 59.9. Globalnet (Gnet) is not here: its price page is out of date.',
              ]),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
