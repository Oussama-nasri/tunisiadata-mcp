// Finds the strikes in the feeds of five newspapers: which sector, which days, and whether they were called off.
import * as z from 'zod';
import { addDays, daysBetween, getText, ToolError, tunisNow, type Deps } from '../core.ts';
import { clean } from '../text.ts';
import { flat, months, placesIn } from './cuts-news.ts';

export const sectors = ['transport', 'fuel', 'health', 'education', 'university', 'banks', 'municipal', 'justice', 'post', 'shops', 'utilities', 'general', 'other'] as const;
export type Sector = (typeof sectors)[number];
export const feeds = [
  { paper: 'Tuniscope', url: 'https://www.tuniscope.com/rss', link: 'https://www.tuniscope.com/' },
  { paper: 'Babnet', url: 'https://www.babnet.net/feed.php', link: 'https://www.babnet.net/' },
  { paper: 'Business News', url: 'https://businessnews.com.tn/tag/greve/feed/', link: 'https://businessnews.com.tn/' },
  { paper: 'Kapitalis', url: 'https://kapitalis.com/tunisie/tag/greve/feed/', link: 'https://kapitalis.com/tunisie/' },
  { paper: 'La Presse', url: 'https://www.lapresse.tn/tag/greve/feed/', link: 'https://www.lapresse.tn/' },
];
/** Strikes are announced weeks ahead, so older articles still count. */
const window = 45;

