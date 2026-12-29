// Turns Thniya's SNCFT timetables (YAML + CSV) into the one JSON file the server reads.
//   git clone --depth 1 https://github.com/mohamedelhafi/thniya
//   npm run data:trains -- ./thniya
// Thniya transcribed the timetables from the posters SNCFT publishes. Its database is under
// ODbL 1.0, so the generated file is too: see src/data/LICENSE.md.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { DayType, Line, Station, TrainData, Trip } from '../src/data/types.ts';

const repo = process.argv[2];
if (!repo) throw new Error('Usage: npm run data:trains -- <path to a clone of thniya>');
const root = join(repo, 'data/src');
const read = (...path: string[]) => parse(readFileSync(join(root, ...path), 'utf8'));

function minutes(text: string): number {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(text.trim());
  if (!match) throw new Error(`Bad time "${text}"`);
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Split one CSV row; a quoted cell may contain commas. */
const cells = (row: string) =>
  [...row.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] ?? m[2] ?? '').trim());

const dayTypes: Record<string, DayType> = {
  OUVRABLE: 'weekday',
  SAMEDI: 'saturday',
  DIMANCHE: 'sunday',
};
const lines: Line[] = [];
const trips: Trip[] = [];
const used = new Set<string>();

for (const file of readdirSync(join(root, 'networks/sncft/lines')).sort()) {
  const line = read('networks/sncft/lines', file);
  if (line.status !== 'active') continue;
  const [version, ...others] = line.schedule.versions;
  if (others.length) throw new Error(`${file}: several timetable versions are not supported`);
  if (line.schedule.no_service) throw new Error(`${file}: no_service is not supported`);
  lines.push({
    id: line.id,
    name: (line.long_name ?? line.name).fr,
    valid_from: String(version.valid_from),
    valid_to: String(version.valid_to),
  });
  // Every current grid is NORMAL/TOUS. Fail loudly when a Ramadan or summer grid appears,
  // because the server must then learn to choose between them.
  const folder = join(root, 'networks/sncft', line.schedule.source_dir, version.id);
  const periods = readdirSync(folder);
  if (periods.join() !== 'NORMAL' || readdirSync(join(folder, 'NORMAL')).join() !== 'TOUS')
    throw new Error(`${file}: new kind of timetable (${periods})`);

  for (const grid of readdirSync(join(folder, 'NORMAL/TOUS'))) {
    if (!grid.endsWith('.csv')) throw new Error(`${file}: ${grid} is not a CSV grid`);
    const rows = readFileSync(join(folder, 'NORMAL/TOUS', grid), 'utf8')
      .split(/\r?\n/)
      .filter((row) => row.trim())
      .map(cells);
    const uneven = rows.find((row) => row.length !== rows[0]!.length);
    if (uneven) throw new Error(`${file} ${grid}: row ${uneven[0]} has the wrong number of cells`);
    const directive = (name: string, column: number) =>
      rows.find((row) => row[0] === name)?.[column] || undefined;

    rows[0]!.slice(1).forEach((train, index) => {
      const column = index + 1;
      const calls: Trip['calls'] = [];
      for (const row of rows.slice(1)) {
        const cell = row[column];
        if (row[0]!.startsWith('@') || !cell || cell === '|') continue; // "|" = passes, no stop
        const [arrival, departure = arrival] = cell.split('/').map(minutes);
        const previous = calls.at(-1);
        if (previous && arrival! < previous[2]) throw new Error(`${file} train ${train}: time runs backwards`);
        calls.push([row[0]!, arrival!, departure!]);
        used.add(row[0]!);
      }
      const code = directive('@jours', column);
      const rule = line.day_codes[code!];
      if (!rule) throw new Error(`${file} train ${train}: unknown day code ${code}`);
      const weekdays = directive('@days', column);
      trips.push({
        line: line.id,
        train,
        days: rule.days.map((day: string) => dayTypes[day]!),
        ...(weekdays && { weekdays }),
        runs: rule.label.fr,
        calls,
      });
    });
  }
}

const places: any[] = ['places/sncft/gares.yaml', 'places/grand-tunis/banlieue-sud-gares.yaml'].flatMap((file) => read(file));
const stations: Station[] = places
  .filter((place) => used.has(place.id))
  .map(({ id, name, aliases, lat, lon }) => ({ id, fr: name.fr, ar: name.ar, aliases: aliases ?? [], lat, lon }));
const missing = [...used].filter((id) => !stations.some((station) => station.id === id));
if (missing.length) throw new Error(`Stations without a place: ${missing}`);

/** Dates the Mufti has announced, where the open data still has the estimate. */
const announced: Record<string, { from: string; to: string }> = { 2026: { from: '2026-02-19', to: '2026-03-19' } };

const holidays: TrainData['holidays'] = [];
const ramadan: TrainData['ramadan'] = [];
for (const year of [2026, 2027]) {
  if (!existsSync(join(root, `calendar/years/${year}.yaml`))) continue;
  for (const event of read(`calendar/years/${year}.yaml`).events) {
    const span = {
      from: String(event.from ?? event.date),
      to: String(event.to ?? event.date),
      name: event.name.fr as string,
      estimated: event.status !== 'confirmed',
    };
    if (event.kind === 'holiday') holidays.push(span);
    if (event.id === 'RAMADAN') ramadan.push(announced[year] ? { ...span, ...announced[year], estimated: false } : span);
  }
}

const commit = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const data: TrainData = { commit, stations, lines, trips, holidays, ramadan };
writeFileSync(new URL('../src/data/trains.json', import.meta.url), `${JSON.stringify(data)}\n`);
console.log(`${lines.length} lines, ${stations.length} stations, ${trips.length} trains, commit ${commit.slice(0, 7)}`);
