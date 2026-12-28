// Makes src/data/food.json from the monthly price sheets of the wholesale market of Bir El Kassaa,
// which the Observatoire National de l'Agriculture (ONAGRI) puts on its website.
//   npm run data:food
// Run it again when ONAGRI adds a month. It stops when a sheet has a product we have no name for.
import { writeFileSync } from 'node:fs';
import { foodIds, foods, plainLabel, type Food } from '../src/foods.ts';

const page = 'https://www.onagri.nat.tn/Marche-de-gros-bir-el-kasaa/fr/62?limit=100';
const french = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const arabic = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const get = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
};
const entities: Record<string, string> = { nbsp: ' ', amp: '&' };
const plain = (html: string) => plainLabel(html.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10))).replace(/&(\w+);/g, (all, name) => entities[name] ?? all));
const ids = new Map(foodIds.flatMap((id) => ((foods[id] as Food).sheet ?? []).map((label) => [plainLabel(label), id] as const)));

const sheets = [...(await get(page)).matchAll(/href="([^"]+\/uploads\/[^"]+\.html)"[^>]*>([\s\S]*?)<\/a>/g)].flatMap(([, url, label]) => {
  const [, month, year] = plain(label!).match(/^Mercuriale Bir El Kassaa (\S+) (20\d\d)$/) ?? [];
  const index = french.indexOf((month ?? '').toLowerCase().replace('aout', 'août'));
  return index < 0 ? [] : [{ url: url!, year: Number(year), index }];
});
const prices: Record<string, Record<string, number>> = {};
const months: string[] = [];
for (const { url, year, index } of sheets.sort((a, b) => a.year - b.year || a.index - b.index)) {
  const html = await get(url);
  const text = plain(html);
  if (!text.includes(`${year} لشهر ${arabic[index]}`)) throw new Error(`${url} is not the sheet of ${french[index]} ${year}`);
  const month = (of: number) => `${of}-${String(index + 1).padStart(2, '0')}`;
  months.push(month(year));
  // Days seen, change in price, price a year before, price, change in quantity, two quantities, name.
  const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(([, row]) => [...row!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(([, cell]) => plain(cell!)).filter(Boolean)).filter((cells) => cells.length === 8);
  if (rows.length < 20) throw new Error(`${url}: only ${rows.length} products`);
  for (const cells of rows) {
    const id = ids.get(cells[7]!);
    if (!id) throw new Error(`No name for ${cells[7]} in ${url}`);
    const [change, before, now] = [cells[1]!, cells[2]!, cells[3]!].map((cell) => Number(cell.replace(/[\s%]/g, ''))) as [number, number, number];
    if (!(before > 50 && now > 50) || Math.abs((now / before - 1) * 100 - change) > 1.5) throw new Error(`${cells[7]} in ${url}: the prices and the change do not agree`);
    const own = (prices[id] ??= {});
    own[month(year - 1)] ??= before;
    own[month(year)] = now;
  }
}
const sorted = Object.fromEntries(foodIds.filter((id) => prices[id]).map((id) => [id, Object.fromEntries(Object.entries(prices[id]!).sort(([a], [b]) => a.localeCompare(b)))]));
writeFileSync(new URL('../src/data/food.json', import.meta.url), `{\n  "months": ${JSON.stringify(months)},\n  "millimes_per_kg": {\n${Object.entries(sorted).map(([id, own]) => `    "${id}": ${JSON.stringify(own)}`).join(',\n')}\n  }\n}\n`);
console.log(`${months.length} sheets, ${Object.keys(sorted).length} products, up to ${months.at(-1)}`);
