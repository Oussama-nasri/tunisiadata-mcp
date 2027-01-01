import * as z from 'zod';
import { addDays, daysBetween, getText, ToolError, tunisNow, type Deps } from './core.ts';
import { feeds, strikesIn, type Article, type Saved } from './tools/strike-news.ts';
import { daily, links, type DaySheet, type Rain } from './rain.ts';
import { kinds, noticesIn, papers, window, type Notice } from './tools/cuts-news.ts';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** One announcement as it is kept: facts, the title and the link, not the text of the article. */
export const kept = z.object({
  kind: z.enum(kinds), title: z.string(), places: z.array(z.string()), governorates: z.array(z.string()),
  published: day, last_day_named: day.nullable(), paper: z.string(), link: z.string().startsWith('https://'),
});
/** The papers' state: read since when, last read when, and the days that nobody read. */
export const memoryShape = z.object({
  papers: z.record(z.string(), z.object({ since: day, read: day, gaps: z.array(z.object({ from: day, to: day })) })),
  notices: z.array(kept),
});
export type Memory = z.infer<typeof memoryShape>;
export type Kept = z.infer<typeof kept>;

export const keep = ({ kind, title, places, named, published, last_day_named, paper, link }: Notice): Kept =>
  ({ kind, title, places, governorates: [...new Set(named.flatMap(({ governorates }) => governorates))], published, last_day_named, paper, link });

/** Newest first. The same article is kept once, as it was first saved. */
export function merge(old: Kept[], fresh: Kept[]): Kept[] {
  const seen = new Set<string>();
  return [...old, ...fresh].filter(({ link }) => !seen.has(link) && seen.add(link)).sort((a, b) => b.published.localeCompare(a.published) || a.link.localeCompare(b.link));
}

/** One announcement on each line, so that a day's change is easy to read on GitHub. */
export const write = ({ papers: read, notices }: Memory) => `{\n"papers": ${JSON.stringify(read)},\n"notices": [\n${notices.map((one) => JSON.stringify(one)).join(',\n')}\n]\n}\n`;

/** One paper's feed. A paper always has articles: none means that its page has changed, not that nothing happened. */
async function feed(deps: Deps, paper: string, url: string): Promise<string> {
  const xml = await getText(deps, paper, new URL(url), 0, '');
  const dates = [...xml.matchAll(/<(?:pubDate|news:publication_date)>([^<]+)</g)].filter(([, date]) => !Number.isNaN(Date.parse(date!)));
  if (dates.length < 5) throw new ToolError('its page has changed, or is empty');
  return xml;
}

/** The same for strikes. */
export async function rememberStrikes(deps: Deps, saved: Saved, without: string[] = []): Promise<{ saved: Saved; added: number; problems: string[] }> {
  const today = tunisNow(deps.now()).date;
  const problems: string[] = [];
  const read = { ...saved.read };
  const found: Article[] = [];
  await Promise.all(feeds.filter(({ paper }) => !without.includes(paper)).map(async (one) => {
    try {
      found.push(...strikesIn(await feed(deps, one.paper, one.url), one, today));
      read[one.paper] = today;
    } catch (error) {
      if (!(error instanceof ToolError)) throw error;
      problems.push(`${one.paper} (${one.url}): ${error.message}`);
    }
  }));
  const seen = new Set<string>();
  const articles = [...saved.articles, ...found].filter(({ link }) => !seen.has(link) && seen.add(link)).sort((a, b) => b.at - a.at || a.link.localeCompare(b.link));
  return { saved: { read: Object.fromEntries(Object.entries(read).sort()), articles }, added: articles.length - saved.articles.length, problems };
}
export const writeStrikes = ({ read, articles }: Saved) => `{\n"read": ${JSON.stringify(read)},\n"articles": [\n${articles.map((one) => JSON.stringify(one)).join(',\n')}\n]\n}\n`;

