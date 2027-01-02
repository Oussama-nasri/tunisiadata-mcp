import { expect, test } from 'vitest';
import data from '../../src/data/business.json' with { type: 'json' };
import { businessAt, kindIds } from '../../src/tools/business.ts';
import { type Answer, enough, measured, rules } from '../../src/tools/open.ts';
import { governorates } from '../../src/tools/places.ts';
import { connect } from '../helpers.ts';

const ask = async (input: Record<string, unknown>, saved: unknown = null) => await (await connect({ fetch: async (url) => { expect(url).toBe(businessAt); return saved ? Response.json(saved) : new Response('no', { status: 503 }); } })).call('tunisia_where_to_open', input) as { data: Answer; error?: string };
const towns = data.towns as unknown as Record<string, Record<string, Record<string, number>>>;

test('every town counted is a town we know, and every kind too', () => {
  for (const [name, cities] of Object.entries(towns)) {
    const known = governorates.find(({ fr }) => fr === name)!.cities.map(({ fr }) => fr);
    for (const [city, kinds] of Object.entries(cities)) { expect(known, city).toContain(city); for (const kind of Object.keys(kinds)) expect(kindIds).toContain(kind); }
  }
  for (const rule of Object.values(rules)) for (const kind of rule.kinds) expect(kindIds).toContain(kind);
});

test('says fewer or more only when chance can’t explain it', () => {
  expect(measured(0, enough - 0.1).level).toBe('too_few_to_say');
  expect(measured(7, 10).level).toBe('usual');
  expect(measured(20, 50).level).toBe('fewer');
  expect(measured(85, 100).level).toBe('usual');
  expect(measured(800, 1000).level).toBe('usual');
  expect(measured(30, 10).level).toBe('more');
  expect(measured(1200, 1000).level).toBe('usual');
});

test('a kind in a town, with its governorate and the towns around', async () => {
  const { data: answer } = await ask({ kind: '9ahwa', place: 'Kelibia' });
  expect(answer.place).toMatchObject({ name: 'Kélibia', governorate: 'Nabeul', whole_governorate: false });
  expect(answer.here!.listed).toBe(towns.Nabeul!['Kélibia']!.cafes);
  expect(answer.governorate!.listed).toBe(Object.values(towns.Nabeul!).reduce((sum, kinds) => sum + (kinds.cafes ?? 0), 0));
  expect(answer.nearby).toHaveLength(5);
  expect(answer.kind!.permit.id).toBe('cafe');
  expect([answer.governorates, answer.towns, answer.kinds]).toEqual([null, null, null]);
  expect(answer.notes.join()).toContain('Never say "open here"');
});

test('does not take a region with few pages for a region with few shops', async () => {
  const { data: answer } = await ask({ kind: 'cafes', place: 'Kasserine' });
  expect(answer.here!.listed).toBeLessThan(50);
  expect(answer.here!.level).not.toBe('fewer');
  expect(answer.notes.join()).toContain('never divide listed by people');
});

test('a kind alone ranks places, a place alone ranks kinds, and nothing is refused', async () => {
  const { data: gyms } = await ask({ kind: 'salle de sport', limit: 3 });
  for (const list of [gyms.towns!, gyms.governorates!]) {
    expect(list.fewer.length).toBeLessThanOrEqual(3);
    for (const one of list.fewer) { expect(one.level).toBe('fewer'); expect(one.listed).toBeLessThan(one.usual); }
    for (const one of list.more) expect(one.listed).toBeGreaterThan(one.usual);
  }
  const { data: hammamet } = await ask({ place: 'Hammamet' });
  expect(hammamet.kinds!.more.map(({ id }) => id)).toContain('hotels');
  expect(hammamet.kind).toBeNull();
  expect((await ask({})).error).toContain('kind of business, a place, or both');
  expect((await ask({ kind: 'submarines' })).error).toContain('do not guess');
});

test('small towns, neighbourhoods and pharmacies get a warning', async () => {
  const { data: small } = await ask({ kind: 'gym', place: 'Hassi Ferid' });
  expect(small.here!.level).toBe('too_few_to_say');
  expect(small.notes.join()).toContain('Do not read the small number as room');
  const { data: island } = await ask({ kind: 'boulangerie', place: 'Djerba' });
  expect(island.place!.name).toContain('Djerba');
  expect(island.notes.join()).toContain('The figures are for the town of Djerba');
  const { data: chemist } = await ask({ kind: 'pharmacie', place: 'Sousse' });
  expect(chemist.kind!.permit.id).toBe('pharmacy');
  expect(chemist.notes.join()).toContain('the count is useless');
  const { data: all } = await ask({ place: 'Sousse', limit: 30 });
  expect([...all.kinds!.fewer, ...all.kinds!.more].map(({ id }) => id)).not.toContain('pharmacies');
});

test('uses the newest counts from GitHub, and its own when an old file has no towns', async () => {
  const months = [{ release: data.release, kinds: {}, same: null }];
  const newer = { ...data, release: '2027-01-20', towns: { ...towns, Nabeul: { ...towns.Nabeul, Hammamet: { ...towns.Nabeul!.Hammamet, gyms: 500 } } } };
  expect((await ask({ kind: 'gym', place: 'Hammamet' }, { checked: '2027-01-22', latest: newer, months })).data).toMatchObject({ map_release: '2027-01-20', here: { listed: 500, level: 'more' } });
  const { towns: _, ...old } = data;
  expect((await ask({ kind: 'gym', place: 'Hammamet' }, { checked: '2026-12-28', latest: old, months })).data.here!.listed).toBe(towns.Nabeul!.Hammamet!.gyms);
});
