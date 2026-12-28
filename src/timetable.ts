import trainData from './data/trains.json' with { type: 'json' };
import type { DayType, Span, Station, TrainData, Trip } from './data/types.ts';
import { addDays, ToolError } from './core.ts';
import { findPlace } from './places.ts';
import { distance, key } from './text.ts';

export const timetable = trainData as unknown as TrainData;
const stations = new Map(timetable.stations.map((station) => [station.id, station]));
const lines = new Map(timetable.lines.map((line) => [line.id, line]));
export const stationById = (id: string): Station => stations.get(id)!;
export const lineById = (id: string) => lines.get(id)!;

/** Station ids for a name. A city such as Sousse can have several. */
export function findStations(name: string): string[] {
  const wanted = key(name);
  const where = (match: (station: Station) => boolean) => timetable.stations.filter(match).map(({ id }) => id);

  // A city's own name means all its main stations, so it goes before the exact station name.
  const place = findPlace(name);
  if (place?.stations) return place.stations;
  // Official names win over aliases: "Ezzahra" is the Tunis suburb, not the stop in Mahdia.
  const exact = where((station) => key(station.fr) === wanted || key(station.ar) === wanted);
  if (exact.length) return exact;
  const alias = where((station) => station.aliases.some((other) => key(other) === wanted));
  if (alias.length === 1) return alias;
  if (place)
    throw new ToolError(`${place.name} has no station in the SNCFT timetable. Say so. Coaches are in tunisia_intercity_bus, louages in tunisia_louage, and the metro, TGM and buses of Tunis in tunisia_metro_bus.`);

  const close = timetable.stations
    .map((station) => {
      const names = [station.fr, station.ar, ...station.aliases].map(key);
      return {
        station,
        score: Math.min(...names.map((other) => (wanted.length > 2 && other.includes(wanted) ? 0 : distance(other, wanted)))),
      };
    })
    .filter(({ score }) => score <= Math.max(1, Math.floor(wanted.length / 3)))
    .sort((a, b) => a.score - b.score)
    .slice(0, 5)
    .map(({ station }) => station.fr);
  throw new ToolError(
    close.length
      ? `No exact station "${name}". Did the user mean ${close.join(', ')}? Call again with one of these names, or ask.`
      : `No SNCFT station "${name}". The town may have no train. For the metro, the TGM and buses of Tunis use tunisia_metro_bus, for coaches tunisia_intercity_bus.`,
  );
}

const inSpan = (spans: Span[], date: string) => spans.find(({ from, to }) => from <= date && date <= to);
export const holidayOn = (date: string) => inSpan(timetable.holidays, date);
export const ramadanOn = (date: string) => inSpan(timetable.ramadan, date);
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** SNCFT runs its Sunday service on public holidays. */
export function dayType(date: string): DayType {
  const day = weekday(date);
  if (day === 0 || holidayOn(date)) return 'sunday';
  return day === 6 ? 'saturday' : 'weekday';
}

/** "MON,WED" keeps only those days; "-WED,-SUN" removes them. */
function weekdayAllowed(rule: string | undefined, date: string): boolean {
  if (!rule) return true;
  const today = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][weekday(date)]!;
  const days = rule.split(',');
  if (days.includes(`-${today}`)) return false;
  const only = days.filter((day) => !day.startsWith('-'));
  return !only.length || only.includes(today);
}

export function runsOn(trip: Trip, date: string): boolean {
  const { valid_from, valid_to } = lineById(trip.line);
  if (date < valid_from || date > valid_to) return false;
  if (!trip.days.includes(dayType(date)) || !weekdayAllowed(trip.weekdays, date)) return false;
  // Some trains also stop on the eve of a holiday. The source data says it only in this label.
  return !(trip.runs.includes('veilles de fêtes') && holidayOn(addDays(date, 1)));
}

export interface Ride {
  trip: Trip;
  from: string;
  to: string;
  /** Minutes after midnight of the requested day. */
  departs: number;
  arrives: number;
}

/** The shortest ride on one train. A train can call at a station twice, on a detour. */
export function rideOn(trip: Trip, from: string[], to: string[]): Omit<Ride, 'trip'> | undefined {
  let best: Omit<Ride, 'trip'> | undefined;
  trip.calls.forEach(([start, , departs], i) => {
    if (!from.includes(start)) return;
    const end = trip.calls.slice(i + 1).find(([stop]) => to.includes(stop));
    if (end && (!best || end[1] - departs < best.arrives - best.departs))
      best = { from: start, to: end[0], departs, arrives: end[1] };
  });
  return best;
}

/** Direct rides leaving on `date`, including trains that left the evening before. */
export function ridesOn(from: string[], to: string[], date: string): Ride[] {
  const rides: Ride[] = [];
  for (const trip of timetable.trips) {
    const ride = rideOn(trip, from, to);
    if (!ride) continue;
    for (const [day, shift] of [[date, 0], [addDays(date, -1), 1440]] as const) {
      const departs = ride.departs - shift;
      if (departs >= 0 && departs < 1440 && runsOn(trip, day))
        rides.push({ ...ride, trip, departs, arrives: ride.arrives - shift });
    }
  }
  return rides.sort((a, b) => a.departs - b.departs || a.arrives - b.arrives);
}
