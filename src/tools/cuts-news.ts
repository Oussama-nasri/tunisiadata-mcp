// Finds the notices of water and power cuts in the feeds of four newspapers.
import { addDays, daysBetween, tunisNow } from '../core.ts';
import { clean } from '../text.ts';
import { governorates } from './places.ts';

export const kinds = ['water', 'power', 'both'] as const;
/** How many days back a reading looks. */
export const window = 7;
export const papers = [
  { paper: 'Tuniscope', url: 'https://www.tuniscope.com/rss', link: 'https://www.tuniscope.com/' },
  { paper: 'La Presse', url: 'https://www.lapresse.tn/tag/sonede/feed/', link: 'https://www.lapresse.tn/' },
  { paper: 'La Presse', url: 'https://www.lapresse.tn/tag/steg/feed/', link: 'https://www.lapresse.tn/' },
  // Titles only, of the last two days. It has the notices that the paper forgot to tag.
  { paper: 'La Presse', url: 'https://www.lapresse.tn/news-sitemap.xml', link: 'https://www.lapresse.tn/' },
  { paper: 'Kapitalis', url: 'https://kapitalis.com/tunisie/tag/sonede/feed/', link: 'https://kapitalis.com/tunisie/' },
  { paper: 'Business News', url: 'https://businessnews.com.tn/tag/sonede/feed/', link: 'https://businessnews.com.tn/' },
];

