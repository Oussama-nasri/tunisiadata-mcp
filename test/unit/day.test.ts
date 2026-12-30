import { expect, test } from 'vitest';
import { connect, fakeFetch, fixture } from '../helpers.ts';

const inm = fixture('inm');
/** INM's answer for the day asked. */
const prayers = (date: string) => ({ ...inm, data: { ...inm.data, date: `${date}${inm.data.date.slice(10)}` } });
const at = (now: string, answers: Record<string, unknown>) => ({ ...fakeFetch(answers), now: () => new Date(now) });
const day = async (now: string, args: Record<string, unknown>, answers?: Record<string, unknown>) => {
  const date = (args.date as string | undefined) ?? now.slice(0, 10);
  const { call } = await connect(at(now, answers ?? { 'open-meteo': fixture('forecast'), 'meteo.tn': prayers(date) }));
  return call('tunisia_my_day', args);
};

test('puts the weather, the prayers and what comes next in one answer', async () => {
  const { data, error } = await day('2026-12-26T08:00:00Z', { place: 'sfa9es', plate: 'odd', first_registered: '2021-06-15' });
  expect(error).toBeUndefined();
  expect(data).toMatchObject({ place: 'Sfax', date: '2026-12-26', weekday: 'Saturday', weather: { now_c: 11.1 }, day_off: null, ramadan: null, fast_tomorrow: null, too_far: false });
  expect(data.prayers).toMatchObject({ official: true, next: 'dhuhr' });
  expect(data.coming_up.map((one: any) => [one.what, one.date, one.days_left])).toEqual([
    ['holiday', '2027-01-01', 6], ['vignette', '2027-04-05', 100], ['inspection', '2027-06-15', 171],
  ]);
});

test('for tomorrow, takes that day’s forecast and names no next prayer', async () => {
  const { data } = await day('2026-12-26T08:00:00Z', { place: 'Sfax', date: '2026-12-27' });
  expect(data.weather).toMatchObject({ max_c: fixture('forecast').daily.temperature_2m_max[1], now_c: null });
  expect(data.prayers.next).toBeNull();
  expect(data.coming_up[0].days_left).toBe(5);
});

test('after isha there is no next prayer today', async () => {
  expect((await day('2026-12-26T22:30:00Z', { place: 'Sfax' })).data.prayers.next).toBeNull();
});

test('without the weather or INM, the rest still comes and says so', async () => {
  const { data, error } = await day('2027-03-20T08:00:00Z', { place: 'Sfax' }, { 'open-meteo': 'down', 'meteo.tn': 'down' });
  expect(error).toBeUndefined();
  expect(data).toMatchObject({ weather: null, day_off: { name: 'Independence Day' }, prayers: { official: false } });
  expect(data.notes.join()).toContain('do not guess the weather');
  expect(data.coming_up).toMatchObject([{ what: 'holiday', name: 'Martyrs’ Day', days_left: 20 }]);
  const january = (await day('2027-01-20T08:00:00Z', { place: 'Sfax' })).data;
  expect(january.coming_up).toMatchObject([{ what: 'ramadan', estimated: true }]);
});

test('refuses days it has no forecast for, and impossible car dates', async () => {
  for (const wrong of [{ date: '2026-12-25' }, { date: '2027-01-02' }, { last_inspection: '2025-01-01' }, { first_registered: '2030-01-01' }])
    expect((await day('2026-12-26T08:00:00Z', { place: 'Sfax', ...wrong })).error, JSON.stringify(wrong)).toBeDefined();
});

test('shows the announced cuts of the governorate that are not over, once each, the town first', async () => {
  const item = (title: string, text: string, day: number, id: number) => `<item><title>${title}</title><link>https://www.tuniscope.com/article/${id}</link><pubDate>${new Date(Date.UTC(2026, 11, day, 9)).toUTCString()}</pubDate><description>${text}</description></item>`;
  const news = `<rss>${[
    item('Coupure d’eau à Agareb', 'La SONEDE a annoncé une coupure le 29 décembre 2026.', 26, 1),
    item('انقطاع الماء في عقارب', 'أعلنت الصوناد عن انقطاع الماء يوم 29 ديسمبر 2026.', 26, 2),
    item('Coupure d’électricité à Sfax', 'La STEG a annoncé une coupure le 27 décembre 2026.', 25, 3),
    item('Coupure d’eau à Sfax', 'La SONEDE a annoncé une coupure le 24 décembre 2026.', 23, 4),
    item('Coupure d’eau à Sousse', 'La SONEDE a annoncé une coupure le 29 décembre 2026.', 23, 5),
    item('Coupure d’eau à Sfax', 'La SONEDE a annoncé une coupure ce mercredi.', 22, 6),
  ].join('')}</rss>`;
  const base = at('2026-12-26T10:00:00Z', { 'open-meteo': fixture('forecast'), 'meteo.tn': prayers('2026-12-26') });
  const { call } = await connect({ ...base, fetch: async (url, init) => (url.includes('tuniscope') ? new Response(news) : url.includes('lapresse') ? new Response('', { status: 503 }) : base.fetch(url, init)) });
  const { data } = await call('tunisia_my_day', { place: 'sfa9es' });
  expect(data.cuts).toMatchObject({ more: 0, not_read: ['La Presse', 'Kapitalis', 'Business News'], notices: [{ places: ['Sfax'], kind: 'power', last_day_named: '2026-12-27' }, { places: ['Agareb'], kind: 'water' }] });
  expect(data.cuts.notices).toHaveLength(2);
  expect((await call('tunisia_my_day', { place: 'Sfax', date: '2026-12-28' })).data.cuts.notices).toMatchObject([{ places: ['Agareb'] }]);
  expect((await call('tunisia_my_day', { place: 'Bizerte' })).data).toMatchObject({ cuts: { notices: [] } });
});

