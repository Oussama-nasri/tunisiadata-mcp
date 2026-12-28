import { expect, test } from 'vitest';
import data from '../../src/data/food.json' with { type: 'json' };
import { foodIds, foods, type Food } from '../../src/foods.ts';
import { connect } from '../helpers.ts';

const ask = async (input: Record<string, unknown>) => (await connect()).call('tunisia_food_prices', input);
const ids = async (product: string) => (await ask({ product })).data.products.map((one: any) => one.id);

test('compares what someone paid with the fixed price', async () => {
  const { data: bread } = await ask({ product: 'bagit', paid: 0.25 });
  expect(bread.products).toMatchObject([{ id: 'baguette', kind: 'fixed', dinars: 0.19, confirmed: '2026-04', paid: { difference: 0.06, percent: 32 } }]);
  const { data: milk } = await ask({ product: 'حليب' });
  expect(milk.products.map((one: any) => [one.dinars, one.confirmed])).toEqual([[1.35, null], [1.3, null], [1.31, null]]);
  expect(milk.notes.join()).toContain('2021');
});

test('gives a wholesale average with its month and the year before', async () => {
  const { data: tomatoes } = await ask({ product: 'tmatem' });
  expect(tomatoes.products).toMatchObject([{ kind: 'wholesale', dinars: 0.682, month: '2026-07', year_before: 0.88, change_percent: -23 }]);
  expect(tomatoes.products[0].history).toHaveLength(14);
  expect(tomatoes.notes.join()).toContain('Not today');
  // Clementines leave the market in spring.
  expect((await ask({ product: 'clementines' })).data.products).toMatchObject([{ month: '2026-03' }]);
});

test('understands names in every spelling, and groups', async () => {
  expect(await ids('Pommes de terre')).toEqual(['potatoes']);
  expect(await ids('بطاطة')).toEqual(['potatoes']);
  expect(await ids('pommes')).toEqual(['apples']);
  expect(await ids('della3')).toEqual(['watermelons']);
  expect(await ids('khobz')).toEqual(['baguette', 'large_loaf']);
  expect(await ids('بصل')).toEqual(['dry_onions', 'spring_onions', 'green_onions']);
  expect(await ids('7out')).toHaveLength(12);
  expect(await ids('خضر')).toContain('carrots');
  expect((await ask({})).data.products).toHaveLength(15);
});

test('has no price for what it does not cover', async () => {
  for (const product of ['lamb', 'poulet', 'riz', 'قهوة', 'zit zitouna', 'eggs']) expect((await ask({ product })).error, product).toContain('do not guess');
});

test('every food has one kind of price, and every name leads back to it', async () => {
  const { call } = await connect();
  for (const id of foodIds) {
    const { en, fr, ar, sheet } = foods[id] as Food;
    expect(Boolean(sheet), id).toBe(id in data.millimes_per_kg);
    for (const product of [id, en, fr, ar].filter((name) => name.length <= 60)) expect((await call('tunisia_food_prices', { product })).data.products.map((one: any) => one.id), product).toContain(id);
  }
});
