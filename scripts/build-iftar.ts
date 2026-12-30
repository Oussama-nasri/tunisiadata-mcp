// Works out iftar and the start of the fast for every day of the next Ramadan in the main towns.
// Doing this for each visitor would be slow, so the site reads the result. Run it when the dates change.
import { writeFileSync } from 'node:fs';
import { addDays, daysBetween, tunisNow } from '../src/core.ts';
import { iftarTimes } from '../src/iftar.ts';
import { places } from '../src/places.ts';
import { timetable } from '../src/timetable.ts';

const today = tunisNow(new Date()).date;
const season = timetable.ramadan.find(({ to }) => to >= today);
if (!season) throw new Error('The calendar has no Ramadan to come');
const days = Array.from({ length: daysBetween(season.from, season.to) + 1 }, (_, i) => addDays(season.from, i));
writeFileSync(new URL('../src/data/iftar.json', import.meta.url), `${JSON.stringify({ from: season.from, to: season.to, towns: iftarTimes(places, days) }, null, 1)}\n`);
console.log(`${places.length} towns, ${season.from} to ${season.to}`);
