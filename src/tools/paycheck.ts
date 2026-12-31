import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { key } from '../text.ts';
import { findJob, isPublicOnly, jobNames, jobYears, minimumWage, solidarity, tablesOf, withRaises } from './jobs.ts';
import { payslip, round } from './salary.ts';

// Rules, and where each one was read. Labour Code: the copy of https://www.jurisitetunisie.com/tunisie/codes/ct/
// - minimum wage (SMIG): decree n° 2026-67 of 30 April 2026. 48 hours a week are 208 hours a month.
// - tables of the sectors and their raise of 5 % a year: see jobs.ts
// - what counts as pay, and that nobody may be paid under the decree or the agreement: articles 134, 134-2 and 134-3
// - hours: article 79 (48 a week, never under 40 for a full time) and 93 (60 with extra hours)
// - extra hours: article 90. Part time (70 % of the full time or less): article 94-2, law 96-62, as noted by OpenFisca Tunisia
// - payslip: article 143. A payslip taken without protest gives up nothing: article 145
// - one year to claim, counted from the end of the job: articles 147 and 148
// - labour courts (conseil de prud’hommes): article 183. Labour inspectors write up breaches: article 177
const code = 'https://www.jurisitetunisie.com/tunisie/codes/ct/menu.html';
const farmDay: Record<number, number> = { 2026: 21.336, 2027: 22.4, 2028: 23.52 }; // SMAG, decree n° 2026-66

export const input = z.strictObject({
  pay: z.number().positive().max(100_000).describe('Dinars before overtime, 13th month and refunds of costs. By the month: everything else on the payslip added up, allowances included'),
  per: z.enum(['month', 'hour']).default('month').describe('hour: `pay` is an hourly rate'),
  pay_is: z.enum(['gross', 'net']).default('gross').describe('gross: before deductions, on the payslip ("brut"). Many people only know the net, what they receive: ask, never guess. A net makes the answer approximate'),
  base: z.number().positive().max(100_000).optional().describe('Gross base pay a month ("salaire de base", first line of the payslip), if known. The sector table fixes the base, so this makes the check much better'),
  hours: z.number().min(1).max(84).optional().describe('Hours of work a week. Ask for it: the minimum depends on it. Leave out only if the user does not know'),
  job: z.string().trim().min(2).max(100).optional().describe('The job in any language: waiter, caissière, عامل بناء. Leave out to compare with the minimum wage only'),
  level: z.string().trim().min(1).max(100).optional().describe('The level written on the contract or payslip: "catégorie 4", "échelle 2", "ouvrier qualifié". Never guess it. Without it every level of the job is compared'),
  year: z.number().int().optional().describe('2026, 2027 or 2028. Leave out for the current year'),
});
const money = z.number().describe('Dinars gross a month');
const verdicts = ['under_minimum_wage', 'depends_on_hours', 'under_table', 'depends_on_level', 'depends_on_years', 'reaches_table', 'reaches_minimum_wage'] as const;
const output = z.object({
  year: z.number().int(),
  verdict: z.enum(verdicts).describe('under_minimum_wage: under the SMIG. depends_on_hours: enough for 40 hours a week, not for 48. under_table: over the SMIG, under the first step of the sector table for every level compared. depends_on_level: enough for some levels only. depends_on_years: between the first and the last step of the level. reaches_table: at least the last step of every level compared. reaches_minimum_wage: at least the SMIG, and no sector table on record here'),
  missing: money.nullable().describe('At least this much a month is missing, if the verdict starts with under_'),
  approximate: z.boolean().describe('True: worked out from a net pay, for a single person. The gross on the payslip is needed to be sure'),
  gross_monthly: money.describe('The pay that was compared, gross a month'),
  base: money.nullable().describe('The base pay that was compared with the table. Null: not given, so the whole pay was compared with base plus allowances'),
  hours: z.number().nullable().describe('Null: not given'),
  minimum_wage: z.object({ least: money.describe('SMIG for these hours. Without the hours: for 40 hours'), hours_48: money, hours_40: money }),
  job: z.object({ id: z.string(), name: z.string(), name_fr: z.string(), name_ar: z.string() }).nullable(),
  tables: z.array(z.object({
    sector: z.string(), sector_fr: z.string(), sector_ar: z.string(), table_since: z.string().describe('Date of the pay table. An old date means that a newer one may exist, with more'), gazette: z.string(), url: z.string(),
    levels: z.array(z.object({
      level: z.string(), level_ar: z.string(),
      first_step: money.describe('Least for a beginner at this level, for these hours'), last_step: money.describe('Least after many years at this level'),
      base_first_step: money, allowances: money.nullable().describe('Transport and presence. Inside first_step, unless `base` was given'),
      result: z.enum(['under', 'between', 'reaches']).describe('under: under the first step. between: depends on the years of service'),
    })),
  })).describe('Empty: no job given, or no table on record'),
  overtime: z.object({
    hours_a_week: z.number().describe('Hours over the full time. 0: none'),
    at_least: money.describe('Least owed for them a month, at the minimum wage, on top of the minimum above'),
    rates: z.array(z.object({ over: z.number().nullable().describe('Weekly hours. Null: over the hours of the contract'), percent: z.number() })).describe('Raise on the hourly base pay'),
    over_the_limit: z.boolean().describe('True: more than 60 hours a week, which the code allows only for urgent work'),
  }),
  steps: z.array(z.string()).describe('What the person can do, in order'),
  ...provenance,
});
export type PayAnswer = z.infer<typeof output>;

