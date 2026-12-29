import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { addDays, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';

// The rules of decree 2024-370 of 19 June 2024 for Tunisians living abroad, as Tunisian customs explain them on their site.
// Read on 29 December 2026. The finance law for 2027 (n° 2026-22, JORT n° 118) has no article on Tunisians abroad.
// To update: read the pages again, change the rules below, then `read`.
const read = '2026-12-29';
const site = 'https://www.douane.gov.tn/';
const pages = { gifts: 'retour-provisoire/', household: 'retour-definitif/', car: 'retour-definitif/', visit_car: 'admission-temporaire/', cash: 'devises-et-change/', limits: 'tabac-et-boissons-alcoolisees/' } as const;
export const topics = ['gifts', 'car', 'household', 'visit_car', 'cash', 'limits'] as const;
export const engines = ['petrol', 'diesel', 'electric', 'motorbike'] as const;
export const ruleIds = ['tunisian', 'age', 'years_abroad', 'days_in_tunisia', 'value', 'not_used_before', 'last_entry', 'vehicle_age', 'weight', 'own_property'] as const;
type RuleId = (typeof ruleIds)[number];

const most = { gifts: 5000, household: 50_000 } as const;
const stay = 183;

export const input = z.object({
  topic: z.enum(topics).describe(
    'gifts: belongings and presents brought on a visit. car: bringing a car or motorbike to keep it, the "FCR". household: furniture and appliances on a final return. ' +
      'visit_car: driving a foreign car during a stay. cash: money carried in or out. limits: tobacco, alcohol, medicines, what is forbidden or needs a permit',
  ),
  years_abroad: z.number().min(0).max(80).optional().describe('Years lived abroad without a break, up to the last entry into Tunisia'),
  days_in_tunisia: z.number().int().min(0).max(366).optional().describe('Days spent in Tunisia in any 365 days of that time: the highest count'),
  age: z.number().int().min(0).max(120).optional().describe('Age of the person at the last entry'),
  value: z.number().min(0).max(10_000_000).optional().describe('gifts: worth of all things brought this calendar year. household: worth of all things. cash: the money carried. Always in dinars'),
  last_entry: isoDate.optional().describe('Date of the last entry into Tunisia, as stamped in the passport'),
  first_registration: isoDate.optional().describe('car: date the vehicle was first put on the road'),
  arrival: isoDate.optional().describe('car, visit_car: the day the vehicle enters Tunisia. Today if left out'),
  engine: z.enum(engines).optional().describe('car. A hybrid counts as its fuel engine'),
  cc: z.number().int().min(50).max(10_000).optional().describe('car: engine size in cm³. "2.0" is about 2000'),
  last_benefit: isoDate.optional().describe('car: date of the last vehicle brought under this scheme, if there was one'),
});
const output = z.object({
  topic: z.enum(topics),
  result: z.enum(['rules_met', 'rule_not_met', 'more_needed', 'information']).describe('rules_met: every rule we could check is met, but customs decide. more_needed: ask the user for what is unknown'),
  checks: z.array(z.object({ rule: z.enum(ruleIds), needs: z.string(), met: z.boolean().nullable().describe('null: the user did not say') })),
  tax_free_up_to: z.number().nullable().describe('Dinars'),
  above_it: z.number().nullable().describe('Dinars over the tax-free amount'),
  choices: z.array(z.object({ choice: z.enum(['total', 'partial']), pay_percent: z.number().nullable().describe('Share of the normal duties and taxes to pay. null: depends on the engine'), plate: z.string(), can_sell: z.boolean() })).describe('car only'),
  dates: z.array(z.object({ what: z.enum(['finish_by', 'vehicle_too_old_after', 'again_from', 'permit_until', 'permit_longest']), date: z.string() })),
  cash: z.object({ declare_from: z.number(), must_declare: z.boolean().nullable(), declare_to_take_back_over: z.number(), take_back_most: z.number(), declaration_months: z.number() }).nullable().describe('Dinars, or their worth in another currency'),
  allowed: z.object({ cigarettes: z.number(), cigarillos: z.number(), cigars: z.number(), tombac_grams: z.number(), alcohol_under_25_litres: z.number(), alcohol_over_25_litres: z.number() }).nullable(),
  papers: z.array(z.string()),
  read: z.string().describe('The day the customs pages were read'),
  ...provenance,
});
export type CustomsAnswer = z.infer<typeof output>;

/** The same day some months or years on, or the last day of that month. */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(year, month - 1 + months + 1, 0));
  return `${last.toISOString().slice(0, 8)}${String(Math.min(day, last.getUTCDate())).padStart(2, '0')}`;
}

type Ask = z.infer<typeof input>;
const test = <T>(value: T | undefined, rule: (value: T) => boolean) => (value === undefined ? null : rule(value));

