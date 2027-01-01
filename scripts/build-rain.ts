// Builds src/data/rain.json: what each main station had measured since 1 September, on the same dates of past seasons.
// Source: the daily rain bulletins on onagri.nat.tn. Download one for the 10th, the 20th and the last day of each month
// (or the day nearest to it) as <folder>/<date>.pdf, then: node scripts/build-rain.ts <folder>
import { execFile } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { daysBetween } from '../src/core.ts';
import { bare, bulletin, idOf, stations } from '../src/rain.ts';

const folder = process.argv[2];
if (!folder) throw new Error('Usage: node scripts/build-rain.ts <folder of bulletins>');
const main = stations.filter((one) => one.bulletin);
const last = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
/** 36 dates of a season, from 10 September to 31 August. */
const dates = (from: number) => Array.from({ length: 36 }, (_, i) => {
  const month = ((8 + Math.floor(i / 3)) % 12) + 1;
  const year = from + (month < 9 ? 1 : 0);
  return `${year}-${String(month).padStart(2, '0')}-${[10, 20, last(year, month)][i % 3]}`;
});
type Totals = Map<string, number>;
const normal = new Map<string, number>();
const read = new Map<string, Totals>();
// Some links of the archive answer with an error page instead of a PDF: those dates stay empty.
const files = readdirSync(folder).filter((name) => name.endsWith('.pdf') && readFileSync(join(folder, name)).subarray(0, 4).toString() === '%PDF').sort().reverse();
const texts = new Map<string, string>();
const waiting = [...files];
await Promise.all([1, 2, 3].map(async () => {
  for (let name = waiting.pop(); name; name = waiting.pop()) texts.set(name, (await promisify(execFile)('pdftotext', ['-layout', join(folder, name), '-'], { maxBuffer: 20_000_000 })).stdout);
}));
for (const name of files) {
  const rows = bulletin(texts.get(name)!);
  if (rows.length < 100) { console.log(`${name}: only ${rows.length} rows, left out`); continue; }
  const totals: Totals = new Map();
  for (const one of main) {
    const named = rows.filter(({ station }) => bare(station) === bare(one.bulletin!));
    if (named.length === 1 && !normal.has(idOf(one))) normal.set(idOf(one), named[0]!.year_normal);
    // Some years' files spoil letters. A station is then known by its yearly normal, when no other has the same.
    const year = normal.get(idOf(one));
    const row = named.length === 1 ? named[0]! : rows.filter((other) => other.year_normal === year).length === 1 && [...normal.values()].filter((other) => other === year).length === 1 ? rows.find((other) => other.year_normal === year)! : undefined;
    if (row && row.year_normal === year) totals.set(idOf(one), row.season);
  }
  read.set(name.slice(0, 10), totals);
}
// The files of the season 2014-15 carry wrong dates.
const seasons = Array.from({ length: 11 }, (_, i) => 2015 + i);
let gaps = 0;
const series = (id: string) => seasons.map((from) => {
  const line = dates(from).map((date) => {
    const near = [...read].filter(([day, totals]) => totals.has(id) && Math.abs(daysBetween(day, date)) <= 3).sort(([a], [b]) => Math.abs(daysBetween(a, date)) - Math.abs(daysBetween(b, date)))[0];
    return near ? Math.round(near[1].get(id)!) : null;
  });
  // A total since September can only grow. A figure that breaks this is a slip of the sheet, and is left out.
  return line.map((value, i) => {
    if (value === null) { gaps++; return null; }
    const before = Math.max(0, ...line.slice(Math.max(0, i - 2), i).map((other) => other ?? 0));
    const after = Math.min(Infinity, ...line.slice(i + 1, i + 3).map((other) => other ?? Infinity));
    if ((value > after + 1 && !(before > after)) || (value < before - 1 && after >= before - 1)) { slips.push(`${id} ${from} #${i}: ${before} ${value} ${after}`); return null; }
    return value;
  });
});
const slips: string[] = [];
const out = Object.fromEntries(main.map((one) => [idOf(one), { year: normal.get(idOf(one))!, seasons: series(idOf(one)) }]));
writeFileSync(new URL('../src/data/rain.json', import.meta.url), `{\n"first": ${seasons[0]},\n"stations": {\n${Object.entries(out).map(([id, value]) => `${JSON.stringify(id)}: ${JSON.stringify(value)}`).join(',\n')}\n}\n}\n`);
console.log(`${read.size} bulletins, ${main.length} stations, ${gaps} gaps of ${main.length * seasons.length * 36}, ${slips.length} slips`);
console.log(slips.slice(0, 40).join('\n'));
