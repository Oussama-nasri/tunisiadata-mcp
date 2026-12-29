import { expect, test } from 'vitest';
import { draw } from '../../public/render.js';
import { strings } from '../../src/site/strings.ts';
import { products, sales, statusOn } from '../../src/tools/cheap.ts';
import { point } from '../../src/tools/places.ts';
import { connect } from '../helpers.ts';

const post = (title: string, link = 'https://www.webdo.tn/fr/a/1/', date = '2026-12-27T10:00:00') => ({ date, link, title: { rendered: title } });
const at = async (now = '2026-12-29T09:00:00Z', answer: () => Response = () => Response.json([])) => {
  const asked: URL[] = [];
  const { call } = await connect({ now: () => new Date(now), fetch: async (url) => (asked.push(new URL(url)), answer()) });
  return { asked, ask: async (input: Record<string, unknown> = {}) => {
    const { data, error } = await call('tunisia_cheaper_food', input);
    if (error) throw new Error(error);
    return data;
  } };
};
const towns = (data: any) => data.points.map(({ town }: any) => town);

test('every point is on our map, with a source and known words', () => {
  for (const sale of sales) {
    expect(() => point(sale.at), sale.at).not.toThrow();
    expect(sale.url).toMatch(/^https:\/\//);
    if (sale.from && sale.until) expect(sale.from <= sale.until).toBe(true);
    expect(!!sale.prices).toBe(!!sale.priced);
    for (const [item, dinars, to] of sale.prices ?? []) {
      expect(strings.en.demo.chItems).toHaveProperty(item);
      expect(to === undefined || to > dinars).toBe(true);
    }
  }
});

test('a point changes its status with the date, and disappears when it is over', () => {
  const dated = { kind: 'market', from: '2026-12-30', until: '2027-01-02', reported: '2026-12-29' } as const;
  expect(['2026-12-29', '2026-12-30', '2027-01-02', '2027-01-03'].map((day) => statusOn(dated, day))).toEqual(['soon', 'open', 'open', undefined]);
  const undated = { kind: 'market', reported: '2026-12-01' } as const;
  expect(['2026-12-15', '2026-12-16', '2027-01-15', '2027-01-16'].map((day) => statusOn(undated, day))).toEqual(['likely', 'check', 'check', undefined]);
  expect(statusOn({ kind: 'listed', reported: '2026-02-18' }, '2026-12-29')).toBe('check');
});

test('gives the nearest points first, on the Tunisian day', async () => {
  const { ask } = await at();
  const data = await ask({ place: 'bizerte' });
  expect(data.points.every(({ km }: any) => km <= 60)).toBe(true);
  expect(data.points[0]).toMatchObject({ governorate: 'Bizerte', status: 'open', until: '2026-12-31' });
  expect(data.points.length + data.farther).toBe((await ask()).points.length);
  expect(towns(await ask())).toContain('Kerkennah');
  // 23:30 in London is already the next day in Tunisia.
  expect((await (await at('2026-12-31T22:59:00Z')).ask({ place: 'El Alia' })).points.some(({ town }: any) => town === 'El Alia')).toBe(true);
  expect((await (await at('2026-12-31T23:01:00Z')).ask({ place: 'El Alia' })).points.some(({ town }: any) => town === 'El Alia')).toBe(false);
});

test('filters by product, and says when nothing is near', async () => {
  const { ask } = await at();
  const meat = await ask({ place: 'Tunis', product: 'meat' });
  expect(meat.points.every(({ sells }: any) => sells.includes('meat'))).toBe(true);
  expect(meat.points.find(({ town }: any) => town === 'El Ouardia').prices).toContainEqual({ item: 'lamb', dinars: 39.8, to: null, unit: 'kg' });
  expect(meat.notes.join()).toContain('weekend sale');
  expect(meat.offers).toEqual([]);
  const far = await ask({ place: 'Tozeur' });
  expect(far.points).toHaveLength(3);
  expect(far.notes.join()).toContain('Nothing known within 60 km');
  await expect(ask({ town: 'Tunis' })).rejects.toThrow();
  await expect(ask({ place: 'Atlantis' })).rejects.toThrow();
});

test('reads new headlines, and only the ones that are about sales points', async () => {
  const { ask, asked } = await at(undefined, () => Response.json([
    post('Sousse : un point de vente s&rsquo;ouvre &#8211; <b>samedi</b>'), post('Huile d’olive : 54 médailles', 'https://www.webdo.tn/fr/a/2/'),
    post('Un point de vente', 'https://evil.example/x'), post('Bizerte : Huit points de vente', 'https://www.webdo.tn/fr/actualite/regions/bizerte-huit-points-de-vente-a-prix-preferentiels-ouverts-jusquau-31-decembre/408903/'),
  ]));
  expect((await ask({ place: 'Sousse' })).news).toEqual([{ date: '2026-12-27', title: 'Sousse : un point de vente s’ouvre – samedi', url: 'https://www.webdo.tn/fr/a/1/' }]);
  expect(asked).toHaveLength(2);
  for (const url of asked) {
    expect(url.pathname).toBe('/fr/wp-json/wp/v2/posts'); // the path their robots.txt allows
    expect(url.search).not.toContain('Sousse'); // the user's town stays here
  }
});

test('still answers when the headlines cannot be read, and says when the list is old', async () => {
  const { ask } = await at('2027-02-20T09:00:00Z', () => new Response('no', { status: 503 }));
  const data = await ask();
  expect(data.news).toBeNull();
  expect(data.notes[0]).toContain('It is now old');
  expect(data.offers.map(({ id }: any) => id)).toEqual(['olive_oil_at_work']);
  expect(towns(data)).toContain('Mateur');
  expect(data.points.filter(({ status }: any) => status === 'likely')).toEqual([]);
});

test('draws in three languages without letting a headline in as code', async () => {
  const { ask } = await at(undefined, () => Response.json([post('Point de vente &lt;img src=x&gt;')]));
  for (const input of [{}, { place: 'Tunis' }, ...products.map((product) => ({ product }))]) {
    const answer = await ask(input);
    for (const lang of ['en', 'fr', 'ar'] as const) {
      const html = draw('cheap', answer, lang, strings[lang]);
      expect(html).not.toMatch(/undefined|null|NaN|\{\w+\}/);
      expect(html).not.toContain('<img');
    }
  }
});
