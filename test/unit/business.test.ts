import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parse } from 'yaml';
import kinds from '../../src/data/business-kinds.json' with { type: 'json' };
import data from '../../src/data/business.json' with { type: 'json' };
import { type Answer, businessAt, businessShape, fewest, findKind, kindIds } from '../../src/tools/business.ts';
import { governorates } from '../../src/tools/places.ts';
import { connect } from '../helpers.ts';

const kindsOf = (cell: number[]) => Object.fromEntries(kindIds.map((id) => [id, cell]));
const memory = {
  checked: '2026-12-28', latest: data,
  months: [{ release: '2026-11-18', kinds: kindsOf([100, 20, 1]), same: null }, { release: '2026-12-16', kinds: kindsOf([120, 21, 1]), same: { since: '2026-11-18', kinds: kindsOf([95, 20, 21]) } }],
};
const ask = async (input: Record<string, unknown>, saved: unknown = memory) => await (await connect({ fetch: async (url) => { expect(url).toBe(businessAt); return saved ? Response.json(saved) : new Response('no', { status: 503 }); } })).call('tunisia_business_online', input) as { data: Answer; error?: string };

test('the counts fit together', () => {
  expect(Object.keys(data.kinds)).toEqual(Object.keys(kinds));
  const names = governorates.map(({ fr }) => fr);
  for (const cells of Object.values(data.kinds)) for (const [name, [listed, own, builder]] of Object.entries(cells as unknown as Record<string, number[]>)) {
    expect(names).toContain(name);
    expect(own! + builder!).toBeLessThanOrEqual(listed!);
  }
  const from = Object.values(kinds).flatMap((one) => one.from);
  expect(new Set(from).size).toBe(from.length);
});

test('knows kinds in several languages', () => {
  for (const [text, id] of [['bijouterie', 'jewellery'], ['jewelry shops', 'jewellery'], ['jewelry shop', 'jewellery'], ['fast foods', 'fast_food'], ['مقهى', 'cafes'], ['9ahwa', 'cafes'], ['Coiffeur', 'hairdressers'], ['صياغة', 'jewellery'], ['dentiste', 'dentists']] as const) expect(findKind(text), text).toBe(id);
  for (const id of kindIds) for (const lang of ['en', 'fr', 'ar'] as const) expect(findKind(kinds[id][lang])).toBe(id);
  expect(() => findKind('submarines')).toThrow(/do not guess/);
});

test('compares all kinds, most or least first', async () => {
  const { data: most } = await ask({ limit: 60 });
  const shares = most.ranking.map((one) => one.own_website_pct!);
  expect(shares).toEqual([...shares].sort((a, b) => b - a));
  expect(most.ranking).toHaveLength(most.kinds_ranked);
  const { data: least } = await ask({ order: 'least', limit: 3 });
  expect(least.ranking.map(({ id }) => id)).toEqual(most.ranking.slice(-3).reverse().map(({ id }) => id));
  expect(least.notes.join()).toContain('not proof that its owners want one');
  expect(most.notes.join()).toContain('not the same as selling online');
});

test('one kind, with its place and its governorates', async () => {
  const { data: food } = await ask({ kind: 'fast food' });
  const { data: gold } = await ask({ kind: 'jewelry' });
  expect(food.chosen!.own_website_pct).toBe(Math.round((food.chosen!.own_website * 100) / food.chosen!.listed));
  expect(gold.chosen!.place_in_ranking!).toBeLessThan(food.chosen!.place_in_ranking!);
  expect(food.chosen!.by_governorate.every(({ listed }) => listed >= fewest)).toBe(true);
});

test('gives no share when there are too few', async () => {
  const { data: answer } = await ask({ kind: 'bijouterie', governorate: 'Siliana' });
  expect(answer.chosen).toMatchObject({ own_website_pct: null, place_in_ranking: null });
  expect(answer.notes.join()).toContain('too few');
  const { data: town } = await ask({ governorate: 'Hammamet' });
  expect(town.area.name).toBe('Nabeul');
  expect(town.notes.join()).toContain('not for Hammamet alone');
});

test('refuses unknown names', async () => {
  expect((await ask({ kind: 'submarines' })).error).toContain('Jewellers');
  expect((await ask({ sector: 'food' })).error).toBeTruthy();
});

test('tells a growing list from businesses that get a website', async () => {
  const { data: answer } = await ask({ kind: 'bijouterie' });
  expect(answer.history).toMatchObject({ about: 'Jewellers', months: [{ own_website_pct: 20 }, { own_website_pct: 18 }], same_businesses: [{ since: '2026-11-18', to: '2026-12-16', businesses: 95, with_website_then: 20, with_website_now: 21 }] });
  expect(answer.notes.join()).toContain('too short to speak of a trend');
  const { data: all } = await ask({});
  expect(all.history!.months[0]!.listed).toBe(100 * kindIds.length);
});

test('without the saved counts, or with broken ones, it uses its own copy and no history', async () => {
  for (const broken of [null, { latest: 'x' }]) {
    const { data: answer, error } = await ask({ kind: 'bijouterie' }, broken);
    expect(error).toBeUndefined();
    expect(answer.history).toBeNull();
    expect(answer.chosen!.listed).toBeGreaterThan(fewest);
    expect(answer.notes.join()).toContain('Say nothing about a change over time');
  }
});

test('the shape holds for the copy, and the robot never runs beside the other one', () => {
  expect(businessShape.safeParse(memory).success).toBe(true);
  const read = (name: string) => parse(readFileSync(new URL(`../../.github/workflows/${name}.yml`, import.meta.url), 'utf8')) as { concurrency: unknown };
  expect(read('business').concurrency).toEqual(read('memory').concurrency);
});
