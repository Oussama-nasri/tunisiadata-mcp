import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { addDays, daysBetween, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import data from '../data/food.json' with { type: 'json' };
import { foods, type FoodId } from '../foods.ts';
import { findPlace } from '../places.ts';
import { loose } from '../text.ts';
import { findStations, holidayOn, lineById, ridesOn, stationById, timetable } from '../timetable.ts';
import { between, coachesOn } from './coaches.ts';
import { weekday } from './holidays.ts';
import { calculate, prayerTimes } from './prayer.ts';
import { attempt, twoPlaces } from './trip.ts';
import { locate } from './weather.ts';

// Hours and transport below are those of Ramadan 2026 (19 February to 19 March), as announced that month.
// To update when the new ones come out, usually in the last days before Ramadan: change the tables, then `year`.
export const year = 2026;
const press = 'https://www.lapresse.tn/';
const pages = {
  dates: `${press}2026/12/14/ramadan-2027-les-premieres-dates-se-precisent/`,
  hours: `${press}2026/02/16/ramadan-horaires-de-travail-dans-les-administrations-publiques/`,
  transport: 'https://www.transtu.tn/fr/0137-marche-horaire-ramadan-2026.html',
  food: 'https://www.onagri.nat.tn/Marche-de-gros-bir-el-kasaa/fr/62',
  zakat: `${press}2026/06/18/zakat-al-mal-le-mufti-de-la-republique-fixe-le-nouveau-nisab-en-tunisie/`,
} as const;

export const topics = ['day', 'travel', 'month', 'hours', 'transport', 'food', 'zakat'] as const;
export const places = ['offices', 'post', 'schools', 'bank'] as const;
type Hours = [where: (typeof places)[number], bank: string | null, days: 'mon-thu' | 'fri' | 'sat' | 'mon-fri' | 'school_days', opens: string, closes: string];
export const hours: Hours[] = [
  ['offices', null, 'mon-thu', '08:00', '14:30'],
  ['offices', null, 'fri', '08:00', '13:30'],
  ['post', null, 'mon-thu', '08:00', '13:30'],
  ['post', null, 'fri', '08:00', '13:00'],
  ['post', null, 'sat', '09:00', '12:15'],
  ['schools', null, 'school_days', '08:00', '11:20'],
  ['schools', null, 'school_days', '12:20', '15:40'],
  ...(
    [
      ['BIAT, BNA, STB, Zitouna, Wifak', '08:15', '12:45'], ['ATB, BH, UBCI', '08:30', '12:45'], ['Attijari, UIB', '08:15', '13:00'], ['Amen Bank', '08:15', '13:15'],
    ] as const
  ).map(([bank, opens, closes]): Hours => ['bank', bank, 'mon-fri', opens, closes]),
];

/** From TRANSTU's poster. Each pair: towards the suburbs, then towards the centre. */
type Pair = [out: string, back: string] | null;
export const rail: [line: string, end: string, end_ar: string, first: Pair, before: Pair, after: Pair, last: Pair][] = [
  ['metro 1', 'Ben Arous', 'بن عروس', ['03:52', '04:26'], ['17:30', '17:30'], ['19:15', '19:15'], ['22:30', '23:00']],
  ['metro 2', 'Ariana', 'أريانة', ['03:54', '04:32'], ['17:35', '17:40'], ['19:20', '19:20'], ['22:36', '23:06']],
  ['metro 3', 'Ibn Khaldoun', 'ابن خلدون', ['06:40', '07:15'], ['17:00', '17:30'], null, null],
  ['metro 4', 'Khaireddine', 'خير الدين', ['03:10', '04:13'], ['17:20', '17:18'], ['19:15', '19:15'], ['22:36', '23:30']],
  ['metro 5', 'Intilaka', 'الانطلاقة', ['03:43', '04:26'], ['17:20', '17:35'], ['19:15', '19:15'], ['22:36', '23:12']],
  ['metro 6', 'El Mourouj 4', 'المروج 4', ['03:40', '04:22'], ['17:15', '17:28'], ['19:10', '19:15'], ['22:30', '23:10']],
  ['TGM', 'La Marsa', 'المرسى', ['03:30', '04:15'], ['17:15', '17:00'], ['19:15', '19:15'], ['22:30', '23:00']],
];

const basket = ['tomatoes', 'potatoes', 'dry_onions', 'hot_peppers', 'sweet_peppers', 'parsley', 'carrots', 'lemons', 'dates', 'apples', 'sardines', 'mackerel'] as const satisfies readonly FoodId[];
// Ramadan 2025 was the month of March. In 2026 it began on 19 February, so January is the last whole month before it.
const seasons = [['2025-02', '2025-03'], ['2026-01', '2026-03']] as const;
const wholesale = data.millimes_per_kg as Partial<Record<FoodId, Record<string, number>>>;

export const fitr = 2; // dinars a person, set by the Mufti on 12 March 2026
const nisab = 34_369.356; // for the year 1448, set on 18 June 2026: it covers Ramadan 2027
const hijri = { from: '2026-06-16', to: '2027-06-05' };

export const input = z.strictObject({
  topic: z.enum(topics).default('day').describe(
    'travel: will a trip end before iftar in the town of arrival? Trains, coaches and the road, and when to leave at the latest. ' +
          'day: iftar and start of the fast for one day, which day of Ramadan it is, how long is left. month: the timetable of the whole month. hours: opening hours of offices, post, banks and schools. ' +
      'transport: metro and TGM around iftar. food: what happened to food prices in the last two Ramadans. zakat: zakat al-fitr and zakat on savings, in dinars',
  ),
  place: z.string().trim().min(2).max(80).optional().describe('day, month: the town, in Latin, Arabic or Arabizi letters: Sfax, صفاقس, sfa9es. Needed there: ask if unknown'),
  from: z.string().trim().min(2).max(80).optional().describe('travel: town where the trip starts, in any spelling'),
  to: z.string().trim().min(2).max(80).optional().describe('travel: town where it ends. Iftar is taken there'),
  leave: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM').optional().describe('travel: earliest time the user can leave. Left out: now if the day is today'),
  date: isoDate.optional().describe('day, travel: YYYY-MM-DD. Leave out for today, or for the first day when Ramadan has not begun'),
  people: z.number().int().min(1).max(50).optional().describe('zakat: how many people it is paid for, children included'),
  savings: z.number().min(0).max(1_000_000_000).optional().describe('zakat: money saved for a whole lunar year, in dinars'),
});

const clock = z.string().regex(/^\d{2}:\d{2}$/);
const pair = z.object({ to_suburbs: clock, to_centre: clock }).nullable();
const change = z.object({ before: z.string(), during: z.string(), dinars_before: z.number(), dinars_during: z.number(), percent: z.number() });
const ride = z.object({ from: z.string(), to: z.string(), line: z.string(), departs: clock, arrives: clock, minutes_before_iftar: z.number().describe('Negative: arrives that many minutes after iftar') });
const output = z.object({
  topic: z.enum(topics),
  ramadan: z
    .object({
      from: z.string(), to: z.string(), eid: z.string().describe('First day of Eid al-Fitr'),
      announced: z.boolean().describe('false: worked out by astronomers. Always say that the Mufti decides, on the evening before'),
      starts_in_days: z.number().describe('0 when it has begun'),
    })
    .nullable()
    .describe('The present or next one. Null: our calendar ends before it'),
  day: z
    .object({
      place: z.string(), date: z.string(), weekday: z.string(),
      number: z.number().describe('Which day of Ramadan'), days_after: z.number().describe('Days of fasting left after this one, if the month has the expected length'),
      fast_begins: clock.describe('Fajr. Eating stops here'), iftar: clock.describe('Maghrib'), fast_minutes: z.number(),
      official: z.boolean().describe('false: calculated, can be a few minutes off'),
      next: z.object({ what: z.enum(['fast_begins', 'iftar']), at: clock, in_minutes: z.number() }).nullable().describe('Only for today'),
    })
    .nullable(),
  travel: z
    .object({
      from: z.string(), to: z.string(), date: z.string(), iftar: clock.describe('In the town of arrival'), official: z.boolean(),
      leave: clock.nullable().describe('Earliest departure that was looked at. Null: the whole day'),
      by: z.array(z.object({
        mode: z.enum(['train', 'coach']),
        next: ride.nullable().describe('First one from `leave`. Null: none is left, or no time was given'),
        last_in_time: ride.nullable().describe('Last one of the day that arrives before iftar. It may have left already'),
      })).describe('Only the direct ones'),
      road: z
        .object({ minutes: z.number(), leave_before: clock, in_time: z.boolean().nullable() })
        .nullable()
        .describe('Louage or car. An estimate: the fastest SNTRI coach on this road, and 15 minutes to spare. Null: no coach to measure by, so do not guess'),
    })
    .nullable(),
  month: z.array(z.object({ number: z.number(), date: z.string(), weekday: z.string(), fast_begins: clock, iftar: clock })),
  month_place: z.string().nullable(),
  hours: z.array(z.object({ where: z.enum(places), banks: z.string().nullable(), days: z.enum(['mon-thu', 'fri', 'sat', 'mon-fri', 'school_days']), opens: clock, closes: clock })),
  transport: z.array(z.object({ line: z.string(), end: z.string(), end_ar: z.string(), first: pair, last_before_iftar: pair, first_after_iftar: pair.describe('null: the line does not run in the evening'), last: pair })),
  food: z.array(z.object({ id: z.string(), name: z.string(), name_fr: z.string(), name_ar: z.string(), ramadan_2025: change, ramadan_2026: change })).describe('Wholesale, dinars per kilo'),
  zakat: z
    .object({
      fitr_each: z.number(), fitr_year: z.number(), fitr_total: z.number().nullable(),
      nisab: z.number().describe('Savings from which zakat is due'), nisab_until: z.string(),
      savings_due: z.number().nullable().describe('2.5 % of the savings. 0: under the threshold. Null: savings not given'),
    })
    .nullable()
    .describe('In dinars'),
  hours_year: z.number().nullable().describe('Year that the hours, the transport times or the zakat al-fitr are from. Always say it'),
  ...provenance,
});
export type RamadanAnswer = z.infer<typeof output>;

export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const clockOf = (all: number) => `${String(Math.floor(all / 60) % 24).padStart(2, '0')}:${String(all % 60).padStart(2, '0')}`;
/** Minutes kept free on the road, for traffic and for getting home. */
const margin = 15;
const both = (times: Pair) => (times ? { to_suburbs: times[0], to_centre: times[1] } : null);
const round = (value: number) => Math.round(value * 1000) / 1000;

/** The Ramadan of that day, or the next one. */
function seasonOf(date: string) {
  const found = timetable.ramadan.find(({ to }) => to >= date);
  return found && { from: found.from, to: found.to, eid: addDays(found.to, 1), announced: !found.estimated, starts_in_days: Math.max(0, daysBetween(date, found.from)) };
}

export function registerRamadan(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_ramadan',
    {
      title: 'Ramadan in Tunisia',
      description:
        'Ramadan in Tunisia: when it starts, iftar and the start of the fast for a town, minutes left until iftar, the timetable of the month, whether a trip between two towns ends before iftar, opening hours of offices, post, banks and schools, the last metro before iftar and the first after it, food prices in the last two Ramadans, and zakat al-fitr. ' +
        'For questions like "9addech ba9i lel iftar fi Sfax?", "وقتاش رمضان؟", "e5er metro 9bal chan el ftour?" "nel7a9 nafter fi Sousse ken nemchi 15:00 men Tounes?" or "Quels sont les horaires de la poste pendant le ramadan ?". ' +
        'It gives no religious rulings: for who may break the fast and the like, send the user to the Diwan al-Ifta.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ topic, place, from, to, leave, date: asked, people, savings }) => {
      for (const [name, value, fits] of [['place', place, topic === 'day' || topic === 'month'], ['from', from, topic === 'travel'], ['to', to, topic === 'travel'], ['leave', leave, topic === 'travel'], ['date', asked, topic === 'day' || topic === 'travel'], ['people', people, topic === 'zakat'], ['savings', savings, topic === 'zakat']] as const)
        if (value !== undefined && !fits) throw new ToolError(`"${name}" does not belong to the topic "${topic}". Leave it out, or ask about another topic.`);
      const now = tunisNow(deps.now());
      const season = seasonOf(asked ?? now.date);
      if ((topic === 'day' || topic === 'month' || topic === 'travel') && !season) throw new ToolError(`Our calendar has no Ramadan after ${timetable.ramadan.at(-1)!.to}. Say so; do not guess the dates.`);
      if ((topic === 'day' || topic === 'month') && !place) throw new ToolError('Times depend on the town. Ask the user where they are, then give `place`.');

      const answer: RamadanAnswer = {
        topic,
        ramadan: season ? { ...season, starts_in_days: Math.max(0, daysBetween(now.date, season.from)) } : null,
        day: null, travel: null, month: [], month_place: null, hours: [], transport: [], food: [], zakat: null, hours_year: null,
        source: { name: 'Cité des Sciences de Tunis, through La Presse (dates)', url: pages.dates, licence: 'Reused as facts with their source' },
        freshness: 'published',
        notes: [],
      };
      const { notes } = answer;
      if (season && !season.announced) notes.push(`Expected dates. The Mufti announces the first day on the evening before, after looking for the crescent. If he names another day, every day number here moves with it.`);

      if (topic === 'day') {
        const date = asked ?? (now.date < season!.from ? season!.from : now.date);
        if (date < season!.from) throw new ToolError(`${date} is not in Ramadan: the next one is expected from ${season!.from} to ${season!.to}. For prayer times on that day use tunisia_prayer_times.`);
        const spot = await locate(deps, place!);
        const { times, official, notes: more } = await prayerTimes(deps, spot, date);
        let next: NonNullable<RamadanAnswer['day']>['next'] = null;
        if (date === now.date) {
          const coming = ([['fast_begins', times.fajr], ['iftar', times.maghrib]] as const).find(([, at]) => minutesOf(at) > now.minutes);
          if (coming) next = { what: coming[0], at: coming[1], in_minutes: minutesOf(coming[1]) - now.minutes };
          else if (date < season!.to) {
            const { times: tomorrow } = await prayerTimes(deps, spot, addDays(date, 1));
            next = { what: 'fast_begins', at: tomorrow.fajr, in_minutes: 1440 - now.minutes + minutesOf(tomorrow.fajr) };
          }
        }
        answer.day = {
          place: spot.label, date, weekday: weekday(date), number: daysBetween(season!.from, date) + 1, days_after: daysBetween(date, season!.to),
          fast_begins: times.fajr, iftar: times.maghrib, fast_minutes: minutesOf(times.maghrib) - minutesOf(times.fajr), official, next,
        };
        answer.source = official
          ? { name: 'Institut National de la Météorologie (INM)', url: 'https://www.meteo.tn/fr/heures-prieres', licence: 'INM asks for its written agreement before its services are passed on: https://www.meteo.tn/fr/droits-de-reproduction' }
          : { name: 'Calculated with adhan-js, at sun angles of 18°', url: 'https://github.com/batoulapps/adhan-js', licence: 'MIT' };
        answer.freshness = official ? 'published' : 'calculated';
        notes.push(...more.filter((note) => !note.startsWith('Expected to be in Ramadan')), 'Some calendars print an "imsak" some minutes before fajr, as a precaution. INM does not.');
      }

      if (topic === 'travel') {
        if (!from || !to) throw new ToolError('Ask the user where the trip starts and where it ends, then give `from` and `to`.');
        const date = asked ?? (now.date < season!.from ? season!.from : now.date);
        if (date < season!.from) throw new ToolError(`${date} is not in Ramadan: the next one is expected from ${season!.from} to ${season!.to}. For a trip on that day use tunisia_trip.`);
        if (date < now.date) throw new ToolError(`${date} is in the past. Today is ${now.date} in Tunisia.`);
        const [start, end] = [findPlace(from), findPlace(to)];
        if (loose(from) === loose(to) || (start && start === end)) throw new ToolError('Departure and arrival are the same town.');
        if ([from, to].some((name) => loose(name) === twoPlaces)) throw new ToolError('Two places are called Khanguet: one near Grombalia, one near Nefza. Ask which one, then use tunisia_trains or tunisia_intercity_bus.');

        const stations = attempt(() => [findStations(from), findStations(to)] as const);
        const trains = stations ? ridesOn(...stations, date).map((one) => ({ at: one.departs, end: one.arrives, from: stationById(one.from).fr, to: stationById(one.to).fr, line: `${one.trip.train} (${lineById(one.trip.line).name})` })) : [];
        const stopsOf = attempt(() => between(from, to));
        const coaches = stopsOf ? coachesOn(...stopsOf, date).map((one) => ({ at: one.at, end: one.at + one.duration_min, from: one.from, to: one.to, line: one.line })) : [];
        if (!trains.length && !coaches.length) throw new ToolError(`No direct train or SNTRI coach goes from "${from}" to "${to}" on ${date}, so we cannot say how long the trip takes. Say so; do not guess. For iftar in the town of arrival, use the topic "day".`);

        const spot = await locate(deps, to);
        const { times, official, notes: more } = await prayerTimes(deps, spot, date);
        const iftar = minutesOf(times.maghrib);
        const earliest = leave ? minutesOf(leave) : date === now.date ? now.minutes : undefined;
        const show = (one: (typeof trains)[number] | undefined) => (one ? { from: one.from, to: one.to, line: one.line, departs: clockOf(one.at), arrives: clockOf(one.end), minutes_before_iftar: iftar - one.end } : null);
        const minutes = coaches.length ? Math.min(...coaches.map((one) => one.end - one.at)) : null;
        const latest = minutes === null ? null : Math.floor((iftar - minutes - margin) / 5) * 5;
        answer.travel = {
          from: start?.name ?? from, to: end?.name ?? spot.label, date, iftar: times.maghrib, official, leave: earliest === undefined ? null : clockOf(earliest),
          by: ([['train', trains], ['coach', coaches]] as const).filter(([, list]) => list.length).map(([mode, list]) => ({
            mode,
            next: earliest === undefined ? null : show(list.find(({ at }) => at >= earliest)),
            last_in_time: show(list.filter((one) => one.end <= iftar).sort((x, y) => x.at - y.at).at(-1)),
          })),
          road: minutes === null || latest === null || latest < 0 ? null : { minutes, leave_before: clockOf(latest), in_time: earliest === undefined ? null : earliest <= latest },
        };
        answer.source = { name: `SNCFT (trains, through Thniya), SNTRI (coaches), ${official ? 'INM (iftar)' : 'iftar calculated with adhan-js'}`, url: 'https://sntri.com.tn', licence: 'Train times ODbL 1.0; no reuse terms found for the others' };
        answer.freshness = 'calculated';
        const holiday = holidayOn(date);
        notes.push(
          'These are the NORMAL timetables. SNCFT and SNTRI change their times in Ramadan, and we do not have the new ones: always say so, and tell the user to check at the station before counting on one.',
          'Iftar is that of the town of arrival. It can differ by several minutes from the town of departure.',
          ...(answer.travel.road ? [`The road time is that of the fastest coach, with ${margin} minutes to spare. It is an estimate: we have no live traffic. A louage leaves only when it is full, and few leave just before iftar.`] : []),
          'Arriving at the station is not being at home. If it is tight, suggest an earlier trip, or dates and water for iftar on the way. Never suggest driving faster.',
          ...(holiday ? [`${date} is a public holiday (${holiday.name}): trains follow the Sunday timetable, and coaches may differ.`] : []),
          ...more.filter((note) => !note.startsWith('Expected to be in Ramadan')),
        );
      }

      if (topic === 'month') {
        const spot = await locate(deps, place!);
        answer.month_place = spot.label;
        answer.month = Array.from({ length: daysBetween(season!.from, season!.to) + 1 }, (_, i) => {
          const date = addDays(season!.from, i);
          const { fajr, maghrib } = calculate(spot.lat, spot.lon, date);
          return { number: i + 1, date, weekday: weekday(date), fast_begins: fajr, iftar: maghrib };
        });
        answer.source = { name: 'Calculated with adhan-js, at sun angles of 18°', url: 'https://github.com/batoulapps/adhan-js', licence: 'MIT' };
        answer.freshness = 'calculated';
        notes.push('All calculated here, and set to fall a little on the safe side: they can differ by a few minutes from the official times. For one day, ask with the topic "day", which uses INM’s times for the main towns. For iftar, wait for the call to prayer.');
      }

      if (topic === 'hours') {
        answer.hours = hours.map(([where, banks, days, opens, closes]) => ({ where, banks, days, opens, closes }));
        answer.hours_year = year;
        answer.source = { name: 'Announcements of February 2026: government, Tunisian Post and Ministry of Education through La Presse and Kapitalis; banks through Histoire de Sfax', url: pages.hours, licence: 'Reused as facts with their source' };
        notes.push(
          `These are the hours of Ramadan ${year}. New ones are announced in the last days before Ramadan, and can differ: say so.`,
          'Offices: public administration, local authorities and public administrative bodies. Private companies, shops, cafés and restaurants choose their own hours; we have none.',
          'Post on Saturday: only 67 post offices and 25 Rapid-Poste agencies. Schools: lessons of 45 minutes, in two halves of the day.',
          'Banks: listed by one local news site, not by the banks’ association. A branch can differ, so check with it.',
        );
      }

      if (topic === 'transport') {
        answer.transport = rail.map(([line, end, end_ar, first, before, after, last]) => ({ line, end, end_ar, first: both(first), last_before_iftar: both(before), first_after_iftar: both(after), last: both(last) }));
        answer.hours_year = year;
        answer.source = { name: `TRANSTU poster for Ramadan ${year}, copied by hand`, url: pages.transport, licence: 'No licence stated' };
        notes.push(
          `These are the times of Ramadan ${year}. TRANSTU puts new ones on its site just before Ramadan.`,
          'In 2027 Ramadan begins eleven days earlier in the year, so iftar on the first day is about ten minutes earlier: the last metro before iftar may leave earlier too. Tell the user to leave in good time.',
          'Each time is when the train leaves the end of the line. Nothing runs between the last one before iftar and the first one after it.',
          'City buses have posters of their own on the same page. SNCFT also has other train times in Ramadan: see sncft.com.tn. We have neither.',
        );
      }

      if (topic === 'food') {
        answer.food = basket.map((id) => {
          const { en, fr, ar } = foods[id];
          const [first, second] = seasons.map(([before, during]) => {
            const [a, b] = [wholesale[id]![before]!, wholesale[id]![during]!];
            return { before, during, dinars_before: a / 1000, dinars_during: b / 1000, percent: Math.round((b / a - 1) * 100) };
          }) as [z.infer<typeof change>, z.infer<typeof change>];
          return { id, name: en, name_fr: fr, name_ar: ar, ramadan_2025: first, ramadan_2026: second };
        });
        answer.source = { name: 'Observatoire National de l’Agriculture (ONAGRI), monthly sheets of Bir El Kassaa', url: pages.food, licence: 'No reuse terms found; reused as facts with their source and month' };
        notes.push(
          'Monthly wholesale averages in Tunis, not shop prices. Ramadan 2025 was in March. Ramadan 2026 ran from 19 February to 19 March, so March is set against January, the last whole month before it.',
          'This does not show that Ramadan caused a change: both fell in the same season, when some crops end and others begin. It says nothing sure about 2027.',
          'Meat, chicken, eggs and milk are not in these sheets. For one product and every month on record, use tunisia_food_prices.',
        );
      }

      if (topic === 'zakat') {
        const current = now.date >= hijri.from && now.date <= hijri.to;
        answer.zakat = {
          fitr_each: fitr, fitr_year: year, fitr_total: people === undefined ? null : people * fitr,
          nisab, nisab_until: hijri.to,
          savings_due: savings === undefined ? null : savings >= nisab ? round(savings * 0.025) : 0,
        };
        answer.hours_year = year;
        answer.source = { name: 'Mufti of the Republic, communiqués of 12 March and 18 June 2026, through La Presse', url: pages.zakat, licence: 'Reused as facts with their source' };
        notes.push(
          `Zakat al-fitr: 2 dinars a person is the amount of ${year}. The Mufti names the new one towards the end of Ramadan. It is given before the Eid prayer at the latest, and can be given a day or two before Eid.`,
          current
            ? 'Zakat on savings: the threshold is the one for the year 1448, which includes Ramadan 2027. It is for money kept for a whole lunar year at or above the threshold.'
            : 'Zakat on savings: this threshold was for the year 1448, which is over. Say that a new one has been set and that we do not have it.',
          'This only does the sum with the published amounts. For gold, a business, debts or any doubt, ask the Diwan al-Ifta. We found no official amount in dinars for the fidya of someone who cannot fast.',
        );
      }

      if (!season || season.from.slice(0, 4) !== '2027') notes.push('Ramadan 2027 is over, so these facts may be out of date. Say so.');
      return { content: [{ type: 'text', text: JSON.stringify(answer) }], structuredContent: answer };
    },
  );
}
