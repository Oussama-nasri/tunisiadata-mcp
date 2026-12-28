// Makes the two JSON files of the metro, TGM, city buses and coaches that the server reads.
//   git clone --depth 1 https://github.com/mohamedelhafi/thniya
//   npm run data:buses -- ./thniya
// Times of the city lines: TRANSTU's posters, copied by hand into scripts/transtu. Times and distances of
// the coaches: SNTRI's own site, in scripts/sntri. Thniya gives the order of the stops, their positions and
// their Arabic names. Its database is under ODbL 1.0, so both files are too: see src/data/LICENSE.md.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { Call, CityData, CityLine, CityTimes, CoachData, Governorate, Stop } from '../src/data/types.ts';
import { loose } from '../src/text.ts';

const repo = process.argv[2];
if (!repo) throw new Error('Usage: npm run data:buses -- <path to a clone of thniya>');
const root = join(repo, 'data/src');
const read = (path: string) => parse(readFileSync(join(root, path), 'utf8'));
const rows = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').split('\n').filter((row) => row.trim() && !row.startsWith('# '));
const metres = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => Math.hypot((a.lat - b.lat) * 111_200, (a.lon - b.lon) * 111_200 * Math.cos((a.lat * Math.PI) / 180));
const save = (file: string, data: unknown) => writeFileSync(new URL(`../src/data/${file}`, import.meta.url), JSON.stringify(data) + '\n');
interface Spot { id: string; name: { fr: string; ar: string }; aliases?: unknown[]; lat: number; lon: number }

// City lines.
const spots = new Map<string, Spot>(['metro-stations', 'tgm-stations', 'bus-transtu'].flatMap((file) => (read(`places/grand-tunis/${file}.yaml`) as Spot[]).map((spot) => [spot.id, spot] as const)));
const letters: Record<string, string> = { أ: 'A', ا: 'A', ب: 'B', ت: 'C', ث: 'D', ج: 'E', خ: 'F', ق: 'G', ح: 'H', ط: 'T', ص: 'P' };
const folder = 'networks/transtu/lines';
const known = new Map(readdirSync(join(root, folder)).map((file) => { const line = read(`${folder}/${file}`); return [line.mode === 'BUS' ? line.public_code as string : `rail ${line.public_code.replace(/^M/, '')}`, line]; }));

/** French names of ends that only the poster gives, in Arabic. */
const french: Record<string, string> = {
  'قلعة الأندلس': 'Kalaat El Andalous', 'أريانة البرارجة': 'Ariana Bararja', 'نور جعفر': 'Nour Jaafar', 'الشرقية': 'Charguia', 'دائري وسط العاصمة عبر محمد 5': 'Circulaire centre-ville par Mohamed V',
  'دائري وسط العاصمة عبر 9 أفريل': 'Circulaire centre-ville par 9 Avril', 'صلامبو': 'Salammbô', 'مرسى قمرت': 'Marsa Gammarth', 'رواد الشاطئ': 'Raoued Plage', 'حي التضامن': 'Cité Ettadhamen', 'مستودع الزهروني': 'Dépôt Zahrouni',
  'حي الزهور 5': 'Cité Ezzouhour 5', 'حي 20 مارس': 'Cité 20 Mars', 'دوار هيشر': 'Douar Hicher', 'معهد قرطاج': 'Lycée de Carthage', 'منجي سليم': 'Mongi Slim', 'مستشفى طبربة': 'Hôpital de Tebourba', 'قرطاج': 'Carthage', 'حي النصر': 'Cité Ennasr',
  'ميناء حلق الوادي': 'Port de La Goulette', 'قرية جعفر': 'Village Jaafar', 'برج النور': 'Borj Ennour', 'عمر المختار': 'Omar El Mokhtar', 'قريعات': 'Griaat', 'طيب المهيري': 'Taieb Mhiri', '20 مارس': '20 Mars', 'سجن المرناقية': 'Prison de Mornaguia',
  'المنطقة الصناعية منوبة': 'Zone industrielle de Manouba', 'البحيرة - الكرم': 'Le Lac – Le Kram', 'الانطلاقة': 'El Intilaka', 'المرسى': 'La Marsa', 'حي التحرير': 'Cité Ettahrir', 'منصورة': 'Mansoura',
};

