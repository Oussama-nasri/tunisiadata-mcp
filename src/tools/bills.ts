import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance } from '../core.ts';

// Prices before tax, and where each one was read on 28 December 2026. The price of the level reached applies to
// everything used, from the first unit. That is why one unit too many can cost a lot.
// - Electricity and gas: STEG's tariff pages, in force since 1 May 2022, read through a search engine because the site
//   refuses our connection. https://www.steg.com.tn/fr/page/les-tarifs-d%C3%A9lectricit%C3%A9 and …/les-tarifs-du-gaz
//   The gas prices are also in https://kapitalis.com/tunisie/2022/05/16/tunisie-la-steg-explique-la-nouvelle-hausse-des-prix-du-gaz-et-de-lelectricite/
//   One price from the first kWh: https://www.ilboursa.com/marches/de-combien-vont-augmenter-les-factures-de-lelectricite-et-du-gaz-naturel-_34570
// - VAT on household electricity, 7 % up to 300 kWh a month and 13 % above: finance law for 2025 (n° 2024-48)
// - Water: SONEDE's price table, since 1 March 2024. Fixed charge and 19 % VAT: its 2023 report, pages 5 and 6
//   https://www.sonede.com.tn/wp-content/uploads/2024/09/rapport_synthese2023.pdf
//   SONEDE's head said that bills up to 20 m³ did not change in 2024, so the fixed charge did not either.
// - Sanitation: order of 12 October 2022, as reported by the press. No source found for the fee above 100 m³.
type Level = [upTo: number, price: number];
const electricity: Level[] = [[200, 0.176], [300, 0.218], [500, 0.341], [Infinity, 0.414]];
const smallMeter: Level[] = [[50, 0.062], [100, 0.096], ...electricity];
const gas: Level[] = [[30, 0.231], [60, 0.368], [150, 0.556], [Infinity, 0.824]];
const water: Level[] = [[20, 0.2], [40, 0.74], [70, 1.04], [100, 1.49], [150, 1.77], [Infinity, 2.31]]; // a quarter
const waterFixed = 11.8;
const sewerFees: { upTo: number; fixed: number; first: number; price: number; rest: number }[] = [
  { upTo: 20, fixed: 1.875, first: 20, price: 0.028, rest: 0 },
  { upTo: 40, fixed: 2.435, first: 20, price: 0.053, rest: 0.318 },
  { upTo: 70, fixed: 7.62, first: 20, price: 0.334, rest: 0.53 },
  { upTo: 100, fixed: 14.965, first: 70, price: 0.53, rest: 0.877 },
];

export const kinds = ['electricity', 'gas', 'water'] as const;
type Kind = (typeof kinds)[number];
export const input = z.object({
  kind: z.enum(kinds).describe('electricity ("dhaw", ضو) and gas (gas de ville, not the bottle) are STEG bills. water ("ma", ماء) is the SONEDE bill.'),
  used: z.number().min(0).max(100_000).describe('What the bill covers: kWh of electricity, or m³ of gas or water. Take the difference between two meter readings.'),
  months: z.number().int().min(1).max(12).describe('How many months it was used over. Most bills cover 2 months for STEG and 3 for SONEDE. It changes the price a lot, so ask if unclear.'),
  kva: z.number().min(1).max(36).default(3).describe('Electricity only: the power of the contract in kVA, printed on the bill. 1 or 2 gives the cheap price for small users.'),
  sewers: z.boolean().default(true).describe('Water only: false when the home is not connected to the sewers (ONAS)'),
});

const items = ['energy', 'water', 'fixed_charge', 'vat', 'local_tax', 'energy_fund', 'tv_tax', 'sanitation'] as const;
const output = z.object({
  kind: z.enum(kinds),
  used: z.number(),
  unit: z.enum(['kWh', 'm³']),
  months: z.number(),
  total: z.number().describe('Estimated bill, in dinars'),
  lines: z.array(z.object({ item: z.enum(items), dinars: z.number() })),
  price_per_unit: z.number().describe('Dinars before tax, for every unit of this bill'),
  cheaper: z
    .object({ use_at_most: z.number(), total: z.number(), saves: z.number() })
    .nullable()
    .describe('The level just below: what to stay under for the same period, and what that would save. Null at the lowest price.'),
  ...provenance,
});

const round = (value: number) => Math.round(value * 1000) / 1000;

/** `share` is how many billing periods this is: months for STEG, quarters for SONEDE. */
const levelOf = (levels: Level[], used: number, share: number) => levels.findIndex(([upTo]) => used <= upTo * share);

