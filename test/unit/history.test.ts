import { expect, test } from 'vitest';
import { cutsIn, remember, write, type Kept, type Memory } from '../../src/memory.ts';
import { connect } from '../helpers.ts';

/** Invented notices. */
const notice = (title: string, more: Partial<Kept> = {}): Kept => ({ kind: 'water', title, places: ['Gabès'], governorates: ['Gabès'], published: '2026-11-10', last_day_named: '2026-11-11', paper: 'La Presse', link: `https://www.lapresse.tn/${encodeURIComponent(title)}/`, ...more });
const memory: Memory = {
  papers: { 'La Presse': { since: '2026-09-22', read: '2026-12-28', gaps: [] }, Tuniscope: { since: '2026-12-16', read: '2026-12-28', gaps: [] } },
  notices: [
    notice('e', { kind: 'power', places: ['Msaken'], governorates: ['Sousse'], published: '2026-12-20', last_day_named: null }),
    notice('d', { places: ['Zarzis'], governorates: ['Médenine'], published: '2026-12-02', last_day_named: '2026-12-02' }),
    notice('c', { places: ['El Hamma'], published: '2026-11-20', last_day_named: null }),
    notice('b', { paper: 'Tuniscope', places: ['Gabès', 'El Hamma'] }),
    notice('a'),
  ],
};
const ask = async (input: Record<string, unknown>, body: string | null = write(memory)) =>
  (await connect({ fetch: async () => new Response(body ?? 'no', { status: body === null ? 404 : 200 }) })).call('tunisia_cuts_history', input);

test('counts a cut announced in two papers once, and keeps what both say', () => {
  const cuts = cutsIn(memory.notices);
  expect(cuts.map(({ title }) => title)).toEqual(['e', 'd', 'c', 'a']);
  expect(cutsIn([notice('vague', { places: [], governorates: [] }), ...memory.notices])).toHaveLength(4);
  expect(cuts.at(-1)!.places).toEqual(['Gabès', 'El Hamma']);
});

test('counts by month for a town and its governorate, and says what it cannot know', async () => {
  const { data } = await ask({ place: 'el hamma' });
  expect(data).toMatchObject({ governorate: 'Gabès', from: '2026-09-22', to: '2026-12-28', announced: 2, naming_place: 2, water: 2, power: 0, by_governorate: [] });
  expect(data.by_month).toEqual(['2026-09', '2026-10', '2026-11', '2026-12'].map((month) => ({ month, water: month === '2026-11' ? 2 : 0, power: 0, read_in: ['2026-10', '2026-11'].includes(month) ? ['La Presse'] : [] })));
  expect(data.notes.join()).toMatch(/never "happened".*Tuniscope was read only from 2026-12-16.*Never call the difference a rise/s);
  expect((await ask({ place: 'Bizerte' })).data).toMatchObject({ announced: 0, naming_place: null });
  expect((await ask({ place: 'Bizerte' })).data.notes.join()).toContain('Never say that there was no cut');
});

test('covers the whole country, one kind, or some days', async () => {
  const { data } = await ask({});
  expect(data).toMatchObject({ announced: 4, water: 3, power: 1, place: null });
  expect(data.by_governorate[0]).toEqual({ governorate: 'Gabès', announced: 2 });
  expect((await ask({ kind: 'power', from: '2026-12-01' })).data).toMatchObject({ announced: 1, from: '2026-12-01' });
  expect((await ask({ from: '2025-01-01', to: '2025-06-01' })).error).toContain('saved from 2026-09-22');
  expect((await ask({}, null)).error).toContain('Do not guess');
  expect((await ask({}, '{"notices":[]}')).error).toContain('changed its data format');
});

test('says which papers were read all through a month', async () => {
  const papers = (gaps: { from: string; to: string }[]): Memory => ({ papers: { 'La Presse': { since: '2026-09-22', read: '2026-12-28', gaps } }, notices: memory.notices });
  const wholes = async (gaps: { from: string; to: string }[]) => (await ask({}, write(papers(gaps)))).data.by_month.filter(({ read_in }: { read_in: string[] }) => read_in.length).map(({ month }: { month: string }) => month);
  expect(await wholes([])).toEqual(['2026-10', '2026-11']);
  expect(await wholes([{ from: '2026-10-28', to: '2026-11-02' }])).toEqual([]);
});

// ---- The daily reading
const old = '<item><title>Autre</title><link>https://www.tuniscope.com/x</link><pubDate>Mon, 28 Dec 2026 07:00:00 +0100</pubDate></item>'.repeat(5);
const cut = '<item><title>Coupure d’eau à Zarzis</title><link>https://www.tuniscope.com/1</link><pubDate>Sun, 27 Dec 2026 10:00:00 +0100</pubDate><description>La SONEDE a annoncé une coupure le mardi 29 décembre 2026.</description></item>';
const read = (tuniscope: string, now = '2026-12-28T09:00:00Z', start = memory) =>
  remember({ now: () => new Date(now), fetch: async (url) => new Response(url.includes('tuniscope') ? tuniscope : old) }, start);

test('adds only what is new, and nothing twice', async () => {
  const first = await read(cut + old);
  expect(first).toMatchObject({ added: 1, problems: [] });
  expect(first.memory.notices[0]).toEqual({ kind: 'water', title: 'Coupure d’eau à Zarzis', places: ['Zarzis'], governorates: ['Médenine'], published: '2026-12-27', last_day_named: '2026-12-29', paper: 'Tuniscope', link: 'https://www.tuniscope.com/1' });
  expect((await read(cut + old, undefined, first.memory)).added).toBe(0);
  expect(JSON.parse(write(first.memory))).toEqual(first.memory);
});

test('a page that changed adds nothing, is reported, and leaves the date of the last good reading', async () => {
  const { memory: next, added, problems } = await read('<html>Nouveau site</html>', '2026-12-30T09:00:00Z');
  expect(added).toBe(0);
  expect(problems).toHaveLength(1);
  expect(problems[0]).toContain('Tuniscope');
  expect(next.papers).toMatchObject({ Tuniscope: { read: '2026-12-28' }, 'La Presse': { read: '2026-12-30', gaps: [] } });
});

test('writes down the days that nobody read', async () => {
  const { memory: next } = await read(old, '2027-01-10T09:00:00Z');
  expect(next.papers.Tuniscope).toEqual({ since: '2026-12-16', read: '2027-01-10', gaps: [{ from: '2026-12-29', to: '2027-01-02' }] });
});

test('leaves a paper that refuses robots alone', async () => {
  const asked: string[] = [];
  const { memory: next, problems } = await remember({ now: () => new Date('2027-01-05T09:00:00Z'), fetch: async (url) => (asked.push(url), new Response(old)) }, memory, ['La Presse']);
  expect(asked.join()).not.toContain('lapresse');
  expect(problems).toEqual([]);
  expect(next.papers['La Presse']!.read).toBe('2026-12-28');
});
