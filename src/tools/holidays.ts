import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { daysBetween, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { timetable } from '../timetable.ts';

const names: Record<string, { en: string; ar: string }> = {
  "Jour de l'an": { en: 'New Year’s Day', ar: 'رأس السنة الميلادية' },
  "Fête de l'indépendance": { en: 'Independence Day', ar: 'عيد الاستقلال' },
  'Journée des martyrs': { en: 'Martyrs’ Day', ar: 'عيد الشهداء' },
  'Fête du travail': { en: 'Labour Day', ar: 'عيد الشغل' },
  'Fête de la République': { en: 'Republic Day', ar: 'عيد الجمهورية' },
  'Fête de la femme': { en: 'Women’s Day', ar: 'عيد المرأة' },
  "Fête de l'évacuation": { en: 'Evacuation Day', ar: 'عيد الجلاء' },
  'Fête de la révolution': { en: 'Revolution Day', ar: 'عيد الثورة' },
  'Aïd el-Fitr': { en: 'Eid al-Fitr', ar: 'عيد الفطر' },
  'Aïd el-Adha': { en: 'Eid al-Adha', ar: 'عيد الأضحى' },
  'Ras el Am el Hijri': { en: 'Islamic New Year', ar: 'رأس السنة الهجرية' },
  Mouled: { en: 'Mawlid', ar: 'المولد النبوي' },
};
const calendar = [...timetable.holidays].sort((a, b) => a.from.localeCompare(b.from));
export const span = { from: calendar[0]!.from, to: `${calendar.at(-1)!.to.slice(0, 4)}-12-31` };

export const input = z.object({
  date: isoDate.optional().describe('The day to check, or to start from: YYYY-MM-DD. Leave out for today.'),
  limit: z.number().int().min(1).max(20).default(4).describe('How many holidays to list from that day on. Use 14 for a whole year.'),
});

const holiday = z.object({
  name: z.string(),
  name_fr: z.string(),
  name_ar: z.string(),
  from: z.string(),
  to: z.string(),
  weekday: z.string().describe('Of the first day'),
  days: z.number(),
  estimated: z.boolean().describe('true: follows the moon, so it can move by a day'),
});
const output = z.object({
  date: z.string(),
  weekday: z.string(),
  is_holiday: z.boolean().describe('Whether `date` itself is a public holiday'),
  holidays: z.array(holiday).describe('Any on that day, then the next ones'),
  ramadan: z.object({ from: z.string(), to: z.string() }).nullable().describe('Expected dates of the current or next Ramadan'),
  ...provenance,
});

export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long' });

/** The holidays on that day and after it. */
export const upcoming = (date: string, limit: number) =>
  calendar
    .filter(({ to }) => to >= date)
    .slice(0, limit)
    .map(({ name, from, to, estimated }) => ({
      name: names[name]!.en, name_fr: name, name_ar: names[name]!.ar, from, to, weekday: weekday(from), days: daysBetween(from, to) + 1, estimated,
    }));

export function registerHolidays(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_holidays',
    {
      title: 'Public holidays in Tunisia',
      description:
        'Public holidays in Tunisia: whether a day is one, which come next, and the expected dates of Ramadan and both Eids. ' +
        'For questions like "ghodwa 3otla?", "وقتاش العيد؟" or "quel est le prochain jour férié ?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ date = tunisNow(deps.now()).date, limit }) => {
      if (date < span.from || date > span.to) throw new ToolError(`The calendar covers ${span.from} to ${span.to}. Say so; do not guess dates outside it.`);
      const next = upcoming(date, limit);
      const ramadan = timetable.ramadan.find(({ to }) => to >= date);

      const notes = ['These are the days off of the public administration. In the private sector, which ones are off and paid depends on the labour code and the collective agreement.'];
      if (next.some(({ estimated }) => estimated) || ramadan) notes.push('Religious dates follow the moon. Those marked as estimated, and Ramadan, can move by a day; the official announcement decides.');
      if (next.length < limit) notes.push(`The calendar stops on ${span.to}.`);

      const structuredContent = {
        date,
        weekday: weekday(date),
        is_holiday: next.some(({ from }) => from <= date),
        holidays: next,
        ramadan: ramadan ? { from: ramadan.from, to: ramadan.to } : null,
        source: {
          name: 'Presidential decree 2021-223; dates from the Thniya calendar',
          url: 'https://github.com/mohamedelhafi/thniya',
          licence: 'ODbL',
        },
        freshness: 'published' as const,
        notes,
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