const stops: Stop[] = [];
const seen = new Map<string, number>();
/** One number for a stop. The same name less than 400 m away is the same stop: across the street, or metro and bus. */
function stop(id: string): number {
  if (seen.has(id)) return seen.get(id)!;
  const spot = spots.get(id);
  if (!spot) throw new Error(`Unknown stop ${id}`);
  // "محطة الترابط أريانة" is "Ariana interchange station": people say Ariana.
  // The bus station in the centre is on Avenue de Carthage, far from the town of Carthage.
  const ar = spot.name.fr === 'Avenue de Carthage' ? 'شارع قرطاج' : spot.name.ar.replace(/^محطة (?:الترابط )?(?=\S)/, '').replace(/\s+/g, ' ').trim();
  const fr = spot.name.fr.replace(/\s+/g, ' ').trim();
  // Some aliases are notes in brackets, cut in two. Only clean names stay.
  const aliases = (spot.aliases ?? []).map(String).filter((name) => name !== 'Les Abattoirs' && /^[^()]{4,}$/.test(name) && !/OSM|plan |^ex-/.test(name));
  let index = stops.findIndex(([name, , , lat, lon]) => loose(name) === loose(fr) && metres({ lat, lon }, spot) < 400);
  if (index < 0) index = stops.push([fr, ar, [], +spot.lat.toFixed(5), +spot.lon.toFixed(5)]) - 1;
  const names = stops[index]!;
  for (const name of [...aliases, ar]) if (![names[0], names[1], ...names[2]].some((other) => loose(other) === loose(name))) names[2].push(name);
  seen.set(id, index);
  return index;
}

