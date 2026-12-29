import { expect, test } from 'vitest';
import { draw } from '../../public/render.js';
import { strings } from '../../src/site/strings.ts';
import { ramadanOn } from '../../src/timetable.ts';
import { calculate } from '../../src/tools/prayer.ts';
import { places, topics } from '../../src/tools/ramadan.ts';
import { connect } from '../helpers.ts';

const inm = (sobh: string, magreb: string) => (url: string) =>
  Promise.resolve(Response.json({ data: { date: url.match(/\d{4}-\d\d-\d\d/)![0], sobh, dhohr: '12:40', aser: '15:35', magreb, isha: '19:20' } }));
const at = async (now: string, fetch: any = inm('05:47', '17:54')) => {
  const { call } = await connect({ now: () => new Date(now), fetch });
  return async (input: Record<string, unknown>) => {
    const { data, error } = await call('tunisia_ramadan', input);
    if (error) throw new Error(error);
    return data;
  };
};
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

test('counts down to Ramadan before it begins, and says that the date is not sure', async () => {
  const ask = await at('2026-12-28T08:00:00Z');
  const data = await ask({ place: 'tounes' });
  expect(data).toMatchObject({
    ramadan: { from: '2027-02-08', to: '2027-03-09', eid: '2027-03-10', announced: false, starts_in_days: 42 },
    day: { place: 'Tunis', date: '2027-02-08', number: 1, days_after: 29, fast_begins: '05:47', iftar: '17:54', fast_minutes: 727, official: true, next: null },
    freshness: 'published',
  });
  expect(data.notes.join()).toContain('Mufti');
});

test('counts the minutes to the next moment of the day', async () => {
  // Tunisia is at UTC+1.
  const next = async (now: string) => (await (await at(now))({ place: 'Sfax' })).day;
  expect((await next('2027-02-10T03:47:00Z')).next).toEqual({ what: 'fast_begins', at: '05:47', in_minutes: 60 });
  expect(await next('2027-02-10T15:54:00Z')).toMatchObject({ number: 3, days_after: 27, next: { what: 'iftar', at: '17:54', in_minutes: 60 } });
  expect((await next('2027-02-10T16:54:00Z')).next).toEqual({ what: 'fast_begins', at: '05:47', in_minutes: 713 });
  // After the last iftar no fast follows.
  expect(await next('2027-03-09T18:00:00Z')).toMatchObject({ number: 30, days_after: 0, next: null });
});

test('knows the first day that the Mufti announced for 2026', () => {
  expect(ramadanOn('2026-02-18')).toBeUndefined();
  expect(ramadanOn('2026-02-19')).toMatchObject({ estimated: false, to: '2026-03-19' });
});

test('gives the whole month, without asking the weather institute thirty times', async () => {
  const ask = await at('2026-12-28T08:00:00Z', () => { throw new Error('no request wanted'); });
  const { month, month_place, freshness } = await ask({ topic: 'month', place: 'صفاقس' });
  expect(month_place).toBe('Sfax');
  expect(freshness).toBe('calculated');
  expect(month).toHaveLength(30);
  expect(month[0]).toMatchObject({ number: 1, date: '2027-02-08', weekday: 'Monday' });
  expect(month[29]).toMatchObject({ number: 30, date: '2027-03-09' });
  for (let i = 1; i < 30; i++) expect(minutes(month[i].iftar)).toBeGreaterThanOrEqual(minutes(month[i - 1].iftar));
});

test('calculated times never cut a fast short, against what INM publishes', () => {
  const published = [
    ['Tunis', 36.819, 10.166, '2027-02-08', '05:47', '17:54'], ['Tunis', 36.819, 10.166, '2027-03-09', '05:13', '18:23'],
  ] as const;
  for (const [, lat, lon, date, fajr, maghrib] of published) {
    const ours = calculate(lat, lon, date);
    expect(minutes(fajr) - minutes(ours.fajr)).toBeGreaterThanOrEqual(0);
    expect(minutes(ours.maghrib) - minutes(maghrib)).toBeGreaterThanOrEqual(0);
    expect(minutes(fajr) - minutes(ours.fajr)).toBeLessThanOrEqual(5);
    expect(minutes(ours.maghrib) - minutes(maghrib)).toBeLessThanOrEqual(5);
  }
});

test('says which year the hours and the metro times are from', async () => {
  const ask = await at('2027-02-01T08:00:00Z');
  const { hours, hours_year, notes } = await ask({ topic: 'hours' });
  expect(hours_year).toBe(2026);
  expect(notes.join()).toContain('Ramadan 2026');
  expect(new Set(hours.map(({ where }: any) => where))).toEqual(new Set(places));
  for (const { opens, closes } of hours) expect(minutes(closes)).toBeGreaterThan(minutes(opens));
  const { transport } = await ask({ topic: 'transport' });
  expect(transport).toHaveLength(7);
  expect(transport.at(-1)).toMatchObject({ line: 'TGM', last_before_iftar: { to_suburbs: '17:15', to_centre: '17:00' }, first_after_iftar: { to_suburbs: '19:15' } });
  expect(transport[2]).toMatchObject({ line: 'metro 3', first_after_iftar: null, last: null });
});

test('sets each Ramadan against the last whole month before it', async () => {
  const { food, notes } = await (await at('2027-02-01T08:00:00Z'))({ topic: 'food' });
  expect(food[0]).toMatchObject({
    id: 'tomatoes',
    ramadan_2025: { before: '2025-02', during: '2025-03', dinars_before: 1.3, dinars_during: 1.674, percent: 29 },
    ramadan_2026: { before: '2026-01', during: '2026-03', dinars_before: 1.255, dinars_during: 1.865, percent: 49 },
  });
  expect(notes.join()).toContain('does not show that Ramadan caused');
});