/** Reads the papers, except those in `without`, and adds what is new. A feed that looks wrong adds nothing, and is reported. */
export async function remember(deps: Deps, memory: Memory, without: string[] = []): Promise<{ memory: Memory; added: number; problems: string[] }> {
  const today = tunisNow(deps.now()).date;
  const problems: string[] = [];
  const found: Kept[] = [];
  const failed = new Set(without);
  await Promise.all(papers.filter(({ paper }) => !without.includes(paper)).map(async (one) => {
    try {
      const xml = await feed(deps, one.paper, one.url);
      found.push(...noticesIn(xml, one, today).map(keep));
    } catch (error) {
      if (!(error instanceof ToolError)) throw error;
      failed.add(one.paper);
      problems.push(`${one.paper} (${one.url}): ${error.message}`);
    }
  }));
  const read = Object.fromEntries(Object.entries(memory.papers).map(([paper, state]) => {
    if (failed.has(paper)) return [paper, state];
    // Each reading looks back over some days. Only a longer silence leaves a hole.
    const hole = daysBetween(state.read, today) > window;
    return [paper, { ...state, read: today, gaps: hole ? [...state.gaps, { from: addDays(state.read, 1), to: addDays(today, -window - 1) }] : state.gaps }];
  }));
  const notices = merge(memory.notices, found);
  return { memory: { papers: read, notices }, added: notices.length - memory.notices.length, problems };
}

function sameCut(a: Kept, b: Kept): boolean {
  if (a.kind !== b.kind) return false;
  const day = !!a.last_day_named && a.last_day_named === b.last_day_named;
  // A notice that names no place ("the zones concerned") can only be told by its day.
  if (!a.places.length || !b.places.length) return day;
  return a.places.some((name) => b.places.includes(name)) && (day || (!(a.last_day_named && b.last_day_named) && Math.abs(daysBetween(a.published, b.published)) <= 1));
}

/** Two papers often announce the same cut. This counts it once, and keeps the first notice of each. */
export function cutsIn(notices: Kept[]): Kept[] {
  const cuts: Kept[][] = [];
  for (const one of notices.toReversed()) {
    const known = cuts.find((group) => group.some((other) => sameCut(one, other)));
    if (known) known.push(one);
    else cuts.push([one]);
  }
  return cuts
    .map((group) => ({
      ...group[0]!,
      places: [...new Set(group.flatMap(({ places }) => places))],
      governorates: [...new Set(group.flatMap(({ governorates }) => governorates))],
      last_day_named: group.map(({ last_day_named }) => last_day_named).find(Boolean) ?? null,
    }))
    .toReversed();
}

export const rainPage = 'https://www.onagri.nat.tn/Pluviometrie-journaliere/fr/181?limit=25';
/** The small file the tool reads holds this many days. The archive holds them all. */
const rainDays = 45;
/** The ministry's rain sheets that are not saved yet. `textOf` gives the two texts of a PDF. */
export async function rememberRain(deps: Deps, saved: Rain, archive: DaySheet[], textOf: (pdf: Uint8Array) => { layout: string; boxes: () => string }): Promise<{ saved: Rain; archive: DaySheet[]; added: number; problems: string[] }> {
  const today = tunisNow(deps.now()).date;
  const problems: string[] = [];
  let found: { date: string; link: string }[];
  try {
    found = links(await getText(deps, 'ONAGRI', new URL(rainPage), 0, ''));
    if (found.length < 3) throw new ToolError('its page has changed, or is empty');
  } catch (error) {
    if (!(error instanceof ToolError)) throw error;
    return { saved, archive, added: 0, problems: [`ONAGRI (${rainPage}): ${error.message}`] };
  }
  const sheets = new Map(archive.map((one) => [one.date, one]));
  const unread = new Map(saved.unread.map((one) => [one.date, one]));
  let full = saved.bulletin;
  let added = 0;
  for (const { date, link } of found.filter((one) => !sheets.has(one.date) && one.date <= addDays(today, 1))) {
    try {
      const response = await deps.fetch(link, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { layout, boxes } = textOf(new Uint8Array(await response.arrayBuffer()));
      const { sheet, season } = daily(date, link, layout, boxes);
      sheets.set(date, sheet);
      unread.delete(date);
      added++;
      if (sheet.other) problems.push(`rain sheet of ${date}: ${sheet.other} rows with a station that we don't know (${link})`);
      if (season && date > full.date) full = { date, link, season };
    } catch (error) {
      unread.set(date, { date, link });
      problems.push(`rain sheet of ${date} (${link}): ${(error as Error).message}`);
    }
  }
  const all = [...sheets.values()].sort((a, b) => a.date.localeCompare(b.date));
  const recent = <T extends { date: string }>(list: T[]) => list.filter(({ date }) => date > addDays(today, -rainDays) || date >= full.date);
  return { saved: { read: today, bulletin: full, sheets: recent(all), unread: recent([...unread.values()]) }, archive: all, added, problems };
}
export const writeArchive = (sheets: DaySheet[]) => `[\n${sheets.map((one) => JSON.stringify(one)).join(',\n')}\n]\n`;
