import * as z from 'zod';
import governoratesOf from './data/places.json' with { type: 'json' };
import list from './data/stations.json' with { type: 'json' };
import { clean, key } from './text.ts';

// The ministry's rain sheets (onagri.nat.tn) are PDFs. Poppler's pdftotext turns them into text, and this file into figures.
// Many are set in "Sultan", a font from before Unicode: what the eye reads as "عين دراهم" is stored as "Üâ]<°Â".
// This table gives each of its signs the letters that it draws. It was worked out from the sheets themselves,
// where the same stations also appear in real Arabic letters.
const signs: Record<string, string> = Object.fromEntries(
  [
    'ا]^', 'بefgh', 'تijkl', 'ثmnop', 'جqrst', 'حuvwx', 'خ}~|', 'د‚\uf265', 'ذ„ƒ', 'ر…†', 'ز‡ˆ', 'س‰Š‹Œ', 'ش\uf271\uf272\uf273\uf274', 'ص‘’“', 'ض–”',
    'ط_½Ş\uf263\uf27f', 'ظ¿', 'عÂÃ', 'غÆÇ', 'فÊËÌÍ', 'قÎÏÐÑ', 'كÒÓÔ', 'لÖ×ØÙ', 'مÚÛÜÝ', 'نÞßàá', 'هâãäå', 'وæç', 'يèéêë', 'ةíì', 'ءð', 'ىï', 'ئòñ',
  ].flatMap((line) => [...line].slice(1).map((sign) => [sign, line[0]!])),
);
Object.assign(signs, {
  '<': ' ', '\uf220': ' ', '{': '', _: 'أ', '÷': 'لا', ø: 'لا', ù: 'لأ', '°': 'ين', '¹': 'لم', '\uf205': 'لم', '¢': 'لج', '£': 'لح', '¤': 'لخ', '\uf210': 'لمح',
  '¥': 'مج', '·': 'حم', '³': 'تم', '¸': 'خم', '§': 'مخ', '\uf215': 'بر', '\uf217': 'ير', '\uf21f': 'ني', '\uf21a': 'له', '\uf201': 'لله',
});
const marks = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
/** Both kinds of letters, back in reading order. pdftotext -bbox gives the signs as they stand on the page, from left to right. */
export function read(drawn: string): string {
  const old = !/[\u0621-\u064a\ufb50-\ufefc]/.test(drawn);
  return [...drawn.replace(marks, '')].reverse().map((sign) => (old ? signs[sign] ?? sign : sign)).join('').normalize('NFKC')
    .replace(/[\u0640\u064b-\u065f]/g, '').replace(/ھ/g, 'ه').replace('31K', 'ك 13').replace(/ ?[I‐–-] ?/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Without what sheets write in several ways: hamzas, spaces, articles. */
export const bare = (name: string) => key(name.replace(/[إأآ]/g, 'ا')).replaceAll(' ', '');

export interface Row { governorate: string; station: string; mm: number }
const number = /^\d{1,3}(?:[.,]\d+)?$/;
const unescape = (text: string) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
/** The 24 governorates as the sheets write them, without spaces or article (see `bare`). */
const governorates = new Map(['أريانة', 'باجة', 'بن عروس', 'بنزرت', 'تطاوين', 'توزر', 'تونس', 'جندوبة', 'زغوان', 'سليانة', 'سوسة', 'سيدي بوزيد', 'صفاقس', 'قابس', 'قبلي', 'القصرين', 'قفصة', 'القيروان', 'الكاف', 'مدنين', 'المنستير', 'منوبة', 'المهدية', 'نابل'].map((name) => [bare(name), name]));
/** A sheet of the day, from `pdftotext -bbox-layout`: the stations where it rained in the last 24 hours, under their governorate. Throws when it can't be read whole. */
export function sheet(xml: string): Row[] {
  const rows: Row[] = [];
  let governorate: string | undefined;
  for (const [, width, page] of xml.matchAll(/<page width="([\d.]+)"[^>]*>([\s\S]*?)<\/page>/g)) {
    const items = [...page!.matchAll(/<line [^>]*>([\s\S]*?)<\/line>/g)].map(([, line]) => {
      const words = [...line!.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)<\/word>/g)];
      const at = (i: number) => words.map((word) => Number(word[i]));
      return { x: (Math.min(...at(1)) + Math.max(...at(3))) / 2 / Number(width), y: (Math.min(...at(2)) + Math.max(...at(4))) / 2, text: unescape(words.map((word) => word[5]).join(' ')).trim() };
    }).sort((a, b) => a.y - b.y);
    const found = items.filter(({ text }) => number.test(text)).flatMap((value) => {
      const name = items.filter((one) => one.x > value.x + 0.05 && Math.abs(one.y - value.y) < 6 && !number.test(one.text)).sort((a, b) => Math.abs(a.y - value.y) - Math.abs(b.y - value.y))[0];
      return name ? [{ value, name }] : [];
    });
    // The column of the governorates stands to the right of the stations.
    const column = found.map(({ name }) => name.x).sort((a, b) => a - b)[found.length >> 1] ?? 1;
    const heads = items.flatMap(({ x, y, text }) => {
      const name = x > column + 0.08 && governorates.get(bare(read(text)));
      return name ? [{ y, name }] : [];
    });
    for (const { value, name } of found) {
      governorate = heads.filter(({ y }) => y < value.y - 3).at(-1)?.name ?? governorate;
      const station = read(name.text);
      if (!governorate || !/^[\u0621-\u064a\d ]+$/.test(station)) throw new Error(`A row can't be read: ${governorate} / ${station}`);
      rows.push({ governorate, station, mm: Number(value.text.replace(',', '.')) });
    }
  }
  if (!rows.length) throw new Error('No row could be read');
  return rows;
}

