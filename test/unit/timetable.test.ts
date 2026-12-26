import { expect, test } from 'vitest';
import { dayType, findStations, rideOn, ridesOn, runsOn, timetable } from '../../src/timetable.ts';

const trip = (train: string, line?: string) =>
  timetable.trips.find((item) => item.train === train && (!line || item.line === line))!;

test('holidays run the Sunday service', () => {
  expect(dayType('2026-12-28')).toBe('weekday');
  expect(dayType('2026-12-26')).toBe('saturday');
  expect(dayType('2026-12-27')).toBe('sunday');
  expect(dayType('2027-01-01')).toBe('sunday'); // a Friday
});

test('trains with day rules run only on their days', () => {
  const evening = timetable.trips.find((item) => item.runs.includes('veilles de fêtes'))!;
  expect(runsOn(evening, '2026-12-30')).toBe(true); // Wednesday
  expect(runsOn(evening, '2026-12-31')).toBe(false); // eve of New Year
  expect(runsOn(evening, '2027-01-02')).toBe(false); // Saturday

  const annaba = timetable.trips.find((item) => item.weekdays === 'MON,WED,FRI')!;
  expect(runsOn(annaba, '2026-12-28')).toBe(true);
  expect(runsOn(annaba, '2026-12-29')).toBe(false);
});

test('nothing runs outside the timetable’s validity', () =>
  expect(timetable.trips.some((item) => runsOn(item, '2027-07-01'))).toBe(false));

test('a train after midnight belongs to the day it leaves the station', () => {
  // 5/97 leaves Tunis at 21:15 and Sfax at 26:15, which is 02:15 the next day.
  const [first] = ridesOn(findStations('Sfax'), findStations('Gabès'), '2026-12-28');
  expect(first).toMatchObject({ trip: { train: '5/97' }, departs: 135, arrives: 265 });
});

test('a train that calls twice at a station gives the shortest ride', () => {
  const twice = timetable.trips.filter((item) => new Set(item.calls.map(([id]) => id)).size < item.calls.length);
  expect(twice.length).toBe(2);
  for (const item of twice) {
    const ids = item.calls.map(([id]) => id);
    const repeated = ids.find((id, i) => ids.indexOf(id) !== i)!;
    const last = item.calls.at(-1)!;
    const ride = rideOn(item, [repeated], [last[0]])!;
    expect(ride.departs).toBe(item.calls[ids.lastIndexOf(repeated)]![2]);
  }
});

test('trains do not run backwards', () => {
  expect(rideOn(trip('5/73'), ['TRN-SFAX'], ['TRN-TUNISVILLE'])).toBeUndefined();
  expect(rideOn(trip('5/73'), ['TRN-TUNISVILLE'], ['TRN-SFAX'])).toMatchObject({ departs: 785, arrives: 1037 });
});
