import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { addDays, daysBetween, expectShape, getText, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { cropIds, crops, parts, stages, type Crop, type CropId } from '../crops.ts';
import past from '../data/rain.json' with { type: 'json' };
import { idOf, rainShape, stations, type Rain } from '../rain.ts';
import { distance, loose } from '../text.ts';
import { farmWeather, type FarmWeather, type Hour } from './farm-weather.ts';
import { foods } from '../foods.ts';
import { wholesale } from './food.ts';
import { kilometres, point } from './places.ts';

export const rainAt = 'https://raw.githubusercontent.com/Oussama-nasri/tunisiadata-mcp/memory/rain.json';
const pages = {
  rain: 'https://www.onagri.nat.tn/Pluviometrie-journaliere/fr/181',
  water: 'https://www.fao.org/4/x0490e/x0490e0b.htm',
  frost: 'https://www.fao.org/4/y7223e/y7223e0a.htm',
  wind: 'https://aida.ineris.fr/reglementation/arrete-040517-relatif-a-mise-marche-a-lutilisation-produits-phytopharmaceutiques',
  market: 'https://www.onagri.nat.tn/Marche-de-gros-bir-el-kasaa/fr/62',
};

// Prices of the state, by hand. To update: change the figures, the dates and the links together.
const harvest = 'https://businessnews.com.tn/2026/06/11/recolte-cerealiere-2026-le-gouvernement-fixe-les-prix-de-reception-et-les-primes-de-livraison-rapide/1405619/';
const seeds = 'https://businessnews.com.tn/2026/08/17/cereales-le-ministere-de-lagriculture-fixe-les-prix-des-semences-pour-la-saison-2026-2027/1414508/';
interface Official { what: string; what_fr: string; what_ar: string; dinars: number; unit: string; date: string; link: string; /** Part of the price that was paid only for deliveries until this day. */ premium?: { dinars: number; until: string } }
const official: Record<string, Official[]> = {
  durum: [
    { what: 'Durum wheat of the 2026 harvest, bought from the farmer', what_fr: 'Blé dur de la récolte 2026, acheté à l’agriculteur', what_ar: 'قمح صلب من صابة 2026، عند الشراء من الفلاح', dinars: 140, unit: 'quintal', date: '2026-06-11', link: harvest, premium: { dinars: 40, until: '2026-08-31' } },
    { what: 'Certified durum wheat seed, season 2026-27', what_fr: 'Semence certifiée de blé dur, saison 2026-27', what_ar: 'بذور ممتازة من القمح الصلب، موسم 2026-27', dinars: 170, unit: 'quintal', date: '2026-08-17', link: seeds },
  ],
  soft: [
    { what: 'Soft wheat of the 2026 harvest, bought from the farmer', what_fr: 'Blé tendre de la récolte 2026, acheté à l’agriculteur', what_ar: 'قمح لين من صابة 2026، عند الشراء من الفلاح', dinars: 110, unit: 'quintal', date: '2026-06-11', link: harvest, premium: { dinars: 30, until: '2026-08-31' } },
    { what: 'Certified soft wheat seed, season 2026-27', what_fr: 'Semence certifiée de blé tendre, saison 2026-27', what_ar: 'بذور ممتازة من القمح اللين، موسم 2026-27', dinars: 140, unit: 'quintal', date: '2026-08-17', link: seeds },
  ],
  barley: [
    { what: 'Barley or triticale of the 2026 harvest, bought from the farmer', what_fr: 'Orge ou triticale de la récolte 2026, acheté à l’agriculteur', what_ar: 'شعير أو تريتيكال من صابة 2026، عند الشراء من الفلاح', dinars: 90, unit: 'quintal', date: '2026-06-11', link: harvest, premium: { dinars: 25, until: '2026-07-15' } },
    { what: 'Certified barley or triticale seed, season 2026-27', what_fr: 'Semence certifiée d’orge ou de triticale, saison 2026-27', what_ar: 'بذور ممتازة من الشعير أو التريتيكال، موسم 2026-27', dinars: 130, unit: 'quintal', date: '2026-08-17', link: seeds },
    { what: 'Ordinary controlled barley seed, season 2026-27', what_fr: 'Semence ordinaire contrôlée d’orge, saison 2026-27', what_ar: 'بذور عادية مراقبة من الشعير، موسم 2026-27', dinars: 115, unit: 'quintal', date: '2026-08-17', link: seeds },
  ],
  oil: [{ what: 'Extra virgin olive oil, bought from small farmers by the regional centres of the Office National de l’Huile', what_fr: 'Huile d’olive extra vierge, achetée aux petits agriculteurs par les centres régionaux de l’Office national de l’huile', what_ar: 'زيت زيتون بكر ممتاز، تشتريه المراكز الجهوية للديوان الوطني للزيت من صغار الفلاحين', dinars: 10, unit: 'kg', date: '2026-12-23', link: 'https://businessnews.com.tn/2026/12/23/huile-dolive-en-tunisie-letat-fixe-le-prix-dachat-a-dix-dinars-le-kilo-pour-les-petits-agriculteurs/1435037/' }],
  milk: [{ what: 'Milk, guaranteed price at the farm', what_fr: 'Lait, prix garanti au producteur', what_ar: 'حليب، السعر المضمون عند الإنتاج', dinars: 1.34, unit: 'litre', date: '2026-07-31', link: 'https://businessnews.com.tn/2026/07/31/crise-du-lait-le-ministere-rejette-toute-responsabilite-et-promet-de-reconstituer-le-cheptel/1412646/' }],
};
const dams = { date: '2026-12-23', percent: 42.3, north: 50, cap_bon: 57, centre: 9.3, link: 'https://businessnews.com.tn/2026/12/23/stress-hydrique-les-barrages-affichent-423-de-remplissage-mais-des-disparites-inquietantes/1435052/' };
const damsLast = 45;

// Our own limits, except the 19 km/h of wind, which is the French rule (force 3).
export const spraying = { from: 6, to: 18, calm: 3, wind: 19, hot: 25, cold: 5, dry: 40, rainFree: 3 };
const limits = { frost: 0, near: 3, heat: 38, gusts: 60, wind: 45, rain: 20 };

export const input = z.strictObject({
  place: z.string().trim().min(2).max(80).describe('Town, delegation or village nearest to the field, in any spelling. Add the governorate after a comma when the name is common'),
  crop: z.string().trim().min(2).max(60).optional().describe('What grows there, or milk, in any language or spelling: zitoun, blé dur, طماطم. Leave out for the field alone: rain, weather and hours to spray'),
  days: z.number().int().min(1).max(5).default(3).describe('Days of forecast, today included'),
});
export const risks = ['frost', 'near_frost', 'heat', 'strong_wind', 'heavy_rain'] as const;
const spell = z.object({ from: z.string(), to: z.string(), mm: z.number(), days_unknown: z.number().describe('Days of this spell without a readable sheet for this station. Above 0, the rain is a minimum') });
export const output = z.object({
  place: z.string(),
  governorate: z.string(),
  crop: z.object({ id: z.enum(cropIds), name: z.string(), name_fr: z.string(), name_ar: z.string() }).nullable(),
  rain: z.object({
    last_sheet: z.string().describe('Morning of the last sheet. A sheet counts the 24 hours before it'),
    stations: z.array(z.object({
      name: z.string(), name_ar: z.string(), governorate: z.string(), km: z.number().describe('From the place, in a straight line'),
      latest: z.object({ date: z.string(), mm: z.number() }).nullable().describe('Newest sheet that covers this station. 0: the station is not on it, so it reported no rain'),
      week: spell, month: spell.describe('30 days'),
    })).describe('The rain gauges nearest to the place'),
    season: z.object({
      station: z.string(), station_ar: z.string(), km: z.number(),
      mm: z.number().describe('Since 1 September'),
      up_to: z.string(),
      days_unknown: z.number().describe('Days since the last full bulletin without a sheet. Above 0: say "at least"'),
      same_day_before: z.array(z.object({ season: z.string(), mm: z.number() })).describe('The same station, from 1 September to the same date, in past seasons'),
      median_before: z.number().nullable(),
      wetter_than: z.number().describe('How many of those seasons had less rain by this date'),
      normal_year_mm: z.number().describe('The ministry’s normal for a whole year, September to August'),
    }).nullable().describe('Null: no main station within 60 km'),
  }).nullable().describe('Measured rain. Null: not available now'),
  weather: z.object({
    days: z.array(z.object({
      date: z.string(), min_c: z.number(), max_c: z.number(), rain_mm: z.number(), wind_max_kmh: z.number(), gusts_kmh: z.number().nullable(),
      evaporation_mm: z.number().nullable().describe('Reference evapotranspiration (ET0): what a field of well-watered grass would use. Null: not known for this day'),
      risks: z.array(z.enum(risks)),
      spray_hours: z.array(z.object({ from: z.string(), to: z.string() })).nullable().describe('Hours that fit the limits in `spray_limits`. Empty: none that day. Null: no forecast by the hour for that day'),
    })),
    spray_limits: z.string(),
  }).nullable().describe('Forecast. Null: not available now'),
  water: z.object({
    days_counted: z.number(), evaporation_mm: z.number(), rain_expected_mm: z.number(),
    needs: z.array(z.object({
      stage: z.enum(stages).describe('start: young plants. full: leaves cover the field. end: near harvest. bare: tree without leaves. Ask the farmer which one fits'),
      coefficient: z.number(), uses_mm: z.number(), after_rain_mm: z.number(), m3_per_hectare: z.number().describe('`after_rain_mm` in cubic metres for one hectare'),
    })),
  }).nullable().describe('What the crop uses over the forecast days. Not an irrigation order: the soil may still hold water'),
  cold: z.object({ lowest_c: z.number(), date: z.string(), limits: z.array(z.object({ part: z.enum(parts), damage_from_c: z.number(), worse_at_c: z.number().nullable(), status: z.enum(['safe', 'close', 'reached']).describe('close: the forecast is within 2 °C') })) }).nullable().describe('The coldest forecast against what this crop stands (FAO)'),
  prices: z.array(z.object({
    what: z.string(), what_fr: z.string(), what_ar: z.string(), kind: z.enum(['state', 'wholesale']), dinars: z.number(), unit: z.string(), date: z.string().describe('Day of the announcement, or month of the wholesale average'),
    without_premium: z.number().optional().describe('The price once the days for the fast-delivery premium are over'), premium_until: z.string().optional(), link: z.string(),
  })),
  dams: z.object({ date: z.string(), percent: z.number(), north: z.number(), cap_bon: z.number(), centre: z.number(), link: z.string() }).nullable().describe('How full the dams are, in %, on that date'),
  ...provenance,
});
export type Answer = z.infer<typeof output>;

const round = (value: number, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;
const clock = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
const words = (id: CropId) => { const { en, fr, ar, also } = crops[id]; return [id, en, fr, ar, ...also.split(',')].map(loose); };

export function findCrop(text: string): CropId {
  const asked = loose(text);
  const exact = cropIds.filter((id) => words(id).includes(asked));
  if (exact.length === 1) return exact[0]!;
  const near = asked.length >= 5 ? cropIds.filter((id) => words(id).some((word) => word.length >= 5 && distance(word, asked) === 1)) : [];
  if (near.length === 1) return near[0]!;
  throw new ToolError(`No figures for the crop "${text}". Say so, and do not guess them. Ask again without a crop for the rain, the weather and the hours to spray. Covered: ${cropIds.map((id) => crops[id].en).join('; ')}.`);
}

/** Stretches of at least two hours that are fit for spraying, from `now` on. */
export function sprayHours(hours: Hour[], date: string, now: { date: string; minutes: number }): { from: string; to: string }[] {
  const fit = hours.filter((one, i) => {
    if (one.date !== date || one.hour < spraying.from || one.hour >= spraying.to) return false;
    if (date === now.date && one.hour * 60 < now.minutes) return false;
    const next = hours.slice(i, i + 1 + spraying.rainFree);
    return next.length === 1 + spraying.rainFree && next.every(({ rain }) => rain < 0.1)
      && one.wind >= spraying.calm && one.wind <= spraying.wind && one.temperature >= spraying.cold && one.temperature <= spraying.hot && (one.humidity === null || one.humidity >= spraying.dry);
  }).map(({ hour }) => hour);
  const spells: [number, number][] = [];
  for (const hour of fit) { const last = spells.at(-1); if (last && last[1] === hour) last[1] = hour + 1; else spells.push([hour, hour + 1]); }
  return spells.filter(([from, to]) => to - from >= 2).map(([from, to]) => ({ from: clock(from), to: clock(to) }));
}

const seasonOf = (date: string) => Number(date.slice(0, 4)) - (date.slice(5) < '09-01' ? 1 : 0);
/** Rain from 1 September to this day in a past season, between two dates on record. Null when one of them is missing. */
export function soFar(marks: (number | null)[], day: string): number | null {
  const from = seasonOf(day);
  const dates = marks.map((_, i) => {
    const month = ((8 + Math.floor(i / 3)) % 12) + 1;
    const year = from + (month < 9 ? 1 : 0);
    return `${year}-${String(month).padStart(2, '0')}-${[10, 20, new Date(Date.UTC(year, month, 0)).getUTCDate()][i % 3]}`;
  });
  const at = dates.findIndex((date) => date >= day);
  const [high, low] = [marks[at] ?? null, at === 0 ? 0 : (marks[at - 1] ?? null)];
  if (high === null) return null;
  if (dates[at] === day) return high;
  if (low === null) return null;
  const start = at === 0 ? `${from}-09-01` : dates[at - 1]!;
  return Math.round(low + ((high - low) * daysBetween(start, day)) / daysBetween(start, dates[at]!));
}
const median = (values: number[]) => { const sorted = [...values].sort((a, b) => a - b); const half = sorted.length >> 1; return sorted.length % 2 ? sorted[half]! : Math.round((sorted[half - 1]! + sorted[half]!) / 2); };
const history = past.stations as Record<string, { year: number; seasons: (number | null)[][] }>;

/** The measured rain around a point. */
export function rainNear(saved: Rain, at: { lat: number; lon: number }): Answer['rain'] {
  const last = saved.sheets.at(-1);
  if (!last) return null;
  const sheets = new Map(saved.sheets.map((one) => [one.date, { ...one, rain: new Map(one.rain) }]));
  const near = stations.flatMap((one) => (one.lat === null || one.lon === null ? [] : [{ one, km: kilometres(at, { lat: one.lat, lon: one.lon }) }])).sort((a, b) => a.km - b.km);
  const covers = (date: string, main: boolean) => { const sheet = sheets.get(date); return sheet && (main || !sheet.main) ? sheet : undefined; };
  const sum = (id: string, main: boolean, from: string) => {
    let [mm, unknown] = [0, 0];
    for (let date = from; date <= last.date; date = addDays(date, 1)) { const sheet = covers(date, main); if (sheet) mm += sheet.rain.get(id) ?? 0; else unknown++; }
    return { mm: round(mm), unknown };
  };
  const spellOf = (id: string, main: boolean, days: number) => { const from = addDays(last.date, 1 - days); const { mm, unknown } = sum(id, main, from); return { from, to: last.date, mm, days_unknown: unknown }; };
  const close = near.filter(({ km }) => km <= 40).slice(0, 4).map(({ one, km }) => {
    const [id, main] = [idOf(one), !!one.bulletin];
    const latest = saved.sheets.findLast(({ date }) => covers(date, main));
    return { name: one.fr, name_ar: one.ar, governorate: one.governorate, km: round(km), latest: latest ? { date: latest.date, mm: round(new Map(latest.rain).get(id) ?? 0) } : null, week: spellOf(id, main, 7), month: spellOf(id, main, 30) };
  });
  const mains = near.filter(({ one, km }) => one.bulletin && km <= 60 && saved.bulletin.season[idOf(one)] !== undefined && history[idOf(one)]);
  // A gauge with almost nothing while the next ones have plenty is broken or sends nothing: 3 mm at a dam, 110 mm around it.
  const total = ({ one }: (typeof mains)[number]) => saved.bulletin.season[idOf(one)]!;
  const main = mains.find((here) => { const others = mains.filter((one) => one !== here).slice(0, 3).map(total); return others.length < 2 || total(here) * 4 >= median(others) || median(others) < 20; });
  let season: NonNullable<Answer['rain']>['season'] = null;
  if (main) {
    const id = idOf(main.one);
    // A bulletin of last season says nothing about this one.
    const fresh = seasonOf(saved.bulletin.date) === seasonOf(last.date);
    const after = sum(id, true, fresh ? addDays(saved.bulletin.date, 1) : `${seasonOf(last.date)}-09-02`);
    const mm = Math.round((fresh ? saved.bulletin.season[id]! : 0) + after.mm);
    const before = history[id]!.seasons.flatMap((marks, i) => {
      const from = past.first + i;
      const day = `${from + (last.date.slice(5) < '09-01' ? 1 : 0)}-${last.date.slice(5) === '02-29' ? '02-28' : last.date.slice(5)}`;
      const value = from < seasonOf(last.date) ? soFar(marks, day) : null;
      return value === null ? [] : [{ season: `${from}-${String(from + 1).slice(2)}`, mm: value }];
    });
    season = { station: main.one.fr, station_ar: main.one.ar, km: round(main.km), mm, up_to: last.date, days_unknown: after.unknown, same_day_before: before, median_before: before.length >= 5 ? median(before.map((one) => one.mm)) : null, wetter_than: before.filter((one) => one.mm < mm).length, normal_year_mm: history[id]!.year };
  }
  return { last_sheet: last.date, stations: close, season };
}

function weatherOf(sky: FarmWeather, now: { date: string; minutes: number }): NonNullable<Answer['weather']> {
  return {
    days: sky.days.map(({ date, min, max, rain, wind, gusts, et0 }) => ({
      date, min_c: min, max_c: max, rain_mm: rain, wind_max_kmh: wind, gusts_kmh: gusts, evaporation_mm: et0 === null ? null : round(et0),
      risks: risks.filter((risk) => ({ frost: min <= limits.frost, near_frost: min > limits.frost && min <= limits.near, heat: max >= limits.heat, strong_wind: (gusts ?? 0) >= limits.gusts || wind >= limits.wind, heavy_rain: rain >= limits.rain })[risk]),
      spray_hours: sky.hours.some((one) => one.date === date && one.hour >= spraying.from && one.hour < spraying.to) || date === now.date ? sprayHours(sky.hours, date, now) : null,
    })),
    spray_limits: `Between ${clock(spraying.from)} and ${clock(spraying.to)}; wind ${spraying.calm} to ${spraying.wind} km/h; ${spraying.cold} to ${spraying.hot} °C; humidity ${spraying.dry}% or more; no rain in that hour and the ${spraying.rainFree} after it`,
  };
}

function waterOf(crop: Crop, sky: FarmWeather, today: string): Answer['water'] {
  const known = sky.days.filter(({ et0 }) => et0 !== null);
  if (!known.length || (!crop.kc && !crop.monthly)) return null;
  const month = Number(today.slice(5, 7));
  const evaporation = known.reduce((sum, { et0 }) => sum + et0!, 0);
  const rain = known.reduce((sum, one) => sum + one.rain, 0);
  const steps = crop.monthly ? [['this_month', crop.monthly[month - 1]!] as const] : [...(crop.bare && (month === 12 || month <= 2) ? [['bare', 0.2] as const] : []), ...(['start', 'full', 'end'] as const).map((stage, i) => [stage, crop.kc![i]!] as const)];
  return {
    days_counted: known.length, evaporation_mm: round(evaporation), rain_expected_mm: round(rain),
    needs: steps.map(([stage, coefficient]) => { const after = round(Math.max(0, evaporation * coefficient - rain)); return { stage, coefficient, uses_mm: round(evaporation * coefficient), after_rain_mm: after, m3_per_hectare: Math.round(after * 10) }; }),
  };
}

function pricesOf(crop: Crop, today: string): Answer['prices'] {
  return [
    ...(crop.price ?? []).flatMap((id) => official[id]!).map(({ premium, ...one }) => ({ ...one, kind: 'state' as const, ...(premium && { without_premium: one.dinars - premium.dinars, premium_until: premium.until }) })),
    ...(crop.foods ?? []).flatMap((id) => {
      const months = wholesale[id];
      const month = months && Object.keys(months).at(-1);
      return month ? [{ what: `${foods[id].en}, wholesale market of Tunis`, what_fr: `${foods[id].fr}, marché de gros de Tunis`, what_ar: `${foods[id].ar}، سوق الجملة بتونس`, kind: 'wholesale' as const, dinars: months[month]! / 1000, unit: 'kg', date: month, link: pages.market }] : [];
    }),
  ].filter(({ date }) => date <= today);
}

export async function farm(deps: Deps, { place, crop: asked, days }: z.infer<typeof input>): Promise<Answer> {
  const id = asked ? findCrop(asked) : null;
  const crop: Crop | null = id && crops[id];
  const { end, ...at } = point(place);
  const now = tunisNow(deps.now());
  const notes: string[] = [];
  const failed = (error: unknown) => { if (!(error instanceof ToolError)) throw error; return null; };
  const [saved, sky] = await Promise.all([
    getText(deps, 'The saved rain sheets', new URL(rainAt), 1800, '').then((text) => {
      let body: unknown;
      try { body = JSON.parse(text); } catch { body = null; }
      return expectShape('The saved rain sheets', rainShape, body);
    }).catch(failed),
    farmWeather(deps, at, days).catch(failed),
  ]);
  if (!saved && !sky) throw new ToolError('Neither the rain sheets nor the weather forecast can be read now. Say so, and do not guess them. Try again later.');
  const rain = saved && rainNear(saved, at);
  const weather = sky && weatherOf(sky, now);
  const coldest = sky && sky.days.reduce((x, y) => (y.min < x.min ? y : x));

  if (rain) {
    notes.push(`Rain: measured by the ministry’s gauges, on sheets up to the morning of ${rain.last_sheet}. The ministry does not publish one every day. Rain is local: a gauge a few kilometres away can differ a lot from the field.`);
    if (rain.season?.days_unknown) notes.push(`Season: some days after the last full bulletin (${saved!.bulletin.date}) have no sheet. Say "at least ${rain.season.mm} mm".`);
    if (daysBetween(rain.last_sheet, now.date) > 7) notes.push('The last rain sheet is more than a week old. Say so.');
    if (!rain.stations.length) notes.push('No gauge within 40 km. Say so; do not use a far one.');
  } else notes.push('The measured rain can’t be read now. Say so; do not guess it.');
  if (weather) {
    notes.push(`Spraying: the 19 km/h is the French limit (${pages.wind}), the other limits are our own, and no Tunisian rule was found. The label of the product comes first, for the weather, the protection, the distance to houses and water, and the days before harvest. Never name a product or a dose from this answer.`);
    notes.push('A forecast is for an area of several kilometres. On clear, calm nights a hollow can be 2 to 3 °C colder. For warnings, see the national weather service (INM, meteo.tn).');
    if (sky!.backup) notes.push('The weather comes from MET Norway, the backup source: today only from this hour on, and the evaporation is worked out from temperatures alone.');
  } else notes.push('The forecast can’t be read now, so the hours to spray, the cold and the water use are missing. Say so; do not guess them.');
  const water = crop && sky && waterOf(crop, sky, now.date);
  if (water) notes.push(`Water: FAO’s figures (${pages.water}) for a healthy, well-watered crop, times the evaporation of the forecast. It is what the crop uses, not what to irrigate: soil still wet from rain may be enough, and rain-fed crops live on less. Advise to look at the soil first.`);
  if (crop?.monthly) notes.push('Olive trees: the coefficients were measured in Spain, in groves where the trees cover 60% of the ground. Wide-spaced groves of the centre and south use less.');
  if (crop?.frost && coldest) notes.push(`Cold: the temperatures that harm this crop are FAO’s (${pages.frost}). They change with the variety and how long the cold lasts.`);
  const prices = crop ? pricesOf(crop, now.date) : [];
  if (prices.some(({ kind }) => kind === 'state')) notes.push('State prices: as the press reported them on the date given; a newer decision may exist. Wheat, barley: the full price held only until `premium_until`. Prices of the 2027 harvest are not known.');
  if (prices.some(({ kind }) => kind === 'wholesale')) notes.push('Wholesale: a monthly average in Tunis, not today’s price, and not what a farmer gets at the field. Always give the month.');
  if (crop && !prices.length) notes.push('No price on record for this crop. Say so.');
  const recent = daysBetween(dams.date, now.date) <= damsLast && dams.date <= now.date;
  notes.push('Not covered: the price of fertiliser, pests and diseases, and the soil. For advice on the spot: the farm advice office (CTV or CRDA) of the delegation.');

  return {
    place: end.name, governorate: end.governorate,
    crop: id && { id, name: crops[id].en, name_fr: crops[id].fr, name_ar: crops[id].ar },
    rain, weather, water,
    cold: crop?.frost && coldest ? { lowest_c: coldest.min, date: coldest.date, limits: crop.frost.map(({ part, c, to }) => ({ part, damage_from_c: c, worse_at_c: to ?? null, status: coldest.min <= c ? 'reached' as const : coldest.min <= c + 2 ? 'close' as const : 'safe' as const })) } : null,
    prices, dams: recent ? dams : null,
    source: { name: ['ONAGRI (rain)', ...(sky ? [`${sky.backup ? 'MET Norway' : 'Open-Meteo'} (forecast)`] : []), 'FAO (water, frost)'].join(', '), url: pages.rain, licence: `ONAGRI: no reuse terms found; reused as facts with their source and date.${sky ? ` Forecast: ${sky.source.url}, ${sky.source.licence}.` : ''} FAO: figures quoted with their source` },
    freshness: 'calculated',
    notes,
  };
}

export function registerFarm(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_farmers_day',
    {
      title: 'Farmer’s day in Tunisia',
      description:
        'For a field in Tunisia: the rain that gauges nearby really measured (last day, week, month, and since 1 September against past seasons), the hours fit for spraying, frost, heat and wind, what the crop uses in water, the state or wholesale price, and how full the dams are. ' +
        'For questions like "9addech sabbet el mtar fi Béja had el 3am?", "وقتاش نداوي الزيتون؟" or "faut-il irriguer mes tomates à Kairouan ?". For the weather of a town alone, use tunisia_weather.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (asked) => {
      const structuredContent = await farm(deps, asked);
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
