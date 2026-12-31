// Reads what three Tunisian fact-checkers have already checked: the title, their verdict, the day and the link.
import * as z from 'zod';
import { getText, ToolError, tunisNow, type Deps } from '../core.ts';
import { clean } from '../text.ts';

export const verdicts = ['false', 'misleading', 'inaccurate', 'true', 'rumour', 'explained'] as const;
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const check = z.object({ title: z.string(), verdict: z.enum(verdicts).nullable(), date: day, by: z.string(), link: z.string().startsWith('https://') });
export type Check = z.infer<typeof check>;
export const checksShape = z.object({ read: z.record(z.string(), day), checks: z.array(check) });
export type Checks = z.infer<typeof checksShape>;
/** What the program on GitHub has saved: every check since 2020, 2021 and 2025. */
export const checksAt = 'https://raw.githubusercontent.com/Oussama-nasri/tunisiadata-mcp/memory/checks.json';

/** Business News gives its verdict in the title. */
export const bnCheck = (xml: string): Check[] =>
  [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item]) => {
    const field = (name: string) => clean(item!.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? '');
    const [title, link, at] = [field('title'), field('link'), Date.parse(field('pubDate'))];
    if (!title || !link.startsWith('https://businessnews.com.tn/') || Number.isNaN(at)) return [];
    return [{ title: title.slice(0, 250), verdict: null, date: tunisNow(new Date(at)).date, by: 'BN Check', link }];
  });

type Verdict = (typeof verdicts)[number];
const said: Record<string, Verdict> = { زائف: 'false', 'زائف/كاذب': 'false', مضلل: 'misleading', 'غير دقيق': 'inaccurate', صحيح: 'true', إشاعة: 'rumour', تفسيري: 'explained' };
const row = (by: string, link: string, title: string | undefined, verdict: string | undefined, date: string | undefined): Check[] => {
  const words = clean(title ?? '').slice(0, 250);
  return words && date ? [{ title: words, verdict: said[clean(verdict ?? '')] ?? null, date, by, link }] : [];
};
export const tuniFact = (html: string): Check[] =>
  html.split('<article ').slice(1).flatMap((card) => {
    const found = card.match(/<h3 class="post-title[^>]*>\s*<a href="https:\/\/tunifact\.org\/articles\/(\d+)\/[^>]*>([\s\S]*?)<\/a>/);
    return found ? row('TuniFact', `https://tunifact.org/articles/${found[1]}/`, found[2], card.match(/<span type="button"[^>]*>([\s\S]*?)<\/span>/)?.[1], card.match(/fa-calendar-alt"><\/i>\s*(\d{4}-\d\d-\d\d)/)?.[1]) : [];
  });
export const iCheck = (html: string): Check[] =>
  html.split('<a href="https://www.icheck.tn/post/').slice(1).flatMap((card) => {
    const id = card.match(/^\d+/)?.[0];
    const verdict = card.match(/<span class="btn btn-block[^>]*>([\s\S]*?)<\/span>/)?.[1];
    // Its monthly reports are not checks, and "hate speech" is a judgement on a post, not on a fact.
    if (!id || !said[clean(verdict ?? '')]) return [];
    return row('iCheck', `https://www.icheck.tn/post/${id}`, card.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1], verdict, card.match(/title="\s*(\d{4}-\d\d-\d\d)/)?.[1]);
  });

export const newest = { by: 'BN Check', url: 'https://businessnews.com.tn/category/bn-check/feed/', read: bnCheck };
export const checkers = [
  newest,
  // Statements, news, pictures and videos.
  ...[1, 2, 3, 4].map((section) => ({ by: 'TuniFact', url: `https://tunifact.org/cat/${section}/x/`, read: tuniFact })),
  { by: 'iCheck', url: 'https://www.icheck.tn/search', read: iCheck },
];
/** It has checked nothing since October 2024. It is still read, in case it starts again. */
export const asleep = ['iCheck'];

export function mergeChecks(old: Check[], fresh: Check[]): Check[] {
  // A verdict or a title can be corrected later: the newest reading of a page wins.
  const all = new Map([...old, ...fresh].map((one) => [one.link, one]));
  return [...all.values()].sort((a, b) => b.date.localeCompare(a.date) || a.link.localeCompare(b.link));
}

/** Adds what is new. A page that shows no check has changed: it adds nothing, and is reported. */
export async function rememberChecks(deps: Deps, saved: Checks, without: string[] = []): Promise<{ saved: Checks; added: number; problems: string[] }> {
  const today = tunisNow(deps.now()).date;
  const problems: string[] = [];
  const failed = new Set<string>();
  const found: Check[] = [];
  await Promise.all(checkers.filter(({ by }) => !without.includes(by)).map(async ({ by, url, read }) => {
    try {
      const fresh = read(await getText(deps, by, new URL(url), 0, ''));
      if (fresh.length < 3) throw new ToolError('its page has changed, or is empty');
      found.push(...fresh);
    } catch (error) {
      if (!(error instanceof ToolError)) throw error;
      failed.add(by);
      problems.push(`${by} (${url}): ${error.message}`);
    }
  }));
  const good = checkers.map(({ by }) => by).filter((by) => !failed.has(by) && !without.includes(by));
  const checks = mergeChecks(saved.checks, found);
  return { saved: { read: { ...saved.read, ...Object.fromEntries(good.map((by) => [by, today])) }, checks }, added: checks.length - saved.checks.length, problems };
}
export const writeChecks = ({ read, checks }: Checks) => `{\n"read": ${JSON.stringify(read)},\n"checks": [\n${checks.map((one) => JSON.stringify(one)).join(',\n')}\n]\n}\n`;
