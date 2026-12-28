import { expect, test } from 'vitest';
import data from '../../src/data/louage.json' with { type: 'json' };
import { byList, count, estimate, search, stops, towns } from '../../src/tools/louage.ts';
import { connect } from '../helpers.ts';

const fare = (from: string, to: string) => search(from, to).fares.map(({ prices }) => prices.map(({ official_2020 }) => official_2020));

test('the data is whole: real places, sensible fares, no line twice', () => {
  expect(count).toEqual({ routes: 1410, towns: 395 });
  const seen = new Set<string>();
  for (const [a, b, via, prices] of data.routes as [number, number, number[], [number, number[]][]][]) {
    expect(a).not.toBe(b);
    for (const id of [a, b, ...via]) expect(data.names[id]).toBeDefined();
    for (const [millimes, lists] of prices) {
      expect(millimes % 50).toBe(0);
      expect(millimes).toBeGreaterThanOrEqual(700);
      expect(millimes).toBeLessThan(45_000);
      expect(lists.length).toBeGreaterThan(0);
    }
    const line = [a, b, ...[...via].sort()].join();
    expect(seen.has(line), line).toBe(false);
    seen.add(line);
  }
  for (const [fr, ar] of data.names) { expect(fr).toMatch(/^[\p{Script=Latin}\d '()-]+$/u); expect(ar).toMatch(/^[\p{Script=Arabic}\p{M}\w ()]+$/u); }
  // Every place is found by both of its own names.
  for (const [fr, ar] of towns) expect(stops(fr!), fr).toEqual(stops(ar!));
});

// Read by eye on the pages of the PDFs.
test.each([
  ['Tunis', 'Sfax', 18.8], ['Tunis', 'Sousse', 11.2], ['Tunis', 'Tataouine', 34.85], ['Bizerte', 'Tozeur', 33.65], ['Nabeul', 'Kélibia', 4.65],
  ['Bir Ali Ben Khalifa', 'Barraket Essahel', 14.6], ['Médenine', 'Tunis', 31.9], ['Sfax', 'Bouficha', 14.6], ['Kasserine', 'Sbeitla', 2.4], ['Regueb', 'Ouled Haffouz', 3.35],
  ['Gafsa', 'Ras Jedir', 22.55], ['Kébili', 'Jersine', 2.9], ['Tozeur', 'Degache', 0.8], ['Mareth', 'Tounine', 1.8], ['Souk Lahad', 'El Hamma', 7.5], ['Zarzis', 'Rsifet', 1.75],
])('%s – %s cost %d dinars in 2020', (a, b, dinars) => {
  expect(fare(a, b)).toEqual([[dinars]]);
  expect(fare(b, a)).toEqual([[dinars]]);
});

test('the estimate is close to the fares published in Sfax in December 2022', () => {
  // https://www.histoiredesfax.com, 16 December 2022, in millimes
  const published = { Tunis: 21650, Bizerte: 26050, Gabès: 11950, 'Sidi Bouzid': 11800, Kairouan: 11950, Tataouine: 21050 };
  for (const [town, millimes] of Object.entries(published)) expect(Math.abs(search('Sfax', town).fares[0]!.prices[0]!.estimated_now * 1000 - millimes), town).toBeLessThanOrEqual(50);
  expect(estimate(750)).toBe(850); // the lowest fare, set by the rule itself
});

test('finds towns in the spellings people use', () => {
  expect(fare('tounes', 'sfa9es')).toEqual([[18.8]]);
  expect(fare('تونس', 'الكاف')).toEqual(fare('tunis', 'el kef'));
  expect(stops('Souk El Ahad')).toEqual(stops('سوق الأحد'));
  expect(stops('Essouassi')).toEqual(stops('souassi'));
  expect(stops('ben guerdane')).toEqual(stops('بن قردان'));
});

test('Djerba is the whole island, and one town on it is only that town', () => {
  const all = search('Tunis', 'jerba').fares;
  expect(new Set(all.map(({ to }) => to))).toEqual(new Set(['Djerba', 'Houmt Souk', 'Midoun']));
  expect(new Set(search('Tunis', 'midoun').fares.map(({ to }) => to))).toEqual(new Set(['Midoun']));
  expect(search('Houmt Souk', 'Midoun').fares).toHaveLength(1);
});

test('shows both fares when the official lists disagree', () => {
  const line = search('Gafsa', 'Tozeur').fares[0]!;
  expect(line.prices.map(({ official_2020, lists }) => [official_2020, lists])).toEqual([[8.3, ['Gafsa']], [7.4, ['Tozeur']]]);
});

test('without a direct line, suggests a change and never a fare of its own', async () => {
  const { call } = await connect();
  const { data: answer } = await call('tunisia_louage', { from: 'hammamet', to: 'el kef' });
  expect(answer.fares).toEqual([]);
  expect(answer.with_change).toHaveLength(3);
  expect(answer.with_change[0]).toMatchObject({ at: 'El Fahs', official_2020: 14.45 });
  expect(answer.notes.join()).toContain('Nobody confirmed');
});

test('lists where louages go, the big towns first', () => {
  const { fares, more_fares } = search('Tunis');
  expect(fares).toHaveLength(40);
  expect(more_fares).toBeGreaterThan(100);
  expect(fares[0]).toMatchObject({ from: 'Tunis', to: 'Zaghouan' });
  expect(byList).toHaveLength(20);
  expect(byList.every(({ rows, url }) => rows.length > 40 && url.startsWith('https://www.transport.tn/uploads/tarif/2020/'))).toBe(true);
});

test('refuses a town that is not on the lists, and the same town twice', async () => {
  const { call } = await connect();
  expect((await call('tunisia_louage', { from: 'La Marsa', to: 'Sousse' })).error).toContain('Do not guess a fare');
  expect((await call('tunisia_louage', { from: 'Kasserin', to: 'Sousse' })).error).toContain('Kasserine');
  expect((await call('tunisia_louage', { from: 'Sfax', to: 'sfa9es' })).error).toContain('same place');
});