/** Months are 52/12 weeks, as in the decree: 48 hours a week are 208 a month. */
const monthly = (hours: number) => (hours * 52) / 12;

/** The least for these weekly hours. Between 40 and 48 the decree says nothing, so this takes the lower reading. */
export function leastFor(hours: number, year: number) {
  const { hours_48, hours_40 } = minimumWage[year]!;
  if (hours >= 48) return hours_48;
  const share = round((hours_48 * hours) / 48);
  return hours >= 40 ? Math.max(hours_40, share) : share;
}

/** The gross that leaves this net to a single person. A head of a family needs less, so a pay that looks too low stays too low. */
export function grossOf(net: number, year: number) {
  let [low, high] = [net, net * 2 + 100];
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (payslip(middle, 12, 0, solidarity[year]!).net / 12 < net) low = middle;
    else high = middle;
  }
  return round(high);
}

function choose<L extends [fr: string, ar: string, ...unknown[]]>(levels: L[], asked: string): L[] {
  // As written first: `key` folds double letters, so it takes level II for level I.
  for (const form of [(text: string) => text.trim().toLowerCase(), key]) {
    const exact = levels.filter(([fr, ar]) => [fr, ar].map(form).includes(form(asked)));
    if (exact.length) return exact;
  }
  const words = (text: string) => key(text).split(' ').map((word) => word.replace(/^(\d+)(?:re|er|e|eme)$/, '$1'));
  const all = words(asked).filter((word) => word && !['la', 'le', 'de', 'au', 'en', 'd', 'l', 'level'].includes(word));
  return all.length ? levels.filter(([fr, ar]) => [fr, ar].some((name) => all.every((word) => words(name).includes(word)))) : [];
}