test('does the sums of zakat with the published amounts', async () => {
  const ask = await at('2027-03-01T08:00:00Z');
  expect((await ask({ topic: 'zakat', people: 5, savings: 40_000 })).zakat).toMatchObject({ fitr_each: 2, fitr_year: 2026, fitr_total: 10, savings_due: 1000 });
  expect((await ask({ topic: 'zakat', savings: 34_369.355 })).zakat).toMatchObject({ fitr_total: null, savings_due: 0 });
  expect((await ask({ topic: 'zakat', savings: 34_369.356 })).zakat.savings_due).toBe(859.234);
  expect((await ask({ topic: 'zakat' })).zakat.savings_due).toBeNull();
  // The threshold is for one lunar year only.
  expect((await (await at('2027-07-01T08:00:00Z'))({ topic: 'zakat' })).notes.join()).toContain('which is over');
});

test('compares a trip with iftar in the town of arrival', async () => {
  const asked: string[] = [];
  const ask = await at('2026-12-28T08:00:00Z', (url: string) => (asked.push(url), inm('05:40', '17:50')(url)));
  const { travel, notes } = await ask({ topic: 'travel', from: 'tounes', to: 'سوسة', date: '2027-02-10', leave: '14:00' });
  expect(asked).toHaveLength(1); // one town only: where the trip ends
  expect(travel).toMatchObject({ from: 'Tunis', to: 'Sousse', iftar: '17:50', official: true, leave: '14:00' });
  expect(travel.by.map(({ mode }: any) => mode)).toEqual(['train', 'coach']);
  for (const { next, last_in_time } of travel.by) {
    expect(minutes(next.departs)).toBeGreaterThanOrEqual(840);
    expect(minutes(last_in_time.arrives)).toBeLessThanOrEqual(1070);
    expect(last_in_time.minutes_before_iftar).toBe(1070 - minutes(last_in_time.arrives));
  }
  const { road } = travel;
  expect(minutes(road.leave_before) + road.minutes).toBeLessThanOrEqual(1055);
  expect(minutes(road.leave_before) + road.minutes).toBeGreaterThan(1050);
  expect(road.in_time).toBe(true);
  expect(notes.join()).toContain('NORMAL timetables');
  expect(notes.join()).toContain('Never suggest driving faster');
  const late = (await ask({ topic: 'travel', from: 'Tunis', to: 'Sousse', date: '2027-02-10', leave: '17:30' })).travel;
  expect(late.road.in_time).toBe(false);
  for (const { next } of late.by) expect(next === null || next.minutes_before_iftar < 0).toBe(true);
});

test('starts a trip from now on the day itself, and refuses what it cannot answer', async () => {
  const ask = await at('2027-02-10T13:30:00Z');
  expect((await ask({ topic: 'travel', from: 'Tunis', to: 'Sfax' })).travel).toMatchObject({ date: '2027-02-10', leave: '14:30' });
  expect((await ask({ topic: 'travel', from: 'Tunis', to: 'Sfax', date: '2027-02-11' })).travel).toMatchObject({ leave: null, by: [{ next: null }, { next: null }] });
  await expect(ask({ topic: 'travel', from: 'Tunis' })).rejects.toThrow(/where it ends/);
  await expect(ask({ topic: 'travel', from: 'Tunis', to: 'tounes' })).rejects.toThrow(/same town/);
  await expect(ask({ topic: 'travel', from: 'Tunis', to: 'Sfax', date: '2027-02-09' })).rejects.toThrow(/in the past/);
  await expect(ask({ topic: 'travel', from: 'Le Kef', to: 'Tozeur' })).rejects.toThrow(/do not guess/);
  await expect(ask({ topic: 'day', place: 'Tunis', leave: '14:00' })).rejects.toThrow(/does not belong/);
});

test('refuses instead of guessing', async () => {
  const ask = await at('2026-12-28T08:00:00Z');
  await expect(ask({})).rejects.toThrow(/Ask the user where/);
  await expect(ask({ place: 'Tunis', date: '2027-01-10' })).rejects.toThrow(/not in Ramadan/);
  await expect(ask({ place: 'Tunis', date: '2027-03-10' })).rejects.toThrow(/no Ramadan after/);
  await expect(ask({ topic: 'hours', people: 3 })).rejects.toThrow(/does not belong/);
  await expect(ask({ topic: 'zakat', saving: 50_000 })).rejects.toThrow(/saving/); // a wrong name is not ignored
  await expect((await at('2027-04-01T08:00:00Z'))({ place: 'Tunis' })).rejects.toThrow(/no Ramadan after/);
});

test('draws every topic in every language, and nothing from outside as HTML', async () => {
  const ask = await at('2027-02-10T12:00:00Z');
  const evil = '<img src=x>';
  for (const topic of topics) {
    const answer = await ask({ topic, ...(topic === 'day' || topic === 'month' ? { place: 'Tunis' } : topic === 'travel' ? { from: 'Tunis', to: 'Sousse', leave: '14:00' } : topic === 'zakat' ? { people: 2, savings: 1 } : {}) });
    const bad = JSON.parse(JSON.stringify(answer), (key, value) => (['place', 'month_place', 'fast_begins', 'iftar', 'banks', 'opens', 'line', 'end', 'end_ar', 'to_centre', 'percent', 'fitr_year', 'number'].includes(key) ? evil : value));
    for (const lang of ['en', 'fr', 'ar'] as const) {
      expect(draw('ramadan', answer, lang, strings[lang])).not.toMatch(/undefined|null|NaN|\{\w+\}/);
      expect(draw('ramadan', bad, lang, strings[lang])).not.toContain('<img');
    }
  }
});
