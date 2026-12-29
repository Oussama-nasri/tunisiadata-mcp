import { expect, test } from 'vitest';
import { papers } from '../../src/tools/school.ts';
import { bacs } from '../../src/tools/university.ts';
import { connect } from '../helpers.ts';

const { call } = await connect();
const ask = async (input: Record<string, unknown> = {}) => {
  const { data, error } = await call('tunisia_school_calendar', input);
  if (error) throw new Error(error);
  return data;
};

test('says what kind of day it is', async () => {
  const kind = async (date: string, who = 'school') => (await ask({ date, who })).that_day;
  expect(await kind('2026-09-10')).toBe('not_started');
  expect(await kind('2026-09-10', 'university')).toBe('term');
  expect(await ask({ date: '2026-12-27' })).toMatchObject({ that_day: 'holiday', back_on: '2026-12-28', that_day_name: { fr: 'Vacances d’hiver' } });
  expect(await ask()).toMatchObject({ date: '2026-12-28', that_day: 'term', back_on: null, that_day_name: null });
  expect(await ask({ date: '2027-01-01' })).toMatchObject({ that_day: 'public_holiday', that_day_name: { en: 'New Year’s Day' } });
  expect(await kind('2027-01-10')).toBe('sunday');
  expect(await kind('2027-07-20')).toBe('summer');
  expect(await kind('2027-07-20', 'university')).toBe('not_published');
  // Universities have other spring dates than schools.
  expect([await kind('2027-03-16'), await kind('2027-03-16', 'university'), await kind('2027-04-02'), await kind('2027-04-02', 'university')]).toEqual(['holiday', 'term', 'term', 'holiday']);
});

test('the dates of the ministry’s two documents, with their days of the week', async () => {
  const { coming } = await ask({ date: '2026-09-01' });
  const at = (name: string) => coming.find((item: any) => item.name.startsWith(name));
  const official = [
    ['First day of school', 'Tuesday', '2026-09-15', '2026-09-15'], ['First half', 'Monday', '2026-10-26', '2026-11-01'], ['Winter', 'Monday', '2026-12-14', '2026-12-27'], ['Second half', 'Monday', '2027-02-01', '2027-02-07'],
    ['Spring', 'Monday', '2027-03-15', '2027-03-28'], ['Last day', 'Wednesday', '2027-06-30', '2027-06-30'], ['Bac results, main', 'Tuesday', '2027-06-22', '2027-06-22'], ['Bac results, control', 'Sunday', '2027-07-11', '2027-07-11'],
    ['9th-year exam results', 'Monday', '2027-07-05', '2027-07-05'], ['6th-year contest results', 'Friday', '2027-07-09', '2027-07-09'],
  ];
  for (const [name, weekday, from, to] of official) expect(at(name!), name).toMatchObject({ weekday, from, to, confirmed: true });
  for (const [name, weekday, from] of [['Evacuation', 'Thursday', '2026-10-15'], ['Revolution', 'Thursday', '2026-12-17'], ['Independence', 'Saturday', '2027-03-20'], ['Martyrs', 'Friday', '2027-04-09'], ['Labour', 'Saturday', '2027-05-01']]) expect(at(name!), name).toMatchObject({ weekday, from, kind: 'public_holiday' });
  expect(coming.map((item: any) => item.from)).toEqual(coming.map((item: any) => item.from).toSorted());
  for (const item of coming) expect(item.confirmed, item.name).toBe(!(item.kind === 'tests' || /Eid|Islamic/.test(item.name)));
});

test('keeps only what is going on or ahead', async () => {
  const { coming, notes } = await ask({ date: '2027-06-05' });
  expect(coming[0]).toMatchObject({ kind: 'exam', in_days: -3 });
  expect(coming.every((item: any) => item.to >= '2027-06-05')).toBe(true);
  expect(notes.join()).not.toContain('test periods');
});

test('the bac timetable stays on the official days and is marked as unconfirmed', async () => {
  for (const bac of bacs) {
    const { bac_timetable, notes } = await ask({ bac });
    expect([...new Set(bac_timetable.map((item: any) => Number(item.date.slice(-2))))], bac).toEqual([2, 3, 4, 7, 8, 9]);
    for (const [at, item] of bac_timetable.entries()) {
      expect(item.starts < item.ends).toBe(true);
      const next = bac_timetable[at + 1];
      if (next?.date === item.date) expect(next.starts > item.ends, `${bac} ${item.date}`).toBe(true);
    }
    expect(notes.join()).toContain('convocation');
  }
  expect(papers.mathematics.find(([, , , subject]) => subject === 'maths')).toEqual([3, '08:00', '12:00', 'maths']);
  expect((await ask()).bac_timetable).toBeNull();
});

test('universities: no invented exam dates; other years are refused', async () => {
  const { coming, notes } = await ask({ who: 'university' });
  expect(coming.some((item: any) => ['exam', 'tests', 'end'].includes(item.kind))).toBe(false);
  expect(notes.join()).toContain('each university institution');
  for (const date of ['2026-08-31', '2027-09-01']) await expect(ask({ date })).rejects.toThrow('do not guess');
});
