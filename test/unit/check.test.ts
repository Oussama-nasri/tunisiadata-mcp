import { expect, test } from 'vitest';
import { draw } from '../../public/render.js';
import { strings } from '../../src/site/strings.ts';
import { foodIds } from '../../src/foods.ts';
import { extras, seasonal } from '../../src/tools/check.ts';
import { connect } from '../helpers.ts';

const at = async (now = '2026-12-30T09:00:00Z', answer: () => Response = () => Response.json([])) => {
  const asked: URL[] = [];
  const { call } = await connect({ now: () => new Date(now), fetch: async (url) => (asked.push(new URL(url)), answer()) });
  return { asked, call: (input: Record<string, unknown>) => call('tunisia_price_check', input), ask: async (input: Record<string, unknown>) => {
    const { data, error } = await call('tunisia_price_check', input);
    if (error) throw new Error(error);
    return data;
  } };
};

test('without a rule that settles it, says so and gives dated references', async () => {
  const { ask } = await at();
  const data = await ask({ product: 'tmatem', paid: 2.6 });
  expect(data).toMatchObject({
    verdict: 'cannot_tell', difference: null, shop: 'ordinary', fixed: null, ceiling: null,
    margin: { percent: 25, status: 'unconfirmed', most: null, trader_paid_at_least: 2.08, quoted_percent: 30, quoted_most: null },
    wholesale: { month: '2026-01', dinars: 1.255, with_margin: 1.569 }, announced: { dinars: 1.8, from: '2026-12-26' },
  });
  expect(data.notes.join()).toContain('No rule settles');
});

test('uses the profit limit when the trader’s price is known', async () => {
  const { ask } = await at();
  const paid = async (dinars: number, more = {}) => { const { verdict, difference } = await ask({ product: 'tomatoes', paid: dinars, bought_at: 2, ...more }); return [verdict, difference]; };
  expect(await paid(2.5)).toEqual(['within_margin', 0]);
  expect(await paid(2.55)).toEqual(['between_rules', 0.05]);
  expect(await paid(2.7)).toEqual(['over_margin', 0.2]);
  // A supermarket may add less, and the quoted limit is about small traders.
  expect(await paid(2.4, { shop: 'supermarket' })).toEqual(['over_margin', 0.1]);
  expect((await ask({ product: 'sardine', paid: 6, bought_at: 4 })).margin).toMatchObject({ percent: 25, most: 5, quoted_percent: null });
  expect((await ask({ product: 'dinde', paid: 18, bought_at: 15 }))).toMatchObject({ verdict: 'within_margin', margin: { percent: 20, most: 18 } });
});

test('uses fixed prices and maximum prices, with their state on that day', async () => {
  const { ask } = await at();
  expect(await ask({ product: 'bagit', paid: 0.25 })).toMatchObject({ verdict: 'over_fixed', difference: 0.06, margin: null, wholesale: null });
  expect(await ask({ product: 'baguette', paid: 0.19 })).toMatchObject({ verdict: 'within_fixed', difference: 0 });
  expect(await ask({ product: 'eau 1,5', paid: 1 })).toMatchObject({ verdict: 'over_ceiling', difference: 0.15, unit: 'bottle', ceiling: { status: 'unconfirmed' } });
  const ended = await ask({ product: 'دجاج', paid: 9.5 });
  expect(ended).toMatchObject({ verdict: 'over_ceiling', ceiling: { dinars: 8.95, status: 'ended' } });
  expect(ended.notes.join()).toContain('no newer one');
  // An old maximum does not beat a known purchase price; one in force does.
  expect((await ask({ product: 'poulet', paid: 9.5, bought_at: 8.5 })).verdict).toBe('within_margin');
  const september = await at('2026-09-10T09:00:00Z');
  expect(await september.ask({ product: 'poulet', paid: 9.5, bought_at: 8.5 })).toMatchObject({ verdict: 'over_ceiling', ceiling: { status: 'in_force' } });
  expect(await ask({ product: 'boeuf', paid: 55 })).toMatchObject({ verdict: 'cannot_tell', margin: null, announced: { dinars: 40 } });
});

test('asks back when several foods fit, and refuses what it does not know', async () => {
  const { call } = await at();
  expect((await call({ product: 'بصل', paid: 2 })).error).toContain('Ask the user which one');
  expect((await call({ product: 'eau', paid: 1 })).error).toContain('Ask which bottle');
  for (const product of ['lamb', 'eggs', 'riz']) expect((await call({ product, paid: 9 })).error, product).toContain('do not guess');
  expect((await call({ product: 'tomatoes', paid: 0 })).error).toBeTruthy();
  expect((await call({ product: 'tomatoes', paid: 2, wholesale: 1 })).error).toBeTruthy();
});

test('compares with the same season only', () => {
  const prices = { '2025-01': 1, '2026-01': 2, '2026-07': 3 };
  expect(seasonal(prices, '2026-12-30')).toBe('2026-01');
  expect(seasonal(prices, '2026-08-10')).toBe('2026-07');
  expect(seasonal(prices, '2026-05-10')).toBeUndefined();
  expect(seasonal({ '2025-01': 1 }, '2026-12-30')).toBeUndefined();
});

test('reads only headlines on limits, sends nothing about the user, and survives a failure', async () => {
  const posts = [
    { date: '2026-12-29T10:00:00', link: 'https://www.webdo.tn/fr/a/1/', title: { rendered: 'Ramadan : plafonnement des marges' } },
    { date: '2026-12-29T10:00:00', link: 'https://www.webdo.tn/fr/a/2/', title: { rendered: 'Une voiture par famille' } },
    { date: '2026-12-29T10:00:00', link: 'https://evil.example/', title: { rendered: 'Prix maximum' } },
  ];
  const { ask, asked } = await at(undefined, () => Response.json(posts));
  expect((await ask({ product: 'tomatoes', paid: 2.777 })).news.map(({ url }: any) => url)).toEqual(['https://www.webdo.tn/fr/a/1/']);
  expect(asked.join()).not.toMatch(/tomato|2\.777/);
  expect((await (await at(undefined, () => new Response('no', { status: 500 }))).ask({ product: 'tomatoes', paid: 2 })).news).toBeNull();
});

test('every food can be checked, and drawn in three languages', async () => {
  const { ask } = await at();
  for (const product of [...foodIds, ...Object.keys(extras)]) {
    const data = await ask({ product, paid: 5, bought_at: 4 });
    expect(data.product.id).toBe(product);
    for (const lang of ['en', 'fr', 'ar'] as const) expect(draw('check', data, lang, strings[lang]), product).not.toMatch(/undefined|NaN|\{\w+\}/);
  }
  const evil = '<img src=x onerror=alert(1)>';
  const data = await ask({ product: 'poulet', paid: 9 });
  expect(draw('check', { ...data, product: { id: 'new', name: evil }, news: [{ date: '2026-12-29', title: evil, url: 'https://www.webdo.tn/' }] }, 'en', strings.en)).not.toContain('<img');
});
