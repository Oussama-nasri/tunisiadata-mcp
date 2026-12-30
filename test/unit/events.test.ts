import { expect, test } from 'vitest';
import { draw } from '../../public/render.js';
import { strings } from '../../src/site/strings.ts';
import { festivals, known, readCards, readRadio, townOf } from '../../src/tools/events.ts';
import { point } from '../../src/tools/places.ts';
import { connect } from '../helpers.ts';

const card = (slug: string, title: string, venue: string, when: string, price = '') =>
  `<div class="tour_container"><div class="img_container"><a href="https://teskerti.tn/evenement/${slug}"><img><div class="short_info"><i class="icon_set_1_icon-41"></i>${venue} ${price && `<span class="price">${price} <sup>TND</sup></span>`}</div></a></div><div class="tour_title"><h3><strong>${title}</strong></h3><div class="rating"><i></i>\n<small>\n ${when} </small></div></div></div>`;
const home = [
  '<a href="https://teskerti.tn/category/cinema"><b>Cinéma</b> 7 Evènements</a><a href="https://teskerti.tn/category/humour">2 Evènements</a>',
  card('a', 'Early &amp; over', 'Théâtre municipal de Tunis', '30 Décembre 2026 à 15:00', '12.5'),
  card('b', 'Tonight', 'Salle Colisée', '30 Décembre 2026 à 19:30'),
  card('c', 'Gone', 'Salle Colisée', '12 Décembre 2026 à 19:30'),
  card('d', 'In Sfax', 'Théâtre municipal de sfax', '30 Décembre 2026 à 20:00', '30'),
  card('e', 'Mystery', 'Chez Nous', '30 Décembre 2026 à 21:00'),
  card('f', 'In Ramadan', 'Palais des Congrès', '02 mars 2027 à 21:30', '70'),
].join('');
const cinema = card('b', 'Tonight', 'Salle Colisée', '30 Décembre 2026 à 19:30') + card('g', 'Film', 'Ciné Alhambra Zéphyr', '31 Décembre 2026 à 14:00', '12.5');
const story = (title: string, date: string, text = title, id = '1') => `<div class="RT-Card small"><div class="content"><h3><a href="/article/${id}/x">${title}</a></h3><p>${text}</p><time>${date} 10:00</time></div></div>`;
const radio = story('برنامج السهرات في قفصة', '2026.12.29', 'تنطلق اليوم') + story('سهرة قديمة', '2026.11.01') + story('أسعار النفط', '2026.12.29');

const at = async (now = '2026-12-30T17:00:00Z', broken = '') => {
  const asked: string[] = [];
  const { call } = await connect({ now: () => new Date(now), fetch: async (url) => {
    const link = String(url);
    asked.push(link);
    if (broken && link.includes(broken)) return new Response('no', { status: 500 });
    return link.includes('webdo') ? Response.json([]) : new Response(link.includes('radionationale') ? radio : link.endsWith('/category/cinema') ? cinema : home);
  } });
  return { asked, call: (input: Record<string, unknown>) => call('tunisia_events', input), ask: async (input: Record<string, unknown>) => {
    const { data, error } = await call('tunisia_events', input);
    if (error) throw new Error(error);
    return data;
  } };
};
const titles = (list: { title: string }[]) => list.map(({ title }) => title);

test('tonight near a town: drops what is over, keeps far and unknown towns apart', async () => {
  const { ask, asked } = await at();
  const data = await ask({ place: 'tounes' });
  expect(titles(data.events)).toEqual(['Tonight', 'Salon du livre de la ville de Tunis'].sort((a) => (a === 'Tonight' ? 1 : -1)));
  expect(data.events.at(-1)).toMatchObject({ town: 'Tunis', km: 0, time: '19:30', from_dinars: null, url: 'https://teskerti.tn/evenement/b' });
  expect(titles(data.elsewhere)).toEqual(['In Sfax', 'Mystery']);
  expect(data.elsewhere[1]).toMatchObject({ town: null, km: null, venue: 'Chez Nous' });
  expect(data.later[0]).toMatchObject({ title: 'Film', town: 'La Marsa', from_dinars: 12.5 });
  expect(data).toMatchObject({ festivals: [], tickets_read: true, not_shown: 0 });
  expect(data.news).toEqual([{ date: '2026-12-29', title: 'برنامج السهرات في قفصة', summary: 'تنطلق اليوم', url: 'https://www.radionationale.tn/article/1/x', from: 'radionationale.tn' }]);
  // Only the category with more events than the home page shows is opened, and nothing about the user is sent.
  expect(asked.filter((link) => link.includes('/category/'))).toEqual(['https://teskerti.tn/category/cinema']);
  expect(asked.join()).not.toMatch(/tounes/i);
});

