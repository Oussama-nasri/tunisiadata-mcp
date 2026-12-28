import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { addDays, daysBetween, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { timetable } from '../timetable.ts';
import { checkCarDates, nextInspection, vignetteDue } from './car.ts';
import { span, upcoming, weekday } from './holidays.ts';
import { prayerNames, prayerTimes } from './prayer.ts';
import { forecast, locate } from './weather.ts';

const soon = 30; // days ahead for holidays and Ramadan

export const input = z.object({
  place: z.string().trim().min(2).max(80).describe('The town where the user is, in Latin, Arabic or Arabizi letters: Sfax, صفاقس, sfa9es. Ask if unknown.'),
  date: isoDate.optional().describe('Day, YYYY-MM-DD, from today to 6 days ahead. Leave out for today.'),
  plate: z.enum(['even', 'odd']).optional().describe('If the user has a car: whether the number after "تونس" on the plate is even (pair) or odd (impair). Adds the last day to pay the vignette. Do not ask for the whole plate.'),
  first_registered: isoDate.optional().describe('If the user has a car: "première mise en circulation" on the carte grise. Adds the next technical inspection.'),
  last_inspection: isoDate.optional().describe('Day of the last technical inspection, if known. Needs first_registered too.'),
});

const output = z.object({
  place: z.string(),
  date: z.string(),
  weekday: z.string(),
  weather: z
    .object({
      conditions: z.string(),
      min_c: z.number(),
      max_c: z.number(),
      rain_mm: z.number(),
      rain_chance_percent: z.number().nullable(),
      max_wind_kmh: z.number(),
      now_c: z.number().nullable().describe('Temperature now. Null for another day than today'),
    })
    .nullable()
    .describe('For the whole day. Null when the provider did not answer: say so, do not guess'),
  prayers: z.object({
    fajr: z.string(),
    dhuhr: z.string(),
    asr: z.string(),
    maghrib: z.string().describe('In Ramadan, iftar'),
    isha: z.string(),
    official: z.boolean().describe('false: calculated, can be a few minutes off'),
    next: z.enum(prayerNames).nullable().describe('The next one today. Null after isha, or for another day'),
  }),
  day_off: z.object({ name: z.string(), name_fr: z.string(), name_ar: z.string(), estimated: z.boolean() }).nullable().describe('The public holiday on this day, if any'),
  ramadan: z.boolean().describe('Whether this day is expected to fall in Ramadan'),
  coming_up: z
    .array(
      z.object({
        what: z.enum(['holiday', 'ramadan', 'vignette', 'inspection']),
        name: z.string(),
        name_fr: z.string(),
        name_ar: z.string(),
        date: z.string(),
        days_left: z.number().describe('Counted from the day asked about. Negative when it is late'),
        estimated: z.boolean().describe('true: follows the moon, or supposes that earlier inspections were done on time'),
      }),
    )
    .describe(`By date: holidays and Ramadan in the next ${soon} days, and the car dates at any distance`),
  ...provenance,
});

export function registerDay(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_my_day',
    {
      title: 'My day in Tunisia',
      description:
        'A morning briefing for someone in Tunisia, in one call: the weather, the prayer times and the next one, whether it is a day off, and what is coming up (holidays, Ramadan, and for a car the last day for the vignette and the technical inspection). ' +
        'For open questions like "sbe7 el khir, chnowa fama lyoum fi Sfax?", "أعطيني برنامج نهاري" or "résume-moi ma journée à Tunis". For one of these subjects alone, use its own tool.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ place, date: asked, plate, first_registered, last_inspection }) => {
      const { date: today, minutes } = tunisNow(deps.now());
      const date = asked ?? today;
      const ahead = daysBetween(today, date);
      if (ahead < 0 || ahead > 6) throw new ToolError(`This covers ${today} to ${addDays(today, 6)}. For another day, use the tools for prayer times and holidays; there is no forecast.`);
      if (date > span.to) throw new ToolError(`The calendar stops on ${span.to}. Say so; do not guess.`);
      checkCarDates(today, first_registered, last_inspection);

      const spot = await locate(deps, place);
      const [sky, prayer] = await Promise.all([
        forecast(deps, spot, ahead + 1).catch((error: unknown) => {
          if (error instanceof ToolError) return null; // the rest of the day is still worth having
          throw error;
        }),
        prayerTimes(deps, spot, date),
      ]);
      const weather = sky?.days.find((one) => one.date === date);
      const next = ahead ? undefined : prayerNames.find((name) => prayer.times[name] > `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`);

      const holidays = upcoming(date, 20);
      const off = holidays.find(({ from }) => from <= date);
      const until = addDays(date, soon);
      const ramadan = timetable.ramadan.find(({ from }) => from > date && from <= until);
      const inspection = first_registered ? nextInspection(first_registered, today, last_inspection) : undefined;
      const coming_up = [
        ...holidays.filter(({ from }) => from > date && from <= until).map(({ name, name_fr, name_ar, from, estimated }) => ({ what: 'holiday' as const, name, name_fr, name_ar, date: from, estimated })),
        ...(ramadan ? [{ what: 'ramadan' as const, name: 'Start of Ramadan', name_fr: 'Début du ramadan', name_ar: 'بداية رمضان', date: ramadan.from, estimated: true }] : []),
        ...(plate ? [{ what: 'vignette' as const, name: 'Last day to pay the vignette', name_fr: 'Dernier jour pour payer la vignette', name_ar: 'آخر أجل لدفع معلوم الجولان', date: vignetteDue(plate, today), estimated: false }] : []),
        ...(inspection ? [{ what: 'inspection' as const, name: 'Technical inspection due', name_fr: 'Visite technique à faire', name_ar: 'آخر أجل للفحص الفني', date: inspection.date, estimated: !last_inspection }] : []),
      ]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((one) => ({ ...one, days_left: daysBetween(date, one.date) }));

      const structuredContent = {
        place: spot.label,
        date,
        weekday: weekday(date),
        weather: weather
          ? { conditions: weather.conditions, min_c: weather.min_c, max_c: weather.max_c, rain_mm: weather.rain_mm, rain_chance_percent: weather.rain_chance_percent, max_wind_kmh: weather.max_wind_kmh, now_c: ahead ? null : sky!.current.temperature_c }
          : null,
        prayers: { ...prayer.times, official: prayer.official, next: next ?? null },
        day_off: off ? { name: off.name, name_fr: off.name_fr, name_ar: off.name_ar, estimated: off.estimated } : null,
        ramadan: !!prayer.ramadan,
        coming_up,
        source: {
          name: `Open-Meteo.com (weather), ${prayer.official ? 'INM' : 'adhan-js'} (prayers), Thniya (holidays)`,
          url: 'https://open-meteo.com/',
          licence: 'Weather CC BY 4.0, free for non-commercial use; holidays ODbL; no reuse terms found for INM',
        },
        freshness: 'forecast' as const,
        notes: [
          weather ? 'The weather is a forecast from models. For official warnings, check the national weather service (INM, meteo.tn).' : 'The weather provider did not answer. Say so; do not guess the weather.',
          ...prayer.notes,
          'Holidays are the days off of the public administration. Religious dates follow the moon and can move by a day; the official announcement decides.',
          ...(plate ? ['Vignette: this server cannot see whether it is already paid. For a private car; a company, a leased car and a motorcycle have other dates. For the price, use tunisia_car_costs.'] : []),
          ...(inspection && !last_inspection ? ['Inspection: the date supposes that the earlier ones were done on time. The date on the last certificate is the one that counts.'] : []),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