export function customs(ask: Ask, today: string): CustomsAnswer {
  const { topic } = ask;
  const vehicle = topic === 'car' || topic === 'visit_car';
  for (const [name, fits] of [['value', topic === 'gifts' || topic === 'household' || topic === 'cash'], ['first_registration', topic === 'car'], ['engine', topic === 'car'], ['cc', topic === 'car'], ['last_benefit', topic === 'car'], ['arrival', vehicle]] as const)
    if (ask[name] !== undefined && !fits) throw new ToolError(`"${name}" does not belong to the topic "${topic}". Leave it out, or ask about another topic.`);
  for (const name of ['last_entry', 'last_benefit'] as const) if (ask[name] !== undefined && ask[name] > today) throw new ToolError(`"${name}" is in the future. Ask the user for the right date.`);
  if (ask.first_registration && ask.first_registration > (ask.arrival ?? today)) throw new ToolError('The vehicle cannot enter before it was first registered. Ask the user for the right dates.');

  const arrival = ask.arrival ?? today;
  const checks: CustomsAnswer['checks'] = [];
  const check = (rule: RuleId, needs: string, met: boolean | null) => checks.push({ rule, needs, met });
  const dates: CustomsAnswer['dates'] = [];
  const papers: string[] = [];
  const notes: string[] = [];
  const choices: CustomsAnswer['choices'] = [];

  if (topic === 'gifts' || topic === 'household' || vehicle) {
    const years = topic === 'car' ? 2 : 1;
    if (topic !== 'visit_car') check('tunisian', 'Tunisian nationality.', null);
    if (topic === 'car' || topic === 'household') check('age', topic === 'car' ? '18 or older at the last return to Tunisia.' : '18 or older on the day of the request.', test(ask.age, (age) => age >= 18));
    check('years_abroad', `Lived abroad for at least ${years === 2 ? 'two years' : 'one year'} just before the last entry.`, test(ask.years_abroad, (lived) => lived >= years));
    check('days_in_tunisia', `Not more than ${stay} days in Tunisia in ${years === 2 ? 'each' : 'that'} period of 365 days.`, test(ask.days_in_tunisia, (days) => days <= stay));
  }
  if (topic === 'gifts') check('value', 'Worth 5,000 dinars at most in one calendar year, over one or more trips.', test(ask.value, (value) => value <= most.gifts));
  if (topic === 'household') {
    check('value', 'Worth 50,000 dinars at most.', test(ask.value, (value) => value <= most.household));
    check('not_used_before', 'Neither the person nor the husband or wife has used it before.', null);
  }
  if (topic === 'household' || topic === 'car') {
    const by = ask.last_entry && addMonths(ask.last_entry, 24);
    check('last_entry', 'Brought in, or bought in Tunisia, within two years of the last entry.', by ? (topic === 'car' ? arrival : today) <= by : null);
    if (by) dates.push({ what: 'finish_by', date: by });
    check('own_property', 'It belongs to the person who asks.', null);
  }
  if (topic === 'car') {
    const old = ask.first_registration && addMonths(ask.first_registration, 60);
    check('vehicle_age', 'Five years old at most when it enters Tunisia, counted from its first registration.', old ? arrival <= old : null);
    if (old) dates.push({ what: 'vehicle_too_old_after', date: old });
    check('weight', '3.5 tonnes at most, fully loaded.', null);
    const again = ask.last_benefit && addMonths(ask.last_benefit, 120);
    check('not_used_before', 'Not used for a vehicle in the last ten years.', again ? arrival >= again : null);
    if (again) dates.push({ what: 'again_from', date: again });
    const share = ask.engine === 'electric' || ask.engine === 'motorbike' ? 25 : ask.engine && ask.cc ? (ask.cc > (ask.engine === 'petrol' ? 2000 : 2500) ? 30 : 25) : null;
    choices.push({ choice: 'total', pay_percent: 0, plate: 'RS', can_sell: false }, { choice: 'partial', pay_percent: share, plate: ask.engine === 'motorbike' ? 'moto (normal series)' : 'Tunisie (normal series)', can_sell: true });
    papers.push(
      'Copy of the national identity card', 'Birth certificate less than three months old', 'Copy of the vehicle’s registration, with a sale contract legalised at the consulate if it is still in the seller’s name',
      'Purchase invoice if the vehicle is new (six months or less)', 'Identification certificate of the vehicle from the ATTT (annexe V), less than one month old', 'Copy of the driving permit given at the border (diptyque)',
      'Tax office certificate that the right was not used for a locally made vehicle', 'Partial choice: proof that the duties are paid with foreign currency changed in Tunisia or from a convertible account',
    );
    notes.push(
      `Partial choice: ${share === null ? '25 % of the normal duties and taxes up to 2000 cm³ (petrol) or 2500 cm³ (diesel), and for electric cars and motorbikes; 30 % above. Ask for the engine and its size.' : `${share} % of the normal duties and taxes.`} We do not know that amount in dinars: customs have an estimator on their home page. Never guess it.`,
      'An RS vehicle cannot be sold without customs. It may be driven by its owner, the husband or wife, or anyone while one of the two is on board. Parents, children, brothers and sisters need a permit from customs.',
      'Giving the right up after more than a year does not give it back: the ten years still count.',
    );
  }
  if (topic === 'gifts') {
    papers.push('Tunisian passport with the entry stamp, and the old passport if the present one is new', 'Detailed list of the things, on the customs form', 'Purchase invoices');
    notes.push('The 5,000 dinars run from 1 January to 31 December. What is not used is lost. Goods to sell are never covered.', 'The customs page on postal parcels still speaks of 2,000 dinars a year. We could not settle that for parcels: ask customs before sending one.');
  }
  if (topic === 'household') {
    papers.push('Form 6.3.41, from the customs office', 'Two tax stamps of 5 dinars', 'Copies of the identity cards of both husband and wife', 'Birth certificate', 'Copy of all 32 pages of the passport, of the old one, and of a foreign one', 'Detailed list of the things, on the customs form');
    notes.push('Boats, aircraft, raw materials, tobacco, alcohol and goods to sell are not covered.');
  }
  if (topic === 'visit_car') {
    dates.push({ what: 'permit_until', date: addMonths(arrival, 3) }, { what: 'permit_longest', date: addMonths(arrival, 12) });
    papers.push('Registration or purchase contract of the vehicle', 'If it belongs to someone else: their written authorisation, with a legalised signature');
    notes.push('The first permit lasts 3 months. It can be renewed three times for 3 months at the customs office chosen at the border, before it ends. The first renewal means paying the vignette and putting on special plates.', 'The driver cannot leave Tunisia without settling the vehicle: take it out again, leave it in customs storage, or pay the duties.', 'The days are counted from the day given. The date on the permit decides.');
  }
  if (topic === 'cash')
    notes.push('Tunisian dinars may not be carried in or out.', 'Limits are in dinars: convert the user’s money with tunisia_exchange_rate first, and declare if it is close.', 'The declaration to take money back is for people who live abroad. It serves for one trip. More than the limit goes out through a bank. There is an online form on the customs site.');
  if (topic === 'limits')
    notes.push(
      'Forbidden: Tunisian dinars, drugs, weapons other than authorised hunting guns, palm trees and parts of them, dogs of the breeds pit-bull, rottweiler, tosa, mastiff and boerbull, and anything against public safety or morals.',
      'Need a permit: phones and satellite receivers (telecom centre CERT), plants and animals (Ministry of Agriculture), hunting guns (Ministry of the Interior), measuring instruments, used engines and spare parts. The page does not say if one phone in your pocket counts.',
      'Medicines: for personal use, enough for the stay, with a doctor’s certificate or prescription. A pet needs a health certificate.',
    );
  if (topic !== 'cash' && topic !== 'limits') notes.push(`A rule with "met": null was not checked: ask the user about it.`, 'These are the published rules. Customs decide on each case.');

  const asked = checks.filter(({ rule }) => !['tunisian', 'own_property', 'weight', 'not_used_before'].includes(rule));
  const over = topic === 'gifts' || topic === 'household' ? test(ask.value, (value) => value > most[topic]) : null;
  if (over) notes.unshift('Only the part above the tax-free amount is in question here, but the pages do not say how it is taxed: ask customs.');
  return {
    topic,
    result: !checks.length ? 'information' : checks.some(({ met }) => met === false) ? 'rule_not_met' : asked.every(({ met }) => met) ? 'rules_met' : 'more_needed',
    checks,
    tax_free_up_to: topic === 'gifts' || topic === 'household' ? most[topic] : null,
    above_it: over ? ask.value! - most[topic as 'gifts'] : over === false ? 0 : null,
    choices,
    dates,
    cash: topic === 'cash' ? { declare_from: 20_000, must_declare: test(ask.value, (value) => value >= 20_000), declare_to_take_back_over: 5000, take_back_most: 30_000, declaration_months: 3 } : null,
    allowed: topic === 'limits' ? { cigarettes: 200, cigarillos: 100, cigars: 50, tombac_grams: 500, alcohol_under_25_litres: 2, alcohol_over_25_litres: 1 } : null,
    papers,
    read,
    source: { name: 'Tunisian Customs (Douane Tunisienne)', url: site + pages[topic], licence: 'Public information of the administration; reused as facts with its source' },
    freshness: 'published',
    notes: [...(today > addDays(read, 365) ? ['These rules were read more than a year ago: check the page first.'] : []), ...notes],
  };
}

export function registerCustoms(server: McpServer, { now }: Pick<Deps, 'now'>) {
  server.registerTool(
    'tunisia_customs',
    {
      title: 'Tunisian customs for Tunisians abroad',
      description:
        'What a Tunisian living abroad can bring to Tunisia: gifts and belongings, a car or motorbike under the FCR, furniture on a final return, a foreign car during a visit, cash, tobacco and alcohol. Checks the published rules against what the user says. ' +
        'For questions like "najjem njib karhba FCR?", "كم قيمة الهدايا المعفاة من الديوانة؟" or "Combien d’argent dois-je déclarer ?". ' +
        'It does not work out the duties on a car in dinars.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (ask) => {
      const structuredContent = customs(ask, tunisNow(now()).date);
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