test('without the newspapers, says that cuts could not be checked', async () => {
  const { data } = await day('2026-12-26T08:00:00Z', { place: 'Sfax' });
  expect(data.cuts).toBeNull();
  expect(data.notes.join()).toContain('could not be checked');
});

/** INM answers for any day asked. */
const everyDay = (now: string, args: Record<string, unknown>) => {
  const base = at(now, { 'open-meteo': fixture('forecast') });
  return connect({ ...base, fetch: async (url, init) => {
    const date = /horaire_gouvernorat\/([\d-]+)/.exec(url)?.[1];
    return date ? Response.json(prayers(date)) : base.fetch(url, init);
  } }).then(({ call }) => call('tunisia_my_day', args));
};

test('in Ramadan, starts with iftar and what changes that day', async () => {
  const { data, error } = await everyDay('2027-02-08T14:00:00Z', { place: 'Sfax' }); // a Monday, 15:00 in Tunisia
  expect(error).toBeUndefined();
  expect(data.ramadan).toMatchObject({ number: 1, days_after: 29, announced: false, iftar: '18:02', fast_begins: '05:38', fast_minutes: 744, next: { what: 'iftar', in_minutes: 182 }, metro: [], year: 2026, zakat_fitr: null });
  expect(data.ramadan.open).toEqual([{ where: 'offices', opens: '08:00', closes: '14:30' }, { where: 'post', opens: '08:00', closes: '13:30' }, { where: 'bank', opens: '08:30', closes: '12:45' }]);
  expect(data.fast_tomorrow).toBe('05:38');
  expect(data.notes.join()).toContain('Ramadan 2026');
  const night = (await everyDay('2027-02-08T20:00:00Z', { place: 'Sfax' })).data.ramadan.next;
  expect(night).toEqual({ what: 'fast_begins', at: '05:38', in_minutes: 180 + 338 });
  expect((await everyDay('2027-02-09T03:00:00Z', { place: 'Sfax' })).data.ramadan.next).toMatchObject({ what: 'fast_begins', in_minutes: 98 });
});

test('in Ramadan, follows the weekday, the town and the end of the month', async () => {
  const on = async (date: string, place = 'Sfax') => (await everyDay('2026-12-30T09:00:00Z', { place, date })).data;
  const friday = await on('2027-02-12', 'La Marsa');
  expect(friday).toMatchObject({ too_far: true, weather: null, cuts: null });
  expect(friday.ramadan.open[0]).toEqual({ where: 'offices', opens: '08:00', closes: '13:30' });
  expect(friday.ramadan.metro).toHaveLength(7);
  expect(friday.ramadan.metro.at(-1)).toMatchObject({ line: 'TGM', to_suburbs: '17:15', to_centre: '17:00' });
  expect((await on('2027-02-13')).ramadan.open.map((one: any) => one.where)).toEqual(['post']);
  expect((await on('2027-02-14')).ramadan.open).toEqual([]);
  expect(friday.notes.join()).not.toContain('did not answer');
  const last = await on('2027-03-09');
  expect(last).toMatchObject({ ramadan: { number: 30, days_after: 0, zakat_fitr: 2, next: null }, fast_tomorrow: null, coming_up: [{ what: 'holiday', name: 'Eid al-Fitr', days_left: 1 }, { what: 'holiday' }] });
});

test('the evening before Ramadan, gives the first fast and waits for the Mufti', async () => {
  const { data } = await everyDay('2027-02-07T17:00:00Z', { place: 'Sfax' });
  expect(data).toMatchObject({ ramadan: null, fast_tomorrow: '05:38' });
  expect(data.notes.join()).toContain('Mufti announces it on the evening of 2027-02-07');
});
