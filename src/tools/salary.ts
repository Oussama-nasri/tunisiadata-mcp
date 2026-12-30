import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance, ToolError, tunisNow, type Deps } from '../core.ts';

// Rules, and where each one was read:
// - tax bands, 10 % work expenses up to 2,000 dinars, family deductions: income tax code, articles 44, 26 and 40
//   https://jibaya.tn/wp-content/uploads/2025/07/code-IS-et-IRPP-francais-1.pdf
//   The finance law for 2027 (n° 2026-22, JORT n° 118 of 11 December 2026) leaves them as they are.
// - social security: 9.18 % (CNSS), plus 0.5 % for the job-loss fund (finance law for 2025, article 17)
// - solidarity contribution: 0.5 % until the end of 2026 (finance law for 2026, article 87), then 1 % again;
//   none up to 5,000 dinars of taxable income
// - minimum wage (SMIG): decree n° 2026-67 of 30 April 2026
const bands: [from: number, rate: number][] = [
  [5_000, 0.15], [10_000, 0.25], [20_000, 0.3], [30_000, 0.33], [40_000, 0.36], [50_000, 0.38], [70_000, 0.4],
];
const socialSecurity = 0.0968;
const years: Record<number, { solidarity: number; smig48: number; smig40: number }> = {
  2026: { solidarity: 0.005, smig48: 554.736, smig40: 470.251 },
  2027: { solidarity: 0.01, smig48: 582.4, smig40: 493.304 },
};
export const salaryYears = Object.keys(years).map(Number);

const count = (what: string) => z.number().int().min(0).max(20).default(0).describe(what);
export const input = z.object({
  gross_monthly: z.number().min(1).max(1_000_000).optional().describe('Gross monthly pay in dinars, before deductions. Leave out to use the full-time minimum wage (SMIG, 48 hours).'),
  head_of_family: z.boolean().default(false).describe('Whether this person is the head of the family for tax: a married man, a widowed parent, a divorced parent with custody, or a wife whose husband has no income. Ask if unclear.'),
  children: count('Dependent children under 20, not counting those in the next two fields'),
  students: count('Children under 25 in higher education without a grant'),
  disabled_children: count('Disabled children, of any age'),
  payments_per_year: z.number().int().min(12).max(16).default(12).describe('How many equal monthly payments a year: 13 with a 13th month'),
  year: z.number().int().optional().describe('2026 or 2027. The rates change on 1 January 2027. Leave out for the current year.'),
});

const money = z.number().describe('Dinars');
const output = z.object({
  year: z.number(),
  gross_monthly: money,
  net_monthly: money,
  monthly_deductions: z.object({ social_security: money, income_tax: money, solidarity_contribution: money }),
  yearly: z.object({ gross: money, social_security: money, work_expenses: money, family_deduction: money, taxable: money, income_tax: money, solidarity_contribution: money, net: money }),
  minimum_wage: z.object({ hours_48: money, hours_40: money }).describe('Gross monthly SMIG that year, by weekly hours'),
  ...provenance,
});

export const round = (value: number) => Math.round(value * 1000) / 1000; // a dinar has 1000 millimes

export function payslip(gross: number, payments: number, family: number, solidarityRate: number, socialRate = socialSecurity) {
  const yearlyGross = gross * payments;
  const social = yearlyGross * socialRate;
  const expenses = Math.min((yearlyGross - social) * 0.1, 2_000);
  // The code counts part of a dinar as a whole one. Rounding first keeps 5000.0000001 from becoming 5001.
  const taxable = Math.ceil(round(Math.max(0, yearlyGross - social - expenses - family)));
  const tax = bands.reduce((sum, [from, rate], i) => sum + Math.max(0, Math.min(taxable, bands[i + 1]?.[0] ?? Infinity) - from) * rate, 0);
  const solidarity = taxable > 5_000 ? taxable * solidarityRate : 0;
  return { gross: yearlyGross, social, expenses, family, taxable, tax, solidarity, net: yearlyGross - social - tax - solidarity };
}

/** Article 40: 300 for the head of the family, then each child. Only four count, apart from disabled children. */
export function familyDeduction({ children, students, disabled_children }: { children: number; students: number; disabled_children: number }) {
  const inStudies = Math.min(students, 4);
  return 300 + inStudies * 1_000 + Math.min(children, 4 - inStudies) * 100 + disabled_children * 2_000;
}

export function registerSalary(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_net_salary',
    {
      title: 'Net salary in Tunisia',
      description:
        'Take-home pay from a gross salary in the Tunisian private sector: social security (CNSS), income tax (IRPP) and the solidarity contribution (CSS). Also gives the minimum wage (SMIG). ' +
        'For questions like "3andi 2000 brut, 9addech yjini net?", "قداش السميڨ؟" or "combien je touche en net avec 1800 brut, marié, deux enfants ?". ' +
        'It starts from the gross: if the user only knows the net, ask for the gross.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ gross_monthly, head_of_family, payments_per_year, year = Number(tunisNow(deps.now()).date.slice(0, 4)), ...kids }) => {
      const rules = years[year];
      if (!rules) throw new ToolError(`This tool has the rules for ${salaryYears.join(' and ')}, not ${year}. Say so; do not guess the rates.`);
      const gross = gross_monthly ?? rules.smig48;
      const slip = payslip(gross, payments_per_year, head_of_family ? familyDeduction(kids) : 0, rules.solidarity);
      const month = (value: number) => round(value / payments_per_year);

      const notes = ['An estimate for a private-sector employee under CNSS. It leaves out untaxed allowances, company insurance, loans and other personal deductions, so a payslip can differ. Civil servants (CNRPS) pay other rates: for a public job, use tunisia_job_salary.'];
      if (!head_of_family && kids.children + kids.students + kids.disabled_children > 0) notes.push('The children were not counted: only the head of the family gets that deduction. Ask whether that is this person.');
      if (kids.children + kids.students > 4) notes.push('Only four children count, apart from disabled children.');
      if (year === 2026) notes.push('From 1 January 2027 the solidarity contribution goes from 0.5 % to 1 %, so the same gross gives slightly less.');
      if (gross_monthly === undefined) notes.push('No gross was given, so this uses the full-time minimum wage.');

      const structuredContent = {
        year,
        gross_monthly: round(gross),
        net_monthly: month(slip.net),
        monthly_deductions: { social_security: month(slip.social), income_tax: month(slip.tax), solidarity_contribution: month(slip.solidarity) },
        yearly: {
          gross: round(slip.gross), social_security: round(slip.social), work_expenses: round(slip.expenses), family_deduction: slip.family,
          taxable: slip.taxable, income_tax: round(slip.tax), solidarity_contribution: round(slip.solidarity), net: round(slip.net),
        },
        minimum_wage: { hours_48: rules.smig48, hours_40: rules.smig40 },
        source: {
          name: 'Tunisian income tax code, finance laws for 2025 to 2027 and decree 2026-67',
          url: 'https://www.finances.gov.tn/fr/loi_finance',
          licence: 'Public legal texts',
        },
        freshness: 'calculated' as const,
        notes,
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