export interface Total { station: string; today: number; month: number; month_normal: number; season: number; season_normal: number; last_season: number; year_normal: number }
/** A full bulletin, from `pdftotext -layout`: every main station, with its rain since 1 September. */
export function bulletin(text: string): Total[] {
  return text.replace(marks, '').split('\n').flatMap((line) => {
    const words = line.replace(/!?#\S+/g, '-1%').trim().split(/\s+/);
    const count = words.findIndex((word) => !/^-?\d+(?:,\d+)?%?$/.test(word));
    if (count !== 13) return [];
    const [, year_normal, , , last_season, , , season_normal, season, , month_normal, month, today] = words.map((word) => Number(word.replace(',', '.').replace('%', '')));
    const station = words.slice(13).join(' ').normalize('NFKC').replace(/[\u0640*]/g, '').trim();
    return [{ station, today: today!, month: month!, month_normal: month_normal!, season: season!, season_normal: season_normal!, last_season: last_season!, year_normal: year_normal! }];
  });
}
export const average = (station: string) => /^المعدل$/.test(station);

export interface Station { ar: string; governorate: string; fr: string; lat: number | null; lon: number | null; /** Other spellings on the sheets. */ also?: string[]; /** Its name on the full bulletins, for the 123 main stations. */ bulletin?: string }
export const stations = list as Station[];
const arabic = new Map(governoratesOf.map(({ ar, fr }) => [bare(ar), fr]));
const spellings = (one: Station) => [one.ar, ...(one.also ?? [])].map(bare);
/** Whether the letters of `part` all stand in `whole`, in this order: some sheets lose letters ("الم دة" for "الميدة"). */
const inside = (part: string, whole: string) => { let at = 0; for (const letter of whole) if (letter === part[at]) at++; return at === part.length; };
/** The station of a row, by its place in the list. Undefined when none fits, or several do. */
export function stationOf({ governorate, station }: Pick<Row, 'governorate' | 'station'>): number | undefined {
  const name = bare(station);
  const near = stations.flatMap((one, i) => (one.governorate === arabic.get(bare(governorate)) ? [{ i, names: spellings(one) }] : []));
  const exact = near.find(({ names }) => names.includes(name));
  if (exact) return exact.i;
  const left = bare(station.replace(/(^| )ال(?= )/g, '$1')); // an article cut off from its word
  const worn = near.filter(({ names }) => names.some((whole) => left.length >= 3 && left.length >= whole.length * 0.5 && inside(left, whole)));
  return worn.length === 1 ? worn[0]!.i : undefined;
}

const months = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
/** The sheets on a page of the ministry: the day in the title, and the link. */
export function links(html: string): { date: string; link: string }[] {
  const found = new Map<string, string>();
  for (const [, link, title] of html.matchAll(/<a\s+href="(https:\/\/www\.onagri\.nat\.tn\/uploads\/[^"]+\.pdf)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const [, day, month, year] = clean(title!).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/(\d{1,2})(?:er)? ([a-z]+) (20\d\d)/) ?? [];
    const at = months.indexOf(month ?? '');
    if (at >= 0) found.set(`${year}-${String(at + 1).padStart(2, '0')}-${day!.padStart(2, '0')}`, link!);
  }
  return [...found].map(([date, link]) => ({ date, link })).sort((a, b) => a.date.localeCompare(b.date));
}

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const link = z.string().startsWith('https://www.onagri.nat.tn/');
const millimetres = z.number().min(0).max(600);
/** One day: [station, mm] for every station with rain. `other` counts the rows whose station we don't know. */
export const daySheet = z.object({ date: day, link, rain: z.array(z.tuple([z.string(), millimetres])), other: z.number(), main: z.literal(true).optional().describe('From a full bulletin, which has the main stations only') });
/** What the robot saves. Stations go by "governorate/French name", so that the list may grow. */
export const rainShape = z.object({
  read: day.describe('The last day the ministry’s page was read'),
  bulletin: z.object({ date: day, link, season: z.record(z.string(), z.number().min(0).max(4000)) }).describe('The last full bulletin: mm since 1 September, the morning of `date` included'),
  sheets: z.array(daySheet),
  unread: z.array(z.object({ date: day, link })).describe('Sheets that could not be read'),
});
export type Rain = z.infer<typeof rainShape>;
export type DaySheet = z.infer<typeof daySheet>;
export const idOf = ({ governorate, fr }: Station) => `${governorate}/${fr}`;