test('the whole country, and never says that nothing is on', async () => {
  const { ask } = await at();
  expect(titles((await ask({})).events)).toEqual(['Salon du livre de la ville de Tunis', 'Tonight', 'In Sfax', 'Mystery']);
  const quiet = await ask({ place: 'Tozeur' });
  expect(quiet.events).toEqual([]);
  expect(quiet.elsewhere.length).toBeGreaterThan(0);
  expect(quiet.notes.join()).toContain('Never say that nothing is on');
});

test('Ramadan: shows on sale, and last year’s festivals without inventing dates', async () => {
  const { ask } = await at();
  const data = await ask({ when: 'ramadan', place: 'Sfax' });
  expect(data).toMatchObject({ from: '2027-02-08', until: '2027-03-09' });
  expect(titles(data.elsewhere)).toEqual(['In Ramadan']);
  expect(data.festivals[0]).toMatchObject({ id: 'medina_sfax', from: null, until: null, last_from: '2026-02-28', last_until: '2026-03-16' });
  expect(data.festivals).toHaveLength(festivals.length);
  expect(data.notes.join()).toContain('do not give them as the dates of 2027');
  // Once the list is old, the headlines come first.
  expect((await (await at('2027-02-20T17:00:00Z')).ask({})).notes.join()).toContain('look at `news` first');
});

test('says when a site could not be read', async () => {
  const lost = await (await at(undefined, 'teskerti')).ask({ place: 'Tunis' });
  expect(lost.tickets_read).toBe(false);
  expect(lost.notes.join()).toContain('could not be read');
  expect(draw('events', lost, 'en', strings.en)).toContain(strings.en.demo.evUnread);
  expect((await (await at(undefined, 'radionationale')).ask({})).tickets_read).toBe(true);
  expect((await (await at(undefined, 'category')).ask({})).events.length).toBe(4);
});

test('refuses past days and unknown input', async () => {
  const { call } = await at();
  expect((await call({ date: '2026-12-29' })).error).toContain('over');
  expect((await call({ when: 'ramadan', date: '2027-04-01' })).error).toContain('after it');
  expect((await call({ city: 'Tunis' })).error).toBeTruthy();
  expect((await (await at('2027-03-20T10:00:00Z')).call({ when: 'ramadan' })).error).toContain('over');
});

test('reads cards and headlines, and skips what it does not understand', () => {
  expect(readCards(home)[0]).toEqual({ title: 'Early & over', venue: 'Théâtre municipal de Tunis', date: '2026-12-30', time: '15:00', dinars: 12.5, url: 'https://teskerti.tn/evenement/a' });
  expect(readCards(card('x', 'No date', 'Tunis', 'bientôt') + card('../x', 'Bad link', 'Tunis', '01 mars 2027 à 20:00'))).toEqual([]);
  expect(readRadio(radio, '2026-12-30')).toHaveLength(1);
  expect(['Théâtre des régions', 'El Mouradi Hammamet', 'Regency Tunis Hôtel', 'Nulle part'].map((venue) => townOf(venue, 'x'))).toEqual(['Tunis', 'Yasmine Hammamet', 'Gammarth', null]);
  expect(townOf('Une salle', 'Concert à Bizerte')).toBe('Bizerte');
});

test('own lists are sound, and hostile text is escaped', async () => {
  for (const { at: town, from, until, url } of known) { expect(point(town)).toBeTruthy(); expect(!until || until >= from).toBe(true); expect(url).toMatch(/^https:/); }
  for (const { at: town, last, seen } of festivals) { expect(point(town)).toBeTruthy(); expect(Boolean(last) !== Boolean(seen)).toBe(true); }
  const data = await (await at()).ask({ when: 'ramadan' });
  const evil = '<img src=x onerror=alert(1)>';
  const one = { ...data.events[0], title: evil, venue: evil, town: evil, town_ar: evil, url: 'https://teskerti.tn/"><img' };
  for (const lang of ['en', 'fr', 'ar'] as const) {
    const page = draw('events', { ...data, events: [one], later: [{ ...one, town: null }], elsewhere: [one], news: [{ ...data.news[0], title: evil }] }, lang, strings[lang]);
    expect(page).not.toMatch(/<img|undefined|null|NaN/);
    expect(page).toContain(strings[lang].demo.evNotYet);
  }
});
