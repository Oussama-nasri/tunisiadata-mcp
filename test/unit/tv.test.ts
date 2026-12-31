import { expect, test } from 'vitest';
import { draw } from '../../public/render.js';
import { strings } from '../../src/site/strings.ts';
import { readSchedule } from '../../src/tools/tv.ts';
import { connect } from '../helpers.ts';

// The shape of the pages of tunisiatv.tn, with invented programmes.
const slot = (from: string, to: string, title: string) => `<div class="desc"><time>${from} - ${to}</time><h3><a href="/ar/emission/1/x">${title}</a></h3><p>About it</p></div>`;
const one = [slot('06:00', '08:59', 'Morning'), slot('09:00', '19:59', 'Day &amp; <b>more</b> '), slot('20:00', '20:29', 'News'), slot('20:45', '00:14', 'Film'), slot('00:15', '05:59', 'Night')].join('');
const two = [slot('06:00', '09:59', 'A'), slot('10:00', '11:09', 'Series'), slot('10:00', '12:59', 'Parliament'), slot('13:00', '23:59', 'B')].join('');
const at = async (now: string, pages: [string | null, string | null] = [one, two]) => {
  const asked: string[] = [];
  const { call } = await connect({
    now: () => new Date(now),
    fetch: async (url) => {
      asked.push(url);
      const page = pages[url.endsWith('watania1') ? 0 : 1];
      return page === null ? new Response('', { status: 500 }) : new Response(page);
    },
  });
  return { asked, ask: async (input: Record<string, unknown> = {}) => {
    const { data, error } = await call('tunisia_tv', input);
    if (error) throw new Error(error);
    return data;
  } };
};
const titles = (list: any[]) => list.map(({ title }) => title);

test('asks once more when the site sends an empty page', async () => {
  let asked = 0;
  const { call } = await connect({ fetch: async () => (asked++ ? new Response(one) : new Response('<html></html>')) });
  const { data } = await call('tunisia_tv', { channel: 'watania1' });
  expect(asked).toBe(2);
  expect(data.channels[0].programmes.length).toBeGreaterThan(3);
});

test('says what is on now, on Tunisian time', async () => {
  // Tunisia is at UTC+1.
  const on = async (now: string) => (await (await at(now)).ask()).channels.map((c: any) => titles(c.now));
  expect(await on('2026-12-28T09:30:00Z')).toEqual([['Day & more'], ['Series', 'Parliament']]);
  expect(await on('2026-12-28T19:29:00Z')).toEqual([['News'], ['B']]);
  expect(await on('2026-12-28T19:35:00Z')).toEqual([[], ['B']]); // a gap
  expect(await on('2026-12-28T22:30:00Z')).toEqual([['Film'], ['B']]); // runs past midnight
});

test('does not guess after midnight, when the page can be of either day', async () => {
  const { channels, notes } = await (await at('2026-12-28T23:30:00Z')).ask();
  expect(channels.map((c: any) => c.now)).toEqual([[], []]);
  expect(notes.join()).toContain('after midnight');
  expect(channels[0].programmes.at(-1)).toMatchObject({ title: 'Night', after_midnight: true });
});

test('reads one channel when asked, and says when one is missing', async () => {
  const single = await at('2026-12-28T09:30:00Z');
  expect((await single.ask({ channel: 'watania2' })).channels).toHaveLength(1);
  expect(single.asked).toHaveLength(1);
  const half = await (await at('2026-12-28T09:30:00Z', [null, two])).ask();
  expect(half).toMatchObject({ channels: [{ id: 'watania2' }], not_read: ['Watania 1'] });
  await expect((await at('2026-12-28T09:30:00Z', [null, null])).ask()).rejects.toThrow(/do not guess/);
  await expect((await at('2026-12-28T09:30:00Z', ['<html>new design</html>', ''])).ask()).rejects.toThrow(/do not guess/);
});

test('leaves out what is not a time', () => {
  expect(readSchedule(slot('29:00', '30:00', 'No') + slot('07:00', '07:30', ' ') + slot('08:00', '08:30', 'Yes'))).toEqual([{ from: '08:00', to: '08:30', title: 'Yes', after_midnight: false }]);
});

test('Ramadan series: no invented times or channels, and no request', async () => {
  const { ask, asked } = await at('2026-12-28T08:00:00Z');
  const { series, radio, last_year, season, notes } = await ask({ topic: 'ramadan' });
  expect(asked).toEqual([]);
  expect(season).toMatchObject({ year: 2027, from: '2027-02-08' });
  expect(series.every(({ time }: any) => time === null)).toBe(true);
  expect(series.find(({ title }: any) => title === 'El Aqrab')).toMatchObject({ channel: 'El Hiwar Ettounsi', new_season: false, director: { name: 'Sawssen Jemni', name_ar: 'سوسن الجمني' }, status: 'reported' });
  expect(series.filter(({ status }: any) => status === 'not_settled').map(({ title }: any) => title)).toEqual(['El Haq Haq', 'Arken Harb']);
  expect(radio).toHaveLength(6);
  expect(last_year).toContainEqual(expect.objectContaining({ title: 'Accident', time: '19:00' }));
  expect(notes.join()).toContain('not a programme that the channels have confirmed');
});

test('says when the Ramadan list has become old', async () => {
  const notes = async (now: string) => (await (await at(now)).ask({ topic: 'ramadan' })).notes.join();
  expect(await notes('2027-02-20T12:00:00Z')).toContain('made before it');
  expect(await notes('2027-03-10T12:00:00Z')).toContain('is over');
  await expect((await at('2026-12-28T08:00:00Z')).ask({ topic: 'ramadan', channel: 'watania1' })).rejects.toThrow(/belongs to the topic/);
  await expect((await at('2026-12-28T08:00:00Z')).ask({ chanel: 'watania1' })).rejects.toThrow(/chanel/);
});

test('draws both topics in every language, and nothing from outside as HTML', async () => {
  const { ask } = await at('2026-12-28T18:00:00Z', [one, null]);
  const answers = [await ask(), await ask({ topic: 'ramadan' })];
  for (const answer of answers) {
    const bad = JSON.parse(JSON.stringify(answer), (key, value) => (['title', 'title_ar', 'from', 'channel', 'name', 'name_ar', 'time', 'days'].includes(key) ? '<img src=x>' : value));
    for (const lang of ['en', 'fr', 'ar'] as const) {
      expect(draw('tv', answer, lang, strings[lang])).not.toMatch(/undefined|null|NaN|\{\w+\}/);
      expect(draw('tv', bad, lang, strings[lang])).not.toContain('<img');
    }
  }
});