/** A sheet of either kind, as it is saved. */
export function daily(date: string, link: string, layout: string, boxes: () => string): { sheet: DaySheet; season?: Record<string, number> } {
  const totals = bulletin(layout);
  if (totals.length > 100) {
    const main = stations.filter((one) => one.bulletin).flatMap((one) => {
      const row = totals.find(({ station }) => bare(station) === bare(one.bulletin!));
      return row ? [{ id: idOf(one), row }] : [];
    });
    if (main.length < 115) throw new Error(`Only ${main.length} main stations on the bulletin`);
    return { sheet: { date, link, rain: main.filter(({ row }) => row.today > 0).map(({ id, row }) => [id, row.today]), other: 0, main: true }, season: Object.fromEntries(main.map(({ id, row }) => [id, row.season])) };
  }
  const rows = sheet(boxes()).map((row) => ({ row, at: stationOf(row) }));
  const known = rows.flatMap(({ row, at }) => (at === undefined ? [] : [[idOf(stations[at]!), row.mm] as [string, number]]));
  if (known.length < rows.length * 0.8) throw new Error('Too many stations are not recognised');
  return { sheet: { date, link, rain: [...new Map(known)], other: rows.length - known.length } };
}
export const writeRain = ({ read, bulletin: full, sheets, unread }: Rain) => `{\n"read": "${read}",\n"bulletin": ${JSON.stringify(full)},\n"unread": ${JSON.stringify(unread)},\n"sheets": [\n${sheets.map((one) => JSON.stringify(one)).join(',\n')}\n]\n}\n`;