const lines: CityLine[] = [];
let station: [string, string] | null = null;
let last = '';
let metro = false;
for (const row of rows('./transtu/winter-2026-2027.txt')) {
  if (row.startsWith('## ')) {
    const [file, fr, ar] = row.slice(3).split('|').map((cell) => cell.trim());
    station = fr && ar ? [fr, fr === 'Avenue de Carthage' ? 'شارع قرطاج' : ar] : null;
    metro = file!.startsWith('Metro');
    continue;
  }
  const [ar, towards, cells] = row.split('|').map((cell) => cell.trim()) as [string, string, string];
  if (cells !== '=') last = cells;
  const values = last.split(/\s+/).map((cell) => (cell === '-' ? null : cell));
  if (values.length !== 5 || values.slice(0, 4).some((time) => time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) throw new Error(`Bad row: ${row}`);
  const airport = ar === 'المطار';
  const line = airport ? 'Aéroport' : [...ar].map((letter) => letters[letter] ?? letter).join('');
  if (/[ء-ي]/.test(line)) throw new Error(`Unknown letter: ${ar}`);
  const source = known.get(metro ? `rail ${line}` : line);
  const long = source?.long_name?.fr?.split(' – ') as string[] | undefined;
  const longAr = source?.long_name?.ar?.split(' – ') as string[] | undefined;
  const to = long && long.length > 1 ? long.at(-1)! : french[towards];
  if (!to) throw new Error(`No French name for ${ar}: ${towards}`);
  const list = (id: string) => (source?.patterns.find((pattern: { direction: string }) => pattern.direction === id || pattern.direction === (id === 'ALLER' ? 'BANLIEUE' : 'CENTRE'))?.stops ?? []).map(stop).filter((item: number, i: number, all: number[]) => item !== all[i - 1]) as number[];
  const out = list('ALLER');
  const back = list('RETOUR');
  const from = metro && long && longAr ? [long[0]!, longAr[0]!] as [string, string] : station ?? (long && longAr && long.length > 1 ? [long[0]!, longAr[0]!.replace(/^محطة الترابط /, '')] as [string, string] : null);
  lines.push({ line, ar, mode: line === 'TGM' ? 'tgm' : metro ? 'metro' : 'bus', from, to: [to, towards], times: [...values.slice(0, 4), values[4] ? Number(values[4]) : null] as CityTimes, out, back: back.length ? back : [...out].reverse() });
}
const at = stops.map(([, , , lat, lon]) => ({ lat, lon }));
const near = at.map((spot, i) => at.flatMap((other, j) => (i !== j && metres(spot, other) < 200 ? [j] : [])));
const commit = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
save('city.json', { commit, stops, near, lines } satisfies CityData);

// Coaches.
const letter = (name: string) => name.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
const halts = ['arrets', 'gares-tunis'].flatMap((file) => read(`places/sntri/${file}.yaml`) as Spot[]);
const byName = new Map<string, Spot>();
for (const spot of halts) for (const name of [spot.id.slice(6), spot.name.fr, ...(spot.aliases ?? []).map(String)]) if (!byName.has(letter(name))) byName.set(letter(name), spot);
// Two stops of one name: which line calls at which, from Thniya's lists.
const twins = new Map<string, Set<string>>();
for (const file of readdirSync(join(root, 'networks/sntri/lines'))) { const line = read(`networks/sntri/lines/${file}`); twins.set(line.public_code, new Set(line.patterns.flatMap((pattern: { stops: string[] }) => pattern.stops))); }
const extra: Record<string, Stop> = { DJEBBA: ['Djebba', 'جبة', [], 36.4747, 9.0836], 'SIDI SMAIL': ['Sidi Smail', 'سيدي إسماعيل', [], 36.61, 9.12] };

const halls: Stop[] = [];
const place = new Map<string, number>();
const left = new Set<string>();
function hall(name: string, line: string): number | undefined {
  let spot = byName.get(letter(name));
  const own = twins.get(line);
  if (spot && own && !own.has(spot.id)) spot = halts.find((other) => own.has(other.id) && other.id.startsWith(`${spot!.id}-`)) ?? spot;
  const id = spot?.id ?? name;
  if (place.has(id)) return place.get(id)!;
  const made: Stop | undefined = spot ? (spot.name.ar ? [spot.name.fr, spot.name.ar, (spot.aliases ?? []).map(String), +spot.lat.toFixed(5), +spot.lon.toFixed(5)] : undefined) : extra[name];
  if (!made) { left.add(name); return undefined; }
  place.set(id, halls.push(made) - 1);
  return place.get(id);
}
const minutes = (time: string) => { const match = /^(\d\d?):(\d\d)$/.exec(time); if (!match) throw new Error(`Bad time ${time}`); return Number(match[1]) * 60 + Number(match[2]); };
const trips: CoachData['trips'] = [];
const broken: string[] = [];
const coach = rows('./sntri/2026-12-28.txt').join('\n').split('## ').filter(Boolean).map((block) => block.trim().split('\n'));
const slips: string[] = [];
const towns = new Set((JSON.parse(readFileSync(new URL('../src/data/places.json', import.meta.url), 'utf8')) as Governorate[]).flatMap(({ fr, cities }) => [fr, ...cities.map((city) => city.fr)]).map((name) => letter(name.normalize('NFD').replace(/\p{M}/gu, ''))));
const busy = new Map<string, number>();
for (const [, ...table] of coach) for (const row of table) { const name = row.split(' | ')[0]!; busy.set(name, (busy.get(name) ?? 0) + 1); }
for (const [head, ...table] of coach) {
  const [line, not_on] = head!.split(' x ') as [string, string?];
  const cells = table.map((row) => row.split(' | ') as [string, string, string, string]);
  const length = Number(cells.at(-1)![1]);
  for (const way of ['out', 'back'] as const) {
    const calls = (way === 'out' ? cells : [...cells].reverse()).map(([name, km, out, back]) => ({ name, at: minutes(way === 'out' ? out : back), km: way === 'out' ? Number(km) : length - Number(km) }));
    // The site has typing slips: a stop hours away from its neighbours, or before the one it follows. Keep the
    // longest chain of stops whose times go forward, at most four hours apart. Between two stops, the town or the busier one stays.
    const best: { weight: number; from: number }[] = [];
    calls.forEach((call, i) => {
      best[i] = { weight: 0, from: -1 };
      for (let j = 0; j < i; j++) if ((call.at - calls[j]!.at + 1440) % 1440 <= 240 && best[j]!.weight > best[i]!.weight) best[i] = { weight: best[j]!.weight, from: j };
      best[i]!.weight += 1 + (towns.has(letter(call.name)) ? 0.5 : 0) + busy.get(call.name)! / 1000;
    });
    const chain: typeof calls = [];
    for (let i = best.reduce((top, item, j) => (item.weight > best[top]!.weight ? j : top), 0); i >= 0; i = best[i]!.from) chain.unshift(calls[i]!);
    if (chain.length < calls.length * 0.7) { broken.push(`${line} ${way}`); continue; }
    slips.push(...calls.filter((call) => !chain.includes(call)).map((call) => `${line} ${way} ${call.name}`));
    let time = chain[0]!.at;
    const kept: Call[] = [];
    chain.forEach((call, i) => {
      if (i) time += (call.at - chain[i - 1]!.at + 1440) % 1440;
      const id = hall(call.name, line);
      if (id !== undefined) kept.push([id, time, call.km]);
    });
    trips.push({ line, ...(not_on && { not_on }), calls: kept });
  }
}
save('coaches.json', { read: '2026-12-28', stops: halls, trips } satisfies CoachData);
console.log(`City: ${lines.length} lines, ${lines.filter((line) => line.out.length).length} with a list of stops, ${stops.length} stops. Coaches: ${trips.length} departures, ${halls.length} stops.`);
console.log('Coach stops left out, for want of an Arabic name:', [...left].join(', '), '\nStops left out, for a time that contradicts its neighbours:', slips.join(', '), '\nDepartures left out, because the times run backwards:', broken.join(', '));
