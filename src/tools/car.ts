import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { daysBetween, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';

// The tax office's collection of texts for 2026, pages 24 to 39 (decree of 31 March 1955, articles 19 and 20; decree-law
// 60-22; law 84-84, article 34). Amounts in dinars a year. The finance law for 2027 has no article that changes them.
const url = 'https://jibaya.tn/wp-content/uploads/2026/06/RECUEIL-DES-TEXTES-RELATIFS-AUX-DROITS-ET-TAXES-NON-INCORPORES-DANS-LES-CODES-FISCAUX-2026.pdf';
const cars: [upTo: number, dinars: number][] = [[4, 65], [7, 130], [9, 180], [11, 230], [13, 1050], [15, 1400], [Infinity, 2100]];
const bikes = { under_50cc: 35, scooter_50_to_125cc: 65, other_50_to_125cc: 120, over_125cc: 250 };
const extra = { diesel: [150, 225], lpg: [325, 400] }; // below 9 CV, then from 9 CV
const deadlines = { company: '02-05', even: '03-05', odd: '04-05', leasing: '05-05' };

// Compulsory insurance (responsabilité civile), a year, before tax. From the signed Arabic circular n° 1/2017 of the Ministry
// of Finance: https://www.cga.gov.tn/fileadmin/contenus/pdf/circulaire_2017.pdf (page 3, personal use; page 5, motorcycles).
// Do not copy the French version: several of its figures are typing errors (49 for 94, 191 for 140, 269 for 264).
// The authority's page on car insurance still names this circular (read 28 December 2026): https://www.cga.gov.tn/index.php?id=117
const premiums: [upTo: number, dinars: number][] = [[2, 94], [4, 110], [6, 140], [10, 170], [14, 220], [Infinity, 264]];
// Bonus-malus for personal use, class 1 to 11: decision of 8 May 2019, article IV. Motorcycles have none.
const percents = [70, 80, 90, 100, 120, 140, 160, 200, 250, 300, 350];
// 12 % single tax on insurance (since 2018), 2 % paid by the insured to the victims' fund (law for 2025), 300 millimes a certificate.
const insuranceTax = (premium: number) => premium * 0.14 + 0.3;

// Technical inspection of a private car or a motorcycle: 36.500 dinars, as on the agency's own page (read through a search
// engine, its site refuses our connection): https://www.attt.com.tn/page.php?code_menu=45. The official texts add up to it:
// fee 15.700 + appointment 5 (decree of 11 October 2016, pages 425 to 428 of the collection above) + stamp 10 (stamp code,
// article 117, II, 4 bis) + 0.300 and 0.500 to the road safety funds + 5 since the law for 2025. A second visit: 16 + 5.
// How often: decree 2000-148 as amended, from https://www.lapresse.tn/2026/12/13/visite-technique-des-vehicules-ce-quil-faut-retenir/
const inspectionPrice = 36.5;
const secondVisit = 21;

// Putting a used car in the buyer's name, all from the collection above. The agency's fee (page 426) + the budget's (page 55)
// make 25 + 120 up to 5 CV, then 5 + 10 for each extra CV. The tax on older cars is article 74 of the law for 2017 (page 351).
const identification = 15;

export const fuels = ['petrol', 'diesel', 'lpg', 'electric'] as const;
export const input = z.object({
  cv: z.number().int().min(1).max(100).optional().describe('Fiscal power in CV ("chevaux fiscaux", "puissance fiscale"), printed on the carte grise. Needed for a car. It is not the engine power (ch, hp): ask, do not guess.'),
  fuel: z.enum(fuels).default('petrol').describe('A hybrid pays by its combustion engine: petrol or diesel. lpg is GPL.'),
  plate: z.enum(['even', 'odd']).optional().describe('Whether the number after "تونس" on the plate is even (pair) or odd (impair), as in 210 تونس 4567: odd. Sets the last day to pay. Do not ask for the whole plate.'),
  motorcycle: z.enum(Object.keys(bikes) as (keyof typeof bikes)[]).optional().describe('For a motorcycle, instead of cv'),
  company: z.boolean().default(false).describe('true when the vehicle belongs to a company or another legal entity'),
  bonus_class: z.number().int().min(1).max(11).optional().describe('Class of the car insurance (bonus-malus), 1 the cheapest to 11, on the insurance contract. Someone insured for the first time is in class 8, then 4 after 2 years with no accident at fault. Leave out if unknown: the answer then shows classes 1, 4 and 8.'),
  first_registered: isoDate.optional().describe('Day the vehicle was first put on the road ("première mise en circulation", on the carte grise), YYYY-MM-DD. Gives the date of the next technical inspection. If only the month or year is known, use its first day and say that the date is approximate.'),
  last_inspection: isoDate.optional().describe('Day of the last technical inspection, if known. Needs first_registered too, and makes the next date more exact.'),
  leasing: z.boolean().default(false).describe('true for a car on leasing (ijara), or a rental car'),
});

const items = ['circulation', 'diesel', 'lpg'] as const;
const output = z.object({
  vignette: z.object({
    total: z.number().describe('Dinars for a whole year'),
    lines: z.array(z.object({ item: z.enum(items), dinars: z.number() })),
    due: z
      .array(z.object({ plate: z.enum(['even', 'odd']).nullable(), date: z.string(), days_left: z.number() }))
      .describe('Next last day to pay without penalty. Two dates when the plate decides and was not given.'),
  }),
  insurance: z
    .array(
      z.object({
        bonus_class: z.number().nullable().describe('Null for a motorcycle'),
        percent: z.number().describe('Of the official price'),
        before_tax: z.number(),
        total: z.number().describe('Dinars for a whole year, taxes included'),
      }),
    )
    .describe('Compulsory cover only: damage and injuries to others. The state sets its price, so it is the same at every insurer. Empty when no official price applies.'),
  inspection: z.object({
    price: z.number().describe('Dinars, by appointment'),
    second_visit: z.number().describe('If the vehicle fails and comes back after the free period of 2 working days'),
    next: z
      .object({ date: z.string(), days_left: z.number().describe('Negative when it is late'), every_years: z.number().describe('From that inspection on') })
      .nullable()
      .describe('Null when first_registered was not given, or for a leased or rental car'),
  }),
  transfer: z
    .object({ total: z.number(), registration: z.number(), older_car_tax: z.number(), identification: z.number().describe('Certificate of the inspection centre, needed for the file') })
    .nullable()
    .describe('What the new owner pays if the car is sold used today (mutation of the carte grise), in dinars, on top of the price. Null without cv and first_registered, or for a leased or rental car'),
  ...provenance,
});

const addYears = (date: string, years: number) => {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCFullYear(day.getUTCFullYear() + years);
  return day.toISOString().slice(0, 10);
};

/** Private cars and motorcycles: after 4 years, then every 2 years, then every year from 10 years on. */
export function nextInspection(first: string, today: string, last?: string) {
  const old = addYears(first, 10);
  const step = (date: string) => (date >= old ? 1 : 2);
  let date = addYears(first, 4);
  if (last) date = [date, addYears(last, step(last))].sort()[1]!;
  else while (date < today) date = addYears(date, step(date));
  return { date, days_left: daysBetween(today, date), every_years: step(date) };
}

/** The next last day to pay the car tax, counted from today. */
export const vignetteDue = (rule: keyof typeof deadlines, today: string) => {
  const year = Number(today.slice(0, 4));
  return [year, year + 1].map((one) => `${one}-${deadlines[rule]}`).find((one) => one >= today)!;
};

export function checkCarDates(today: string, first?: string, last?: string) {
  if (last && !first) throw new ToolError('Give first_registered too: how often a vehicle is inspected depends on its age. Ask the user for the "première mise en circulation" on the carte grise.');
  if (first && first > today) throw new ToolError('first_registered is in the future.');
  if (last && (last > today || last < first!)) throw new ToolError('last_inspection must be between first_registered and today.');
}

export function transferCost(cv: number, first: string, today: string) {
  const registration = 145 + 15 * Math.max(0, cv - 5);
  const age = today > addYears(first, 10) ? 100 : today > addYears(first, 4) ? 50 : 0;
  const older_car_tax = age && age + (cv > 9 ? 100 : cv > 6 ? 50 : 0);
  return { total: registration + older_car_tax + identification, registration, older_car_tax, identification };
}

export function carTax({ cv, fuel, motorcycle, company }: z.output<typeof input>) {
  if (motorcycle ? cv !== undefined : cv === undefined) throw new ToolError('Give cv for a car, or motorcycle for a motorcycle. For a car, ask the user for the "puissance fiscale" on the carte grise.');
  const base = motorcycle ? bikes[motorcycle] : cars.find(([upTo]) => cv! <= upTo)![1];
  const lines: { item: (typeof items)[number]; dinars: number }[] = [
    { item: 'circulation', dinars: base * (fuel === 'electric' ? 0.5 : 1) * (company ? 2 : 1) },
  ];
  if (!motorcycle && (fuel === 'diesel' || fuel === 'lpg')) lines.push({ item: fuel, dinars: extra[fuel][cv! < 9 ? 0 : 1]! });
  return { total: lines.reduce((sum, { dinars }) => sum + dinars, 0), lines };
}

const round = (value: number) => Math.round(value * 1000) / 1000;

export function insurance({ cv, motorcycle, company, bonus_class }: z.output<typeof input>) {
  if (company) return [];
  const price = motorcycle ? (motorcycle === 'over_125cc' ? 168 : 62) : premiums.find(([upTo]) => cv! <= upTo)![1];
  return (motorcycle ? [null] : bonus_class ? [bonus_class] : [1, 4, 8]).map((one) => {
    const percent = one === null ? 100 : percents[one - 1]!;
    const before_tax = round((price * percent) / 100);
    return { bonus_class: one, percent, before_tax, total: round(before_tax + insuranceTax(before_tax)) };
  });
}

export function registerCar(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_car_costs',
    {
      title: 'Car tax, compulsory insurance, inspection and transfer in Tunisia',
      description:
        'What a car or a motorcycle costs each year in Tunisia: the car tax (vignette, taxe de circulation, معلوم الجولان) with its last day to pay, and the official price of the compulsory insurance (RC, au tiers) by bonus-malus class, and the technical inspection (visite technique, الفحص الفني): price and next date, and what it costs to put a used car in your name. ' +
        'For questions like "9addech el vignette mta3 karhba 5 chevaux mazout?", "وقتاش آخر أجل للفينيات؟", "visite technique win w b9addech?" or "combien coûte l’assurance au tiers d’une 5 CV pour un nouveau conducteur ?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (asked) => {
      const { plate, motorcycle, company, leasing, first_registered, last_inspection } = asked;
      const today = tunisNow(deps.now()).date;
      checkCarDates(today, first_registered, last_inspection);
      const next = (rule: keyof typeof deadlines, of: 'even' | 'odd' | null) => {
        const date = vignetteDue(rule, today);
        return { plate: of, date, days_left: daysBetween(today, date) };
      };
      const due = leasing ? [next('leasing', null)] : company ? [next('company', null)] : motorcycle ? [next('odd', null)] : (plate ? [plate] : (['even', 'odd'] as const)).map((one) => next(one, one));
      const structuredContent = {
        vignette: { ...carTax(asked), due },
        insurance: insurance(asked),
        inspection: { price: inspectionPrice, second_visit: secondVisit, next: first_registered && !leasing ? nextInspection(first_registered, today, last_inspection) : null },
        transfer: asked.cv && first_registered && !leasing ? transferCost(asked.cv, first_registered, today) : null,
        source: { name: 'Ministry of Finance, texts on taxes 2026', url, licence: 'No reuse terms found; rules reused as facts' },
        freshness: 'calculated' as const,
        notes: [
          'Vignette: amounts of the official 2026 texts. We found no change to them in the finance law for 2027, and no official 2027 price list yet.',
          'Payment for a year opens in early January, at a tax office (recette des finances) or on https://taxe-circulation.finances.gov.tn, as the press reports. When the last day is a weekend day or a holiday, it moves to the next working day.',
          'If the tax for the current year was not paid by its own last day, it is already late and penalties are added. This tool does not calculate them.',
          'A new car pays one twelfth of the year for each month left, the first month included.',
          ...(motorcycle ? [] : ['A sports car pays the highest price, 2100 dinars, whatever its power. Taxis, louages and goods vehicles that carry over 300 kg do not pay.']),
          ...(company
            ? ['Insurance is left out: we only have the official price for personal use.']
            : [
                'Insurance: official price of circular 1/2017 of the Ministry of Finance (https://www.cga.gov.tn/index.php?id=117) for personal use. Insurers asked for 15 % more in April 2025; we found no sign that it was accepted. Taxis, rental cars and goods vehicles pay other prices.',
                'Insurance: only the compulsory part. Theft, fire, glass, assistance or full cover cost extra, and each insurer sets those prices. We have no official figure for them, so do not guess: suggest asking for several quotes. An insurer cannot refuse the compulsory part for good: the Bureau central de tarification then sets the price.',
                ...(motorcycle ? [] : ['Bonus-malus: one class down after 2 years with no accident at fault, one class up for each accident with damage only, two or three for injuries.']),
              ]),
          'Inspection: for private cars and motorcycles, 4 years after the first registration, then every 2 years, then every year from 10 years on. Taxis, louages, goods vehicles and rental cars go more often. If the vehicle fails, one return within 2 working days is free. Booking is on https://www.attt.com.tn.',
          ...(first_registered && !last_inspection && !leasing ? ['Inspection: the next date supposes that the earlier ones were done on time. The date on the last certificate is the one that counts.'] : []),
          ...(leasing ? ['Inspection: no date is given, because a rental car follows other rules (after 1 year, then every 6 months). A car on leasing used as a private car follows the rules above.'] : []),
          ...(asked.cv && first_registered && !leasing ? ['Transfer: for a private car. For the papers to bring, call tunisia_paperwork with used_car.'] : []),
          ...(asked.fuel === 'electric' ? ['Inspection: the agency mentions a 50 % cut on some fees for electric cars. We could not confirm whether it covers the inspection.'] : []),
          ...(company && leasing ? ['A leased vehicle run by a person under their own name does not pay the double price of companies.'] : []),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
