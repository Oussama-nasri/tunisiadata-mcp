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
  expect(data).toMatchObject({ place: 'Sfax', date: '2026-12-26', weekday: 'Saturday', weather: { now_c: 11.1 }, day_off: null, ramadan: false });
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