// ---- Is it about a strike in Tunisia that touches the public?
const strike = /\bgr[èe]ves?\b|d[ée]brayage|[إا]ضراب/i;
const elsewhere = /gr[èe]ve de la faim|[إا]ضراب (?:عن الطعام|جوع|الجوع)|joueurs|entra[îi]nements?|\bCAB\b|\bmatch\b|cabistes|لاعب|pensions|\bFrance\b|fran[çc]ais|Italie|Belgique|Allemagne|Espagne|Portugal|Maroc|Alg[ée]rie|Royaume-Uni|Canada|[ÉE]tats-Unis|فرنسا|إيطاليا|ألمانيا|بلجيكا|إسبانيا|بريطانيا|المغرب|الجزائر/i;
const none = /pas de gr[èe]ve|aucune gr[èe]ve|لا إضراب/i;
const threat = /menace|spectre|pourrai|risque|plane|يهدد|يلوح|قد يدخل/i;
/** The strike itself is off. "Grève : consultations suspendues" says the opposite. */
const off = /(?:gr[èe]ve|mouvement|pr[ée]avis|d[ée]brayage)[^.:;?!]{0,90}?\s(?:annul[ée]e?|suspendue?|report[ée]e?|lev[ée]e?)(?![\p{L}])|(?:annul\p{L}*|suspen\p{L}*|report(?:e|ent|er)?|l[èe]ve(?:nt)?|lev[ée]e|fin)\s(?:de |à |du |des )?(?:la |l[’']|sa |leur |tous ses )?(?:gr[èe]ve|mouvement|d[ée]brayage|pr[ée]avis)|(?:إلغاء|الغاء|تأجيل|تعليق|رفع|ألغت|علقت|أجلت) (?:ال)?(?:[إا]ضراب|تحرك)/iu;
const notOff = /vers l[’']annulation|suspendue? à (?!la suite)|apr[èe]s (?:deux|plusieurs) reports|reprise de la gr[èe]ve|d[ée]samorcer/i;
const on = /maint(?:ien|enue?|iennent)|confirm|aura lieu|تمسك|الإبقاء/i;

const kinds: [Sector, RegExp][] = [
  ['fuel', /carburant|hydrocarbure|p[ée]trol|bouteilles de gaz|المحروقات|قوارير الغاز/i],
  ['health', /m[ée]decin|h[ôo]pita|hospitali|sant[ée] publique|pharmac|infirmi|param[ée]dic|الأطباء|أطباء|للأطباء|الصحة|مستشفى|المستشفيات|سبيطار|الصيادلة|الصيدليات/i],
  ['banks', /banque|bancaire|assurances?\b|البنوك|البنكي|بنوك/i],
  ['municipal', /municipa|البلديين|البلديات|البلدية|أعوان البلد/i],
  ['justice', /avocat|magistrat|palais de justice|huissier|greffier|المحامين|المحامون|القضاة|العدول/i],
  ['university', /universitaire|[ée]tudiant|الجامعيين|الجامعيون|الطلبة|التعليم العالي/i],
  ['education', /enseignement|enseignants?|scolaire|[ée]coles?\b|lyc[ée]e|instituteur|surveillant|التعليم|المدرسين|المدرسون|الأساتذة|المعلمين|المعلمون|المدارس|المعاهد|القيمين/i],
  ['post', /\bposte\b|postiers?|bureaux de poste|البريد/i],
  ['transport', /transport|\btaxis?\b|louages?|m[ée]tro\b|\bbus\b|\btrains?\b|cheminot|sncft|transtu|sntri|\bbacs\b|tunisair|a[ée]rien|a[ée]roport|\bports?\b|النقل|تاكسي|التاكسي|اللواج|لواج|المترو|القطار|الأرتال|الحافلات|المطار|الموانئ/i],
  ['utilities', /\bsteg\b|\bsonede\b|tunisie telecom|الستاغ|الصوناد|اتصالات تونس/i],
  ['shops', /bijou|d[ée]taillants|commer[çc]ants|boulang|marchands|restaurat|المصوغ|التجار|تجار|المخابز|الخبازين|المقاهي/i],
];
function sectorOf(title: string, text: string): Sector {
  for (const part of [title, text]) {
    const hit = kinds.find(([, test]) => test.test(part));
    if (hit) return hit[0];
  }
  return /gr[èe]ve g[ée]n[ée]rale|[إا]ضراب عام/i.test(title) ? 'general' : 'other';
}

// ---- Which days?
const days = ['dimanche|الأحد', 'lundi|الاثنين|الإثنين', 'mardi|الثلاثاء', 'mercredi|الأربعاء', 'jeudi|الخميس', 'vendredi|الجمعة', 'samedi|السبت'];
const link = `(?:\\s|,|-|–|\\bet\\b|\\bau\\b|\\ble\\b|\\bles\\b|demain|${days.map((one) => one.split('|')[0]).join('|')}|إلى|الى|حتى|غدا|يوم|و?(?:ال)?(?:أحد|اثنين|إثنين|ثلاثاء|أربعاء|خميس|جمعة|سبت)|و)`;
const names = months.flat();
/** "les 23, 24 et 25 novembre 2026", "lundi 21 et demain mardi 22 décembre", "من 11 إلى 15 جانفي" */
const run = new RegExp(`(?<!\\d)(\\d{1,2}(?:er)?(?:${link}+\\d{1,2}(?:er)?)*)${link}*\\s(${names.join('|')})(?:\\s(20\\d\\d))?(?![\\p{L}\\d])`, 'giu');
const said = /annonc|publi|d[ée]clar|affirm|indiqu|soulign|interven|invit|r[ée]unie|exprim|expliqu|rappel|tenue?s?\b|أعلن|معلن|صرح|أكد|انتقد|أفاد|كشف|قال|أوضح/i;
export interface Span { first: string; last: string }

export function strikeDays(title: string, summary: string, published: string): Span | null {
  const text = flat(`${title}. ${summary}`).toLowerCase();
  const found = [...text.matchAll(run)].flatMap((hit) => {
    const [, numbers, month, year] = hit;
    const index = months.findIndex((both) => both.some((name) => name === month));
    const all = numbers!.match(/\d{1,2}/g)!.map(Number);
    const near = [-1, 0, 1].map((shift) => Number(published.slice(0, 4)) + shift).filter((y) => !year || y === Number(year)).map((y) => all.map((d) => `${y}-${String(index + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`)).filter((list) => list.every((date) => !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().startsWith(date)));
    const [best] = near.sort((a, b) => Math.abs(daysBetween(published, a[0]!)) - Math.abs(daysBetween(published, b[0]!)));
    if (!best || Math.abs(daysBetween(published, best[0]!)) > 100) return [];
    const sorted = [...best].sort();
    return [{ first: sorted[0]!, last: sorted.at(-1)!, told: said.test(text.slice(Math.max(0, hit.index - 90), hit.index)) }];
  });
  const join = (from: Span) => found.reduce((sum, { first, last }) => (first <= addDays(sum.last, 1) && last >= addDays(sum.first, -1) ? { first: first < sum.first ? first : sum.first, last: last > sum.last ? last : sum.last } : sum), { first: from.first, last: from.last });
  const ahead = found.find(({ last }) => last > published);
  if (ahead) return join(ahead);
  // The day of the article is often only when somebody spoke.
  const today = found.find(({ last, told }) => last === published && !told);
  if (today) return join(today);
  const over = found.find(({ last, told }) => last < published && !told);
  if (over) return join(over);
  // "Strike on Saturday", without a number.
  const head = flat(title).toLowerCase();
  if (/apr[eè]s-demain/.test(head)) return null;
  if (/\bdemain\b|غدا|غدوة/.test(head)) return { first: /aujourd|اليوم/.test(head) ? published : addDays(published, 1), last: addDays(published, 1) };
  if (/aujourd|اليوم/.test(head)) return { first: published, last: published };
  const weekday = days.findIndex((one) => new RegExp(`(?<![\\p{L}])(?:${flat(one)})(?![\\p{L}])(?!\\s\\d)`, 'u').test(head));
  if (weekday < 0) return null;
  const date = addDays(published, (weekday - new Date(published).getUTCDay() + 7) % 7);
  return { first: date, last: date };
}

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const article = z.object({
  sector: z.enum(sectors), title: z.string(), called_off: z.boolean(), days: z.object({ first: day, last: day }).nullable(), places: z.array(z.string()), governorates: z.array(z.string()),
  published: day, paper: z.string(), link: z.string().startsWith('https://'), at: z.number(),
});
export type Article = z.infer<typeof article>;
/** What the program on GitHub has saved: the feeds forget, one of them after a day. */
export const savedShape = z.object({ read: z.record(z.string(), day), articles: z.array(article) });
export type Saved = z.infer<typeof savedShape>;
export const savedAt = 'https://raw.githubusercontent.com/Oussama-nasri/tunisiadata-mcp/memory/strikes.json';

/** The articles about strikes in a paper's feed, since `first`. */
export function strikesIn(xml: string, { paper, link: home }: { paper: string; link: string }, today: string, first = addDays(today, -window)): Article[] {
  const oldest = Date.parse(first);
  const out: Article[] = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    if (!strike.test(item!)) continue; // nearly all of them, before the slower work
    const field = (name: string) => clean(item!.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? '');
    const at = Date.parse(field('pubDate'));
    const [title, url] = [field('title').slice(0, 200), field('link')];
    if (Number.isNaN(at) || at < oldest || !title || !url.startsWith(home)) continue;
    const summary = field('description').replace(/ L[’']article .*$/, '').slice(0, 500);
    if (elsewhere.test(title) || none.test(title) || !strike.test(`${title} ${summary}`)) continue;
    const titled = strike.test(title);
    const calledOff = (off.test(title) && !notOff.test(title)) || (!on.test(title) && !notOff.test(`${title} ${summary}`) && off.test(summary));
    // An article about something else that mentions a strike says little, but it can say that the strike is off.
    if (!titled && !calledOff) continue;
    const published = tunisNow(new Date(at)).date;
    const span = strikeDays(title, summary, published);
    if (!calledOff && (threat.test(title) ? !span || span.last <= published : !span && threat.test(summary))) continue;
    const named = placesIn(title);
    out.push({ sector: sectorOf(title, summary), title, called_off: calledOff, days: span, places: named.map(({ name }) => name), governorates: [...new Set(named.flatMap(({ governorates }) => governorates))], published, paper, link: url, at });
  }
  return out;
}

export interface Strike { sector: Sector; status: 'announced' | 'called_off'; days: Span | null; places: string[]; governorates: string[]; articles: Article[] }
/** Puts the articles about one strike together. The newest one says whether it still holds. */
export function group(articles: Article[]): Strike[] {
  const seen = new Set<string>();
  const all = articles.filter(({ link }) => !seen.has(link) && seen.add(link)).sort((a, b) => b.at - a.at);
  const apart = (a: string[], b: string[]) => a.length > 0 && b.length > 0 && !a.some((name) => b.includes(name));
  // A national strike and one in a single town are not the same.
  const local = (list: Article[]) => list.some(({ governorates }) => governorates.length > 0);
  const groups: Article[][] = [];
  for (const one of all.filter((item) => item.days)) {
    const same = groups.find((list) => list[0]!.sector === one.sector && list.some((other) => !apart(other.governorates, one.governorates) && other.days!.first <= one.days!.last && one.days!.first <= other.days!.last));
    if (same) same.push(one);
    else groups.push([one]);
  }
  for (const one of all.filter((item) => !item.days)) {
    // It belongs to the strike of that sector that was next, or just over, when it was written.
    const near = groups
      .filter((list) => list[0]!.sector === one.sector && local(list) === one.governorates.length > 0 && !list.every((other) => apart(other.governorates, one.governorates)) && list.some((other) => !other.days || (other.days.last >= addDays(one.published, -2) && Math.abs(daysBetween(other.published, one.published)) <= 30)))
      .sort((a, b) => (a[0]!.days?.first ?? '9').localeCompare(b[0]!.days?.first ?? '9'))[0];
    if (near) near.push(one);
    else groups.push([one]);
  }
  return groups.map((list) => {
    const articles = list.sort((a, b) => b.at - a.at);
    const dated = articles.find((one) => one.days);
    return { sector: articles[0]!.sector, status: articles[0]!.called_off ? 'called_off' as const : 'announced' as const, days: dated?.days ?? null, places: [...new Set(articles.flatMap(({ places }) => places))], governorates: [...new Set(articles.flatMap(({ governorates }) => governorates))], articles };
  });
}

/** Every strike of the last weeks, over or not, and the papers that did not answer. */
export async function readStrikes(deps: Deps): Promise<{ strikes: Strike[]; not_read: string[] }> {
  const today = tunisNow(deps.now()).date;
  const [answers, saved] = await Promise.all([
    Promise.allSettled(feeds.map((one) => getText(deps, one.paper, new URL(one.url), 900, ''))),
    getText(deps, 'The saved list of strikes', new URL(savedAt), 900, '').then((text) => savedShape.parse(JSON.parse(text)).articles, () => []).catch((error: unknown) => {
      console.error('Saved strikes:', error);
      return [];
    }),
  ]);
  if (answers.every(({ status }) => status === 'rejected')) throw new ToolError('None of the newspapers answered, so nothing is known about strikes. Say so; never say that there is no strike.');
  return {
    strikes: group([...answers.flatMap((answer, i) => (answer.status === 'fulfilled' ? strikesIn(answer.value, feeds[i]!, today) : [])), ...saved.filter(({ published }) => published >= addDays(today, -window))]),
    not_read: feeds.filter((_, i) => answers[i]!.status === 'rejected').map(({ paper }) => paper),
  };
}

/** The strikes that can still matter from `from` on: dated ones not over, and recent ones without a day. */
export const current = ({ strikes }: { strikes: Strike[] }, from: string, today: string) =>
  strikes
    .filter(({ days: span, articles }) => (span ? span.last >= from : articles[0]!.published >= addDays(today, -10)))
    .sort((a, b) => (a.days?.first ?? '9').localeCompare(b.days?.first ?? '9'));
