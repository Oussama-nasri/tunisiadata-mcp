import { expect, test } from 'vitest';
import worker from '../../src/index.ts';
import { addDays, daysBetween } from '../../src/core.ts';
import data from '../../src/data/iftar.json' with { type: 'json' };
import { iftarTimes, slug } from '../../src/iftar.ts';
import { places } from '../../src/places.ts';
import { timetable } from '../../src/timetable.ts';

const get = (path: string) => worker.fetch(new Request(`https://example.test${path}`));
const unfold = (text: string) => text.replaceAll('\r\n ', '');

test('the stored times are the calculated ones, for the Ramadan of the calendar', () => {
  expect(timetable.ramadan).toContainEqual(expect.objectContaining({ from: data.from, to: data.to }));
  const days = Array.from({ length: daysBetween(data.from, data.to) + 1 }, (_, i) => addDays(data.from, i));
  expect(data.towns).toEqual(iftarTimes(places, days));
  expect(Object.keys(data.towns)).toHaveLength(31);
  for (const id of Object.keys(data.towns)) expect(id).toMatch(/^[a-z-]+$/);
  expect(slug('La Marsa')).toBe('la-marsa');
});

test('the calendar file has two events a day, at the right time, with the reminders asked for', async () => {
  const answer = await get('/iftar/sfax.ics?lang=fr&iftar=10&fast=45');
  expect(answer.headers.get('Content-Type')).toContain('text/calendar');
  const raw = await answer.text();
  for (const line of raw.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(raw).not.toMatch(/[^\r]\n/);
  const file = unfold(raw);
  expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(60);
  expect(new Set(file.match(/UID:.*/g))).toHaveLength(60);
  const iftar = data.towns.sfax[2]!.slice(4, 8); // the first day, in Tunisia, one hour ahead of UTC
  expect(file).toContain(`DTSTART:20270208T${String(Number(iftar.slice(0, 2)) - 1).padStart(2, '0')}${iftar.slice(2)}00Z`);
  expect(file.match(/TRIGGER:-PT10M/g)).toHaveLength(30);
  expect(file.match(/TRIGGER:-PT45M/g)).toHaveLength(30);
  expect(file).toContain('SUMMARY:Début du jeûne · Sfax');
  expect(file).toContain('attendez l’appel');
});

test('without reminders there is no alarm, and odd values are ignored', async () => {
  for (const path of ['/iftar/tunis.ics', '/iftar/tunis.ics?iftar=9999&fast=x&lang=xx']) expect(await (await get(path)).text()).not.toContain('VALARM');
  for (const path of ['/iftar/nowhere.ics', '/iftar/constructor.ics', '/iftar/Tunis.ics']) expect((await get(path)).status, path).toBe(404);
});
