import { expect, test } from 'vitest';
import { places, placeNames, findPlace } from '../../src/places.ts';
import { stationById, findStations, timetable } from '../../src/timetable.ts';
import { key } from '../../src/text.ts';

test.each([
  ['Sfax', 'Sfax'], ['صفاقس', 'Sfax'], ['sfa9es', 'Sfax'], ['SFA9ES', 'Sfax'],
  ['soussa', 'Sousse'], ['سوسه', 'Sousse'], ['beja', 'Béja'], ['قابس', 'Gabès'], ['9abes', 'Gabès'],
  ['منستير', 'Monastir'], ['El Kef', 'Le Kef'], ['7ammamet', 'Hammamet'], ['jerba', 'Djerba'],
])('%s is %s', (written, name) => expect(findPlace(written)?.name).toBe(name));

test('no spelling points to two towns', () => {
  const seen = new Map<string, string>();
  for (const place of places)
    for (const name of placeNames(place)) {
      expect([undefined, place.name], `${name}`).toContain(seen.get(key(name)));
      seen.set(key(name), place.name);
    }
});

test('digits stay digits when they are not Arabizi', () => {
  expect(key('Ezzouhour 2')).toBe('ezouhour 2');
  expect(key('3asma')).toBe(key('asma'));
});

test('every station listed for a town exists', () => {
  for (const id of places.flatMap((place) => place.stations ?? [])) expect(stationById(id), id).toBeDefined();
});

test('every station is found by its French and Arabic names', () => {
  for (const { id, fr, ar } of timetable.stations) {
    expect(findStations(fr), fr).toContain(id);
    expect(findStations(ar), ar).toContain(id);
  }
});

test('an official name wins over another station’s alias', () =>
  expect(findStations('Ezzahra')).toEqual(['TRN-EZZAHRA']));

test('unknown names get suggestions or a clear no', () => {
  expect(() => findStations('Hamam Life')).toThrow(/Hammam Lif/);
  expect(() => findStations('Djerba')).toThrow(/Djerba has no station/);
  expect(() => findStations('Reykjavik')).toThrow(/No SNCFT station/);
});
