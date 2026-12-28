import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { daysBetween, provenance, ToolError, tunisNow, type Deps } from '../core.ts';

// The tax office's collection of texts for 2026, pages 24 to 39 (decree of 31 March 1955, articles 19 and 20; decree-law
// 60-22; law 84-84, article 34). Amounts in dinars a year. The finance law for 2027 has no article that changes them.
const url = 'https://jibaya.tn/wp-content/uploads/2026/06/RECUEIL-DES-TEXTES-RELATIFS-AUX-DROITS-ET-TAXES-NON-INCORPORES-DANS-LES-CODES-FISCAUX-2026.pdf';
const cars: [upTo: number, dinars: number][] = [[4, 65], [7, 130], [9, 180], [11, 230], [13, 1050], [15, 1400], [Infinity, 2100]];
const bikes = { under_50cc: 35, scooter_50_to_125cc: 65, other_50_to_125cc: 120, over_125cc: 250 };
const extra = { diesel: [150, 225], lpg: [325, 400] }; // below 9 CV, then from 9 CV
const deadlines = { company: '02-05', even: '03-05', odd: '04-05', leasing: '05-05' };

export const fuels = ['petrol', 'diesel', 'lpg', 'electric'] as const;
export const input = z.object({
  cv: z.number().int().min(1).max(100).optional().describe('Fiscal power in CV ("chevaux fiscaux", "puissance fiscale"), printed on the carte grise. Needed for a car. It is not the engine power (ch, hp): ask, do not guess.'),
  fuel: z.enum(fuels).default('petrol').describe('A hybrid pays by its combustion engine: petrol or diesel. lpg is GPL.'),
  plate: z.enum(['even', 'odd']).optional().describe('Whether the number after "تونس" on the plate is even (pair) or odd (impair), as in 210 تونس 4567: odd. Sets the last day to pay. Do not ask for the whole plate.'),
  motorcycle: z.enum(Object.keys(bikes) as (keyof typeof bikes)[]).optional().describe('For a motorcycle, instead of cv'),
  company: z.boolean().default(false).describe('true when the vehicle belongs to a company or another legal entity'),
  leasing: z.boolean().default(false).describe('true for a car on leasing (ijara), or a rental car'),
});

const items = ['circulation', 'diesel', 'lpg'] as const;
const output = z.object({
  total: z.number().describe('Dinars for a whole year'),
  lines: z.array(z.object({ item: z.enum(items), dinars: z.number() })),
  due: z
    .array(z.object({ plate: z.enum(['even', 'odd']).nullable(), date: z.string(), days_left: z.number() }))
    .describe('Next last day to pay without penalty. Two dates when the plate decides and was not given.'),
  ...provenance,
});

export function carTax({ cv, fuel, motorcycle, company }: z.output<typeof input>) {
  if (motorcycle ? cv !== undefined : cv === undefined) throw new ToolError('Give cv for a car, or motorcycle for a motorcycle. For a car, ask the user for the "puissance fiscale" on the carte grise.');
  const base = motorcycle ? bikes[motorcycle] : cars.find(([upTo]) => cv! <= upTo)![1];
  const lines: { item: (typeof items)[number]; dinars: number }[] = [
    { item: 'circulation', dinars: base * (fuel === 'electric' ? 0.5 : 1) * (company ? 2 : 1) },
  ];
  if (!motorcycle && (fuel === 'diesel' || fuel === 'lpg')) lines.push({ item: fuel, dinars: extra[fuel][cv! < 9 ? 0 : 1]! });
  return { total: lines.reduce((sum, { dinars }) => sum + dinars, 0), lines };
}

export function registerCar(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_car_tax',
    {
      title: 'Car tax (vignette) in Tunisia',
      description:
        'What the yearly car tax costs in Tunisia (vignette, taxe de circulation, معلوم الجولان), for a car or a motorcycle, and the last day to pay it. ' +
        'For questions like "9addech el vignette mta3 karhba 5 chevaux mazout?", "وقتاش آخر أجل للفينيات؟" or "vignette 2027 pour une 7 CV essence, plaque paire ?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (asked) => {
      const { plate, motorcycle, company, leasing } = asked;
      const today = tunisNow(deps.now()).date;
      const next = (rule: keyof typeof deadlines, of: 'even' | 'odd' | null) => {
        const year = Number(today.slice(0, 4));
        const date = [year, year + 1].map((one) => `${one}-${deadlines[rule]}`).find((one) => one >= today)!;
        return { plate: of, date, days_left: daysBetween(today, date) };
      };
      const due = leasing ? [next('leasing', null)] : company ? [next('company', null)] : motorcycle ? [next('odd', null)] : (plate ? [plate] : (['even', 'odd'] as const)).map((one) => next(one, one));
      const structuredContent = {
        ...carTax(asked),
        due,
        source: { name: 'Ministry of Finance, texts on taxes 2026', url, licence: 'No reuse terms found; rules reused as facts' },
        freshness: 'calculated' as const,
        notes: [
          'Amounts of the official 2026 texts. We found no change to them in the finance law for 2027, and no official 2027 price list yet.',
          'Payment for a year opens in early January, at a tax office (recette des finances) or on https://taxe-circulation.finances.gov.tn, as the press reports. When the last day is a weekend day or a holiday, it moves to the next working day.',
          'If the tax for the current year was not paid by its own last day, it is already late and penalties are added. This tool does not calculate them.',
          'A new car pays one twelfth of the year for each month left, the first month included.',
          ...(motorcycle ? [] : ['A sports car pays the highest price, 2100 dinars, whatever its power. Taxis, louages and goods vehicles that carry over 300 kg do not pay.']),
          ...(company && leasing ? ['A leased vehicle run by a person under their own name does not pay the double price of companies.'] : []),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