export function registerPayCheck(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_pay_check',
    {
      title: 'Is this pay under the legal minimum in Tunisia?',
      description:
        'Compares one person’s pay in a private firm in Tunisia with the legal minimum: the minimum wage (SMIG) for their weekly hours, and the pay table of their sector for their job and level, with the raises of 2026 to 2028. Says how much is missing, the rates of overtime, and what to do. ' +
        'For questions like "nekhdem serveur w nakhou 700 dinars, 9anouni?", "شهريتي 500 دينار، قانوني؟" or "Mon patron me paie 600 dinars pour 48 heures, est-ce légal ?". ' +
        'Ask first for the hours a week, gross or net, and the job. For what a job pays in general use tunisia_job_salary; for a net from a gross, tunisia_net_salary. Not for public staff.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ pay, per, pay_is, base, hours, job, level, year = Number(tunisNow(deps.now()).date.slice(0, 4)) }) => {
      const smig = minimumWage[year];
      if (!smig) throw new ToolError(`This tool has the minimum pay of ${jobYears.join(', ')}, not of ${year}. Say so; do not guess it.`);
      if (per === 'hour' && hours === undefined) throw new ToolError('With a pay by the hour, ask how many hours a week the person works, then call again with `hours`.');
      if (level && !job) throw new ToolError('A level means nothing without the job. Ask which job it is.');
      const id = job === undefined ? null : findJob(job);
      if (id && isPublicOnly(id)) throw new ToolError(`"${job}" is a job of the state here, and the minimum of private firms does not apply to it. Use tunisia_job_salary for the pay of each rank.`);

      // An hourly rate says nothing of the overtime, so it is compared over the normal hours.
      const worked = per === 'hour' ? Math.min(hours!, 48) : hours;
      const received = per === 'hour' ? pay * monthly(worked!) : pay;
      const gross = round(pay_is === 'net' ? grossOf(received, year) : received);
      if (base !== undefined && base > gross + 1) throw new ToolError('The base pay is higher than the whole pay. Ask again: the base is one line of the payslip, the gross is the sum. A pay by the hour must be the full rate.');

      const tables = id ? tablesOf(id) : [];
      const chosen = tables.map((table) => ({ ...table, levels: level ? choose(table.levels, level) : table.levels })).filter((table) => table.levels.length);
      if (level && tables.length && !chosen.length) throw new ToolError(`No level "${level}" in the pay table of this job. Ask what the contract or payslip says, or leave the level out. Levels: ${tables.flatMap((table) => table.levels.map(([name]) => name)).join('; ')}.`);

      const known = [...new Set(chosen.map((table) => table.hours))];
      const full = Math.max(48, ...known.map((one) => one ?? 0)); // guards: their table is for 60 hours
      const compared = base ?? gross;
      const under = (value: number, least: number) => least - value >= 1; // people round their pay
      const answered = chosen.map((table) => {
        const normal = table.hours ?? 48;
        const time = worked ?? normal;
        // With 40 hours or more, a firm can be on a shorter full time, with the whole pay of the table. The first step takes the lower reading.
        const [low, high] = [Math.min(1, time / normal), time >= 40 && !table.hourly ? 1 : Math.min(1, time / normal)];
        return {
          sector: table.en, sector_fr: table.fr, sector_ar: table.ar, table_since: table.since, gazette: table.gazette, url: table.url,
          levels: table.levels.map(([name, name_ar, group, first, last]) => {
            const amount = (value: number, share: number) => round(withRaises(value, table.since, year) * (table.hourly ? monthly(normal) : 1) * share);
            const extra = table.allowances?.[group];
            const plus = (share: number) => (extra === undefined || base !== undefined ? 0 : amountOf(extra, share));
            const amountOf = (value: number, share: number) => round(withRaises(value, table.since, year) * share);
            const floor = leastFor(time, year);
            const start = Math.max(floor, amount(first, low));
            const first_step = round(start + plus(low));
            const last_step = round(Math.max(floor, amount(last, high)) + plus(high));
            return {
              level: name, level_ar: name_ar, first_step, last_step, base_first_step: start, allowances: extra === undefined ? null : amountOf(extra, low),
              result: under(compared, first_step) ? ('under' as const) : under(compared, last_step) ? ('between' as const) : ('reaches' as const),
            };
          }),
        };
      });

      const levels = answered.flatMap((table) => table.levels);
      const least = leastFor(worked ?? 40, year);
      const all = (result: string) => levels.every((one) => one.result === result);
      const verdict: PayAnswer['verdict'] = under(gross, least) ? 'under_minimum_wage'
        : hours === undefined && !known.some(Boolean) && under(gross, smig.hours_48) ? 'depends_on_hours'
        : !levels.length ? 'reaches_minimum_wage'
        : all('under') ? 'under_table'
        : all('reaches') ? 'reaches_table'
        : levels.length === 1 ? 'depends_on_years' : 'depends_on_level';
      const missing = verdict === 'under_minimum_wage' ? round(least - gross) : verdict === 'under_table' ? round(Math.min(...levels.map((one) => one.first_step)) - compared) : null;

      // From 40 to 47 hours, these hours are the full time of the firm, unless the table says otherwise.
      const table = known.length === 1 ? known[0] : null;
      const short = table ? (table < 48 ? table : null) : hours !== undefined && hours >= 40 && hours < 48 ? hours : null;
      const partTime = hours !== undefined && hours < 40;
      const rates = partTime ? [{ over: null, percent: 50 }] : short ? [{ over: short, percent: 25 }, { over: 48, percent: 50 }] : [{ over: full, percent: 75 }];
      const [normal, rate48] = [short ?? full, smig.hours_48 / 208];
      const more = Math.max(0, (hours ?? 0) - normal);
      const before48 = short ? Math.min(more, 48 - short) : 0;
      const at_least = round(monthly(before48) * rate48 * 1.25 + monthly(more - before48) * rate48 * (short ? 1.5 : 1.75));

      const old = answered.filter((table) => table.table_since < '2024-01-01').map((table) => `${table.sector} ${table.table_since.slice(0, 4)}`);
      const name = (language: 'en' | 'fr' | 'ar') => jobNames(language).find((one) => one.id === id)!.name;
      const answer: PayAnswer = {
        year, verdict, missing, approximate: pay_is === 'net', gross_monthly: gross, base: base ?? null, hours: hours ?? null,
        minimum_wage: { least, ...smig },
        job: id ? { id, name: name('en'), name_fr: name('fr'), name_ar: name('ar') } : null,
        tables: answered,
        overtime: { hours_a_week: round(more), at_least, rates, over_the_limit: (hours ?? 0) > 60 },
        steps: [
          'Compare with the payslip. By law it shows the job or qualification, the hours, the hourly or monthly base pay, each allowance and the gross (Labour Code, article 143).',
          'Ask the employer which collective agreement and which level apply. The level is on the contract or the payslip.',
          'If it still looks too low, go to the labour inspection (inspection du travail) of your region with the contract, the payslips and a note of your hours. It can also explain the level.',
          'The labour court (conseil de prud’hommes) settles a dispute that stays open (article 183). Claims last one year after the end of the job (articles 147 and 148).',
          'A payslip taken without protest does not give up what is owed (article 145).',
        ],
        source: { name: 'Decree 2026-67 (minimum wage), sector pay tables with decree 2026-68, Labour Code', url: code, licence: 'Public legal texts' },
        freshness: 'calculated',
        notes: [
          'This compares figures. It is not legal advice, and it never proves that an employer breaks the law: say "looks under the minimum", say what it depends on, and send the person to the labour inspection.',
          'Not covered: people under 18, apprentices and internship contracts (SIVP and others), who have other rules; public staff; home and farm workers. ' + `The minimum of a farm worker is ${farmDay[year]} dinars a day (decree 2026-66).`,
          ...(pay_is === 'net' ? ['The gross was worked out from the net, for a single person without loans or advances taken from the pay. For a head of a family it is a little lower. Ask for the gross on the payslip before any conclusion.'] : []),
          ...(hours === undefined ? ['The hours a week were not given. Ask for them: they change the minimum.'] : []),
          ...(partTime ? ['Under 40 hours the minimum is taken in proportion to the hours, at the lowest hourly rate of the decree.'] : []),
          ...(hours !== undefined && hours >= 40 && hours < 48 ? ['Between 40 and 48 hours it depends on the full time of the firm. The first step shown is the lower reading: if these hours are the full time there, the whole table applies and the minimum is higher.'] : []),
          ...(more && per === 'month' ? [`\`pay\` should leave out overtime. If it includes it, about ${at_least} dinars more are needed than the minimum shown. Some jobs with long waits, such as guards, count more hours of presence as a full time.`] : []),
          ...(per === 'hour' && hours! > 48 ? ['The hourly rate was compared over 48 hours. The hours above are overtime, with their own rate.'] : []),
          ...(id && !tables.length ? ['No pay table on record here for this job, so only the minimum wage was compared. Its sector can have an agreement with a higher minimum, and decree 2026-69 gives a yearly raise to sectors without one: do not say that all is fine.'] : []),
          ...(!id ? ['No job was given. Most sectors have a table with a higher minimum than the SMIG: ask for the job.'] : []),
          ...(levels.length ? [
            'The tables apply to firms of that sector: a cook in a hotel, not in a café. Check the sector first.',
            '5 % a year was added to the table for 2026, 2027 and 2028 (decree 2026-68). A firm that gave as much in the same year does not owe it twice (article 4).',
            base === undefined ? 'The base pay was not given, so the whole pay was compared with base plus transport and presence allowances. A bonus can hide a base that is too low: ask for the base.' : 'The base was compared with the base of the table. The allowances of the table are due on top: compare them line by line with the payslip.',
            ...(level ? [] : ['No level was given. Show the levels and let the person find theirs on the contract. Do not choose for them.']),
          ] : []),
          ...(old.length ? [`Old table: ${old.join(', ')}. We found no newer one. If one exists the minimum is higher, so a pay that reaches this one can still be too low.`] : []),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(answer) }], structuredContent: answer };
    },
  );
}
