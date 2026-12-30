import { expect, test } from 'vitest';
import { rememberStrikes, writeStrikes } from '../../src/memory.ts';
import { strikeDays } from '../../src/tools/strike-news.ts';
import { connect } from '../helpers.ts';

/** Invented articles, worded like the real ones. */
const item = (title: string, text: string, date: string, link = `https://www.tuniscope.com/${encodeURIComponent(title)}`) =>
  `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate><description><![CDATA[${text}]]></description></item>`;
const planned = item('Transport : grève des taxis et louages', 'La fédération annonce une grève les 28, 29 et 30 décembre 2026.', 'Mon, 21 Dec 2026 10:00:00 +0100');
const banks = item('إضراب البنوك', 'أعلنت الجامعة عن إضراب من 11 إلى 15 جانفي 2027.', 'Sat, 26 Dec 2026 10:00:00 +0100');
const local = item('Sousse : les avocats en grève mardi', 'Le barreau appelle à la grève.', 'Sun, 27 Dec 2026 10:00:00 +0100');
const setup = (feed: string | null, saved?: unknown) => connect({
  fetch: async (url) => (url.includes('strikes.json') ? new Response(saved ? JSON.stringify(saved) : 'no', { status: saved ? 200 : 404 }) : new Response(url.includes('tuniscope') ? (feed ?? '') : '', { status: feed === null ? 503 : 200 })),
});
const ask = async (input: Record<string, unknown>, feed: string | null, saved?: unknown) => (await setup(feed, saved)).call('tunisia_strikes', input);

test('lists what is announced, soonest first, for a day, a sector or a place', async () => {
  const feed = planned + banks + local;
  const { data } = await ask({}, feed);
  expect(data.strikes.map((one: any) => [one.sector, one.status, one.first_day, one.last_day, one.places])).toEqual([
    ['transport', 'announced', '2026-12-28', '2026-12-30', []], ['justice', 'announced', '2026-12-29', '2026-12-29', ['Sousse']], ['banks', 'announced', '2027-01-11', '2027-01-15', []],
  ]);
  const sectors = async (input: Record<string, unknown>) => (await ask(input, feed)).data.strikes.map((one: any) => one.sector);
  expect(await sectors({ date: '2026-12-29', place: 'Sfax' })).toEqual(['transport']);
  expect(await sectors({ date: '2027-01-13' })).toEqual(['banks']);
  expect(await sectors({ sector: 'justice', place: 'سوسة' })).toEqual(['justice']);
});

test('the newest article decides: a strike that was called off is not announced as one', async () => {
  const off = item('Transport : la grève des 28, 29 et 30 décembre annulée', 'Un accord a été signé.', 'Sun, 27 Dec 2026 20:00:00 +0100');
  const { data } = await ask({}, off + planned);
  expect(data).toMatchObject({ found: false, strikes: [{ sector: 'transport', status: 'called_off', first_day: '2026-12-28', articles: 2 }] });
  expect(data.notes[0]).toContain('Never say that there is no strike');
  const again = item('Louages : la grève est maintenue', 'La grève du transport des 28, 29 et 30 décembre 2026 aura lieu.', 'Mon, 28 Dec 2026 07:00:00 +0100');
  expect((await ask({}, again + off + planned)).data.strikes[0]).toMatchObject({ status: 'announced', articles: 3 });
  // Not in the title, but in the summary.
  const quiet = item('Taxis : une nouvelle tarification en vue', 'La grève du transport prévue ce lundi 28 décembre 2026 a été suspendue à la suite d’un accord.', 'Mon, 28 Dec 2026 07:00:00 +0100');
  expect((await ask({}, quiet + planned)).data.strikes[0].status).toBe('called_off');
});

test('is not fooled by other uses of the words', async () => {
  const now = 'Mon, 28 Dec 2026 07:00:00 +0100';
  const status = async (title: string, text = 'La grève a lieu le 29 décembre 2026.') => (await ask({}, item(title, text, now))).data.strikes.map((one: any) => one.status);
  expect(await status('Grève des médecins : consultations suspendues')).toEqual(['announced']);
  expect(await status('Vers l’annulation de la grève des médecins')).toEqual(['announced']);
  expect(await status('Grève de la faim devant le ministère')).toEqual([]);
  expect(await status('Grève des joueurs avant le match')).toEqual([]);
  expect(await status('France : grève des trains')).toEqual([]);
  expect(await status('Le spectre d’une grève plane sur les écoles', 'Rien n’est décidé.')).toEqual([]);
});

test('reads the days as the papers write them', () => {
  const days = (title: string, text = '', published = '2026-12-20') => { const span = strikeDays(title, text, published); return span && [span.first, span.last]; };
  expect(days('', 'une grève les lundi 21 et mardi 22 décembre 2026')).toEqual(['2026-12-21', '2026-12-22']);
  expect(days('', 'aujourd’hui lundi 21 et demain mardi 22 décembre 2026, une grève', '2026-12-21')).toEqual(['2026-12-21', '2026-12-22']);
  expect(days('', 'اليوم الإثنين 21 ديسمبر وغداً الثلاثاء 22 ديسمبر 2026', '2026-12-21')).toEqual(['2026-12-21', '2026-12-22']);
  expect(days('', 'أيام 28 و29 و30 و31 ديسمبر 2026')).toEqual(['2026-12-28', '2026-12-31']);
  expect(days('', 'les 30, 31 juillet et 1er août 2025', '2025-07-28')).toEqual(['2025-07-30', '2025-08-01']);
  expect(days('', 'grève les 4 et 5 janvier')).toEqual(['2027-01-04', '2027-01-05']);
  expect(days('Grève aujourd’hui et demain')).toEqual(['2026-12-20', '2026-12-21']);
  // The day when somebody spoke is not the day of the strike.
  expect(days('Grève du transport', 'Le syndicat a annoncé, dimanche 20 décembre 2026, une grève.')).toBeNull();
});

test('keeps a strike that the feeds have forgotten, and works without the saved list', async () => {
  const now = () => new Date('2026-12-28T09:00:00Z');
  const { saved, added, problems } = await rememberStrikes({ now, fetch: async () => new Response(banks + planned.repeat(5)) }, { read: {}, articles: [] }, ['La Presse']);
  expect(added).toBe(2);
  expect(problems).toEqual([]);
  expect(Object.keys(saved.read)).toEqual(['Babnet', 'Business News', 'Kapitalis', 'Tuniscope']);
  expect(JSON.parse(writeStrikes(saved))).toEqual(saved);
  expect((await ask({ sector: 'banks' }, '', saved)).data.strikes).toMatchObject([{ first_day: '2027-01-11' }]);
  expect((await ask({ sector: 'banks' }, '', { articles: 'broken' })).data.found).toBe(false);
  expect((await ask({}, null)).error).toContain('never say that there is no strike');
  expect((await ask({ date: '2026-12-01' }, '')).error).toContain('from 2026-12-28 on');
});

test('warns a traveller', async () => {
  const { call } = await setup(planned + banks);
  const { data } = await call('tunisia_trip', { from: 'Tunis', to: 'Sousse', date: '2026-12-29' });
  expect(data.strikes.list).toMatchObject([{ sector: 'transport', status: 'announced' }]);
  expect(data.notes[0]).toContain('Begin with the strikes');
});
