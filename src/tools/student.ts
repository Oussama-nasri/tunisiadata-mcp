import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { daysBetween, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { kilometres as straight, point, regionOf } from './places.ts';
import { kilometres, regions } from './university.ts';

// Read on 29 December 2026. The offices' own sites (ooun.rnu.tn, oouc.rnu.tn, oous.rnu.tn) refused our connection.
// - amounts of scholarships and loans, deductions, housing and meals: tawjih.tn, the site of two school guidance counsellors
// - scholarship per month, limit of 6656 D, 80% rule: the northern office's director on the Radio Nationale, December 2026
// - deadlines: notice of the northern office, on the Radio Nationale, August 2026
const url = 'https://tawjih.tn/ori_univ/serv_univ/bourses/';
export const levels = ['licence', 'later_years', 'master_1', 'master_2', 'phd'] as const;
type Level = (typeof levels)[number];
/** Per month, per year, per year for a student who repeats (once), and the loan per year. In dinars. */
export const amounts: Record<Level, [month: number, year: number, repeating: number | null, loan: number | null]> = {
  licence: [120, 1320, 960, 600], later_years: [160, 1760, 1280, 800], master_1: [160, 1760, 1280, 1000], master_2: [200, 2200, null, 1400], phd: [250, 3000, null, null],
};
/** The minimum wage for a year: 12 × 554.736 D since 2026, said by the office in December. The notices of August still had the year before. */
export const limit = { now: 6656, notice: 6339.84 };
const deduct = { student: 100, sibling: 50, disabled: 100, kilometre: 1 };
const offices = {
  north: { name: 'Office des œuvres universitaires pour le Nord', name_ar: 'ديوان الخدمات الجامعية للشمال', website: 'https://www.ooun.rnu.tn', phone: '71 782 489', regions: ['Tunis', 'Nabeul', 'Bizerte', 'Béja', 'Jendouba', 'Zaghouan', 'Le Kef', 'Siliana'] },
  centre: { name: 'Office des œuvres universitaires pour le Centre', name_ar: 'ديوان الخدمات الجامعية للوسط', website: 'https://oouc.rnu.tn', phone: '73 275 891', regions: ['Sousse', 'Monastir', 'Mahdia', 'Kairouan', 'Kasserine', 'Sidi Bouzid'] },
  south: { name: 'Office des œuvres universitaires pour le Sud', name_ar: 'ديوان الخدمات الجامعية للجنوب', website: 'https://oous.rnu.tn', phone: '74 243 614', regions: ['Sfax', 'Gabès', 'Gafsa', 'Tozeur', 'Kébili', 'Médenine', 'Tataouine'] },
};
export const officeOf = (region: string) => (Object.keys(offices) as (keyof typeof offices)[]).find((id) => offices[id].regions.includes(region))!;
const yearEnds = '2027-08-31';

const count = z.number().int().min(0).max(20);
export const input = z.object({
  year_of_study: z.enum(levels).optional().describe('licence: the first three years after the bac. later_years: the next three, as in medicine or engineering'),
  income: z.number().min(0).max(1_000_000).optional().describe('Net income of both parents for the whole of last year, in dinars, as on their tax declaration'),
  students: count.min(1).default(1).describe('Students in the family, this one included'),
  siblings: count.default(0).describe('Brothers and sisters under 21 who depend on the parents and are not students'),
  disabled: count.default(0).describe('Family members with a disability'),
  home: z.string().trim().min(2).max(80).optional().describe('Town or governorate where the parents live'),
  study: z.string().trim().min(2).max(80).optional().describe('Town or governorate of the university institution'),
  age: z.number().int().min(15).max(80).optional().describe('Age of the student, for public housing'),
});
const money = z.number();
const output = z.object({
  scholarships: z.array(z.object({
    year_of_study: z.enum(levels), per_month: money, per_year: money,
    per_year_if_repeating: money.nullable().describe('80%, once only, with an average of at least 8/20 or 40 credits. null: no amount found'),
    loan_per_year: money.nullable().describe('Student loan of the office, paid back after the studies. null: none'),
  })).describe('In dinars. One line when `year_of_study` was given, else all'),
  welcome_grant: money.describe('Paid once, to first-year students who have the scholarship, while funds last'),
  income_check: z.object({
    income: money, deductions: money, counted: money.describe('Income minus deductions'), kilometres: z.number().nullable().describe('Between the two governorates, 1 D each. null: a place is missing, so nothing was deducted for it'),
    limit: money, limit_in_notice: money,
    result: z.enum(['under', 'between', 'over']).describe('under: below both limits. between: over the limit printed in the August notice, but under the one the office gave in December. over: above both'),
  }).nullable().describe('Only when `income` was given'),
  apply: z.object({ online_until: z.string(), post_until: z.string().describe('Last day to send the file, by registered mail'), days_left: z.number().describe('To apply online. Below 0: closed') }).nullable().describe('null: the dates of this office were not found'),
  housing: z.object({
    per_month: money, max_age: z.number(), min_kilometres: z.number(), years: z.object({ men: z.number(), women: z.number() }),
    age_ok: z.boolean().nullable(), far_enough: z.boolean().nullable().describe('null: not known, or too close to 30 km to tell'),
  }).describe('A bed in a public student residence (foyer)'),
  meals: z.object({ meal: money, snack: money }).describe('At a university restaurant, open to all students of public institutions'),
  office: z.object({ id: z.enum(['north', 'centre', 'south']), name: z.string(), name_ar: z.string(), website: z.string(), phone: z.string().describe('From a list of 2017: it may have changed') }).nullable().describe('The office in charge, by place of study'),
  ...provenance,
});

const place = (text: string) => {
  const region = regionOf(text);
  if (!region) throw new ToolError(`"${text}" was not found in one governorate. Ask in which governorate it is, and call again with the name of that governorate.`);
  return region;
};
const at = (text: string) => { try { return point(text); } catch { return undefined; } };

export function registerStudent(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_student_life',
    {
      title: 'Scholarship, housing and meals for students in Tunisia',
      description:
        'Money and services for students of public universities in Tunisia: the amount of the scholarship (bourse, منحة) and of the loan, whether the family income is under the limit, the last day to apply, the rules and price of public student housing (foyer, مبيت), and the price of the university restaurant. ' +
        'For questions like "9adeh el bourse?", "نستحق منحة جامعية؟", "ai-je droit au foyer ?" or "9adeh el makla fil resto U?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ year_of_study, income, students, siblings, disabled, home, study, age }) => {
      const today = tunisNow(deps.now()).date;
      if (today > yearEnds) throw new ToolError('Only the year 2026-2027 is on record. Amounts, limits and dates change: do not guess them. Send the student to the office of their region: ooun.rnu.tn (north), oouc.rnu.tn (centre) or oous.rnu.tn (south).');
      const from = home && place(home);
      const to = study && place(study);
      const road = from && to ? kilometres(regions.indexOf(from), regions.indexOf(to)) : null;
      const office = to ? officeOf(to) : null;

      let income_check: z.infer<typeof output>['income_check'] = null;
      if (income !== undefined) {
        const deductions = students * deduct.student + siblings * deduct.sibling + disabled * deduct.disabled + (road ?? 0) * deduct.kilometre;
        const counted = Math.max(0, Math.round((income - deductions) * 1000) / 1000);
        income_check = { income, deductions, counted, kilometres: road, limit: limit.now, limit_in_notice: limit.notice, result: counted <= limit.notice ? 'under' : counted <= limit.now ? 'between' : 'over' };
      }

      const [a, b] = [home && at(home), study && at(study)];
      const apart = a && b ? straight(a, b) : null;
      const online_until = year_of_study === 'phd' ? '2027-05-15' : '2026-12-31';
      const structuredContent = {
        scholarships: (year_of_study ? [year_of_study] : levels).map((id) => { const [per_month, per_year, per_year_if_repeating, loan_per_year] = amounts[id]; return { year_of_study: id, per_month, per_year, per_year_if_repeating, loan_per_year }; }),
        welcome_grant: 500,
        income_check,
        apply: office === 'north' ? { online_until, post_until: year_of_study === 'phd' ? '2027-05-31' : '2027-01-15', days_left: daysBetween(today, online_until) } : null,
        // In a straight line. By road it is longer, so 30 km or more is sure; well below is not.
        housing: { per_month: 10, max_age: 26, min_kilometres: 30, years: { men: 1, women: 2 }, age_ok: age === undefined ? null : age <= 26, far_enough: apart === null ? null : apart >= 30 ? true : apart < 15 ? false : null },
        meals: { meal: 0.2, snack: 0.5 },
        office: office && { id: office, name: offices[office].name, name_ar: offices[office].name_ar, website: offices[office].website, phone: offices[office].phone },
        source: { name: 'tawjih.tn, and the northern student services office (OOUN) on the Radio Nationale', url, licence: 'No reuse terms found; official amounts and dates reused as facts with their source' },
        freshness: 'published' as const,
        notes: [
          'An estimate: only the office decides, on the full file. The student must be enrolled in a public institution and have no paid work and no other grant.',
          'Safety: apply only on the office’s own site, whose address ends in .rnu.tn. No office asks for the PIN of a card or for a code received by SMS: a page that does is a scam.',
          ...(office === 'north' ? [] : ['The dates found are those of the northern office only: apply online by 31 December 2026 and send the file by 15 January 2027 (doctoral students: 15 and 31 May 2027). The centre and the south may have others: the student has to check there.']),
          ...(income_check?.result === 'between' ? [`Two limits were published: ${limit.notice} D in the notices of August 2026, and ${limit.now} D by an office director in December 2026. This family is between the two: advise to apply.`] : []),
          ...(income_check && income_check.result !== 'under' ? ['On 10 December 2026 a student union said the ministry agreed to raise the limit to about 10,000 D. No official text was found: do not present it as a rule, but it can be worth asking the office before the last day.'] : []),
          ...(income_check && road === null ? ['With the home and the place of study, 1 D per kilometre between the two governorates is also deducted.'] : []),
          'Children of staff of the education ministries have scholarships and loans of their own. Master’s students over the limit can ask for the loan. Others can ask their parents’ social security fund (CNSS or CNRPS) for a loan.',
          'Housing: the normal requests for this year closed in autumn. After the normal years, a bed is given only if some are left. Students with a severe disability or in state care keep it for all their studies.',
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