export function bill({ kind, used, months, kva, sewers }: z.output<typeof input>) {
  const share = kind === 'water' ? months / 3 : months;
  const levels = kind === 'gas' ? gas : kind === 'water' ? water : kva <= 2 ? smallMeter : electricity;
  const level = levelOf(levels, used, share);
  const price = levels[level]![1];
  const lines: { item: (typeof items)[number]; dinars: number }[] = [];
  const add = (item: (typeof items)[number], dinars: number) => { if (dinars) lines.push({ item, dinars: round(dinars) }); };
  if (kind === 'electricity') {
    const power = 0.7 * kva * months;
    const average = used / months;
    add('energy', used * price);
    add('fixed_charge', power);
    add('vat', used * price * (average <= 300 ? 0.07 : 0.13) + power * 0.19);
    add('local_tax', used * 0.005);
    add('energy_fund', kva <= 2 && average <= 100 ? 0 : used * 0.005);
    add('tv_tax', average <= 25 ? 0 : Math.min(3.5, Math.min(average, 150) * 0.01 + Math.max(0, average - 150) * 0.004) * months);
  } else if (kind === 'gas') {
    add('energy', used * price);
    add('vat', used * price * 0.19);
    add('energy_fund', level === 0 ? 0 : used * 0.011875);
  } else {
    add('water', used * price);
    add('fixed_charge', waterFixed * share);
    add('vat', (used * price + waterFixed * share) * 0.19);
    const fee = sewers && sewerFees.find(({ upTo }) => used <= upTo * share);
    if (fee) add('sanitation', fee.fixed * share + Math.min(used, fee.first * share) * fee.price + Math.max(0, used - fee.first * share) * fee.rest);
  }
  return { total: round(lines.reduce((sum, { dinars }) => sum + dinars, 0)), lines, price, below: level ? Math.floor(levels[level - 1]![0] * share) : null, noFee: kind === 'water' && sewers && used > 100 * share };
}

const steg = 'https://www.steg.com.tn/fr/page/';
const sources: Record<Kind, { name: string; url: string }> = {
  electricity: { name: 'STEG', url: `${steg}les-tarifs-d%C3%A9lectricit%C3%A9` },
  gas: { name: 'STEG', url: `${steg}les-tarifs-du-gaz` },
  water: { name: 'SONEDE', url: 'https://www.sonede.com.tn/tout-savoir-sur-leau/la-facture-deau-methodes-de-paiement/' },
};

export function registerBills(server: McpServer) {
  server.registerTool(
    'tunisia_bills',
    {
      title: 'Electricity, gas and water bills in Tunisia',
      description:
        'Estimates a household STEG bill (electricity or piped gas) or SONEDE bill (water) from what was used, line by line with taxes, and says how much to use less to pay the cheaper price. ' +
        'For questions like "9addech tji fatourt edhaw ki nesta3mel 400 kWh fi chahrin?", "علاش فاتورة الماء غالية؟" or "combien coûtent 45 m³ d’eau par trimestre ?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (asked) => {
      const { kind, used, months } = asked;
      const { total, lines, price, below, noFee } = bill(asked);
      const less = below === null ? null : bill({ ...asked, used: below }).total;
      const structuredContent = {
        kind,
        used,
        unit: kind === 'electricity' ? ('kWh' as const) : ('m³' as const),
        months,
        total,
        lines,
        price_per_unit: price,
        // Without the sanitation fee on one side, the two totals do not compare.
        cheaper: less === null || noFee ? null : { use_at_most: below!, total: less, saves: round(total - less) },
        source: { ...sources[kind], licence: 'No reuse terms found; prices reused as facts' },
        freshness: 'calculated' as const,
        notes: [
          'An estimate, not the real bill. It leaves out arrears, earlier estimated bills, rounding and one-off fees. The prices were read on 28 December 2026 and can change.',
          'The price of the level reached applies to everything used, not only to the part above the limit.',
          ...(kind === 'electricity' ? [`Assumes a home with a contract of ${asked.kva} kVA. The TV tax is the least certain line: guides differ on it by a few hundred millimes.`] : []),
          ...(kind === 'electricity' && asked.kva > 2 && used <= 100 * months ? ['With a contract of 1 or 2 kVA, this use gets a much cheaper price. Ask for the kVA printed on the bill.'] : []),
          ...(kind === 'gas' ? ['The small fixed charge of the gas meter is missing: it depends on the contract. This is piped gas, not the bottle.'] : []),
          ...(kind === 'water' ? ['For the usual 15 mm meter. SONEDE last published its fixed charge for 2023; we found no sign of a change since.'] : []),
          ...(noFee ? ['The sanitation fee (ONAS) is missing from the total: no source found above 100 m³ a quarter. The real bill is much higher. Say so.'] : []),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