// ---- Is it about a cut? The paper also writes about budgets, bills and next summer.
const cut = /coupures?|sans (?:eau|courant|[ée]lectricit[ée])|interruptions?|perturbations?|suspension|انقطاع|اضطراب|قطع|يقص|تقطع/i;
const water = /\beau\b|sonede|الماء|المياه|بالماء|الصوناد/i;
const power = /[ée]lectri|\bcourant\b|\bsteg\b|الكهرباء|الكهربائي|الضو|الستاغ/i;
const supplier = /sonede|exploitation et de distribution des eaux|\bsteg\b|soci[ée]t[ée] tunisienne de l['’][ée]lectricit[ée]|الصوناد|استغلال وتوزيع المياه|الستاغ|الشركة التونسية للكهرباء/i;
const planned = /annonc|pr[ée]vu|programm|attendue|jusqu|alerte|avis|touch[ée]|concern[ée]|أعلن|برمج|مبرمج|سيتم|ستشمل|سيترتب|المعنية|بلاغ|غدوة|إلى غاية/i;
function kindOf(title: string, text: string): (typeof kinds)[number] | undefined {
  if (!cut.test(text) || !supplier.test(text) || !planned.test(text) || /retour à la normale|site web|relativis|craintes|عودة (?:الماء|المياه|الكهرباء|التزويد)|facture|paiement|فاتورة|فواتير|crédit|قرض/i.test(title)) return;
  // The title says which one. A water cut can be caused by work on the power lines.
  for (const part of [title, text]) {
    if (/sans eau/i.test(part)) return 'water';
    if (/sans (?:courant|[ée]lectricit[ée])/i.test(part)) return 'power';
    const [w, p] = [water.test(part), power.test(part)];
    if (w !== p) return w ? 'water' : 'power';
    if (w) return 'both';
  }
  return;
}

// ---- Which places does it name?
export interface Named { name: string; governorates: string[]; test: (text: string) => boolean; without: (text: string) => string }
export const flat = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f\u064B-\u0652ـ]/g, '').replace(/\b([A-Z])['’](?=[a-z])/g, '$1').replace(/[-‐–]/g, ' ').normalize('NFC');
/** Town names that are also ordinary Arabic words: homes, the train, new. They count only after "district", "town" or the like. */
const words = new Set(['تونس', 'المدينة', 'الجديدة', 'المدينة الجديدة', 'مساكن', 'الزهور', 'الزهراء', 'القصر', 'القصور', 'السند', 'العلاء', 'العالية', 'العروسة', 'التحرير', 'العيون', 'السعيدة', 'الغريبة', 'سليمان', 'القطار', 'العمران', 'العمران الأعلى', 'العامرة', 'الميدة', 'غزالة', 'طينة', 'رواد', 'الوردية', 'قبلي', 'الناظور', 'صواف', 'عقارب', 'المحمدية']);
const side = / (?:Nord|Sud|Est|Ouest|Ville|Medina|Erriadh|Jaouhara)$| (?:الشمالية|الجنوبية|الشرقية|الغربية|المدينة|الرياض|جوهرة)$/;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const end = '(?![\\p{L}\\p{N}])';
function tester(fr: string, ar: string): Pick<Named, 'test' | 'without'> {
  const latin = flat(fr);
  const short = latin.replace(/^(?:El|Le|La|Es|Ez|Et) /, '');
  // A capital letter tells the town of Médina from "la médina".
  const french = fr === 'Médina' ? 'Medina de Tunis' : short === latin || short.length < 4 ? escape(latin) : `(?:(?:El|Le|La|Es|Ez|Et|el|le|la|du|au) )?${escape(short)}`;
  const arabic = flat(ar);
  const stem = arabic.replace(/^ال/, '');
  const open = stem === arabic ? '[وبل]?' : '(?:[وب]?ال|و?لل)';
  const before = words.has(ar) ? '(?:إقليم|مدينة|معتمدية|معتمديات|بلدية|ولاية|جهة|منطقة)\\s+' : '';
  // Almost no notice names a given town, so the pattern is made only when its letters are there.
  let made: RegExp | undefined;
  const pattern = () => (made ??= new RegExp(`(?<![\\p{L}\\p{N}])(?:${french}|${before}${open}${escape(stem)})${end}`, 'gu'));
  const inside = (text: string) => text.includes(short) || text.includes(stem);
  return { test: (text) => inside(text) && text.search(pattern()) >= 0, without: (text) => text.replace(pattern(), ' ') };
}
export const capital = ['Tunis', 'Ariana', 'Ben Arous', 'Manouba'];
const named: Named[] = governorates.flatMap((governorate) => [
  { name: governorate.fr, governorates: [governorate.fr], ...tester(governorate.fr, governorate.ar) },
  ...governorate.cities.filter(({ fr }) => !side.test(flat(fr)) && fr !== governorate.fr).map(({ fr, ar }) => ({ name: fr, governorates: [governorate.fr], ...tester(fr, ar) })),
]);
named.push({ name: 'Djerba', governorates: ['Médenine'], ...tester('Djerba', 'جربة') }, { name: 'Grand Tunis', governorates: capital, ...tester('Grand Tunis', 'تونس الكبرى') });

export const placesIn = (text: string) => {
  const plain = flat(text);
  const hits = named.filter(({ test }) => test(plain));
  // "Hammam Sousse" alone does not name Sousse.
  return hits.filter((one) => !hits.some((other) => other !== one && flat(other.name).includes(flat(one.name)) && other.name.length > one.name.length && !one.test(other.without(plain))));
};

// ---- Dates in the text
export const months = [['janvier', 'جانفي'], ['fevrier', 'فيفري'], ['mars', 'مارس'], ['avril', 'أفريل'], ['mai', 'ماي'], ['juin', 'جوان'], ['juillet', 'جويلية'], ['aout', 'أوت'], ['septembre', 'سبتمبر'], ['octobre', 'أكتوبر'], ['novembre', 'نوفمبر'], ['decembre', 'ديسمبر']];
const dated = new RegExp(`(?<!\\d)(\\d{1,2})(?:er)? (${months.flat().join('|')})(?: (20\\d\\d))?${end}`, 'gu');
/** The latest day named. Without a year, it is the one nearest to the day of publication. */
export function lastDay(text: string, published: string): string | null {
  const found = [...flat(text).normalize('NFC').toLowerCase().matchAll(dated)].flatMap(([, day, month, year]) => {
    const index = months.findIndex((names) => names.includes(month!));
    const near = [-1, 0, 1].map((shift) => Number(published.slice(0, 4)) + shift).map((y) => `${year ?? y}-${String(index + 1).padStart(2, '0')}-${day!.padStart(2, '0')}`).filter((date) => !Number.isNaN(Date.parse(date)));
    return near.sort((a, b) => Math.abs(daysBetween(published, a)) - Math.abs(daysBetween(published, b))).slice(0, 1);
  });
  // A date months away is about something else.
  return found.filter((date) => Math.abs(daysBetween(published, date)) <= 31).sort().at(-1) ?? null;
}

type Kind = (typeof kinds)[number];
export interface Notice {
  kind: Kind; title: string; summary: string | null; places: string[]; published: string; last_day_named: string | null; day_passed: boolean | null;
  paper: string; link: string; at: number; named: Named[]; text: string;
}
/** The notices of cuts in a paper's feed, since `first`. */
export function noticesIn(xml: string, { paper, link: home }: (typeof papers)[number], today: string, first = addDays(today, -window)): Notice[] {
  const oldest = Date.parse(first);
  const out: Notice[] = [];
  for (const [, item] of xml.matchAll(/<(?:item|url)>([\s\S]*?)<\/(?:item|url)>/g)) {
    const field = (name: string) => clean(item!.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? '');
    const at = Date.parse(field('pubDate') || field('news:publication_date'));
    if (Number.isNaN(at)) continue;
    if (at < oldest) {
      if (paper === 'Tuniscope') break; // Newest first, and it goes back years.
      continue;
    }
    // Nearly every article is about something else: drop those before the slower work.
    if (!cut.test(item!)) continue;
    const title = (field('title') || field('news:title')).slice(0, 200);
    const link = field('link') || field('loc');
    const summary = field('description').replace(/ L[’']article .*$/, '').slice(0, 500);
    const text = `${title}. ${summary}`;
    const kind = kindOf(title, text);
    if (!title || !kind || !link.startsWith(home)) continue;
    const published = tunisNow(new Date(at)).date;
    const places = placesIn(text);
    const last = lastDay(text, published);
    out.push({ kind, title, summary: summary || null, places: places.map(({ name }) => name), published, last_day_named: last, day_passed: last ? last < today : null, paper, link, at, named: places, text });
  }
  return out;
}
