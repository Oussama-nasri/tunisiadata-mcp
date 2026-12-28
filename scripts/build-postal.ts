// Turns the TuniPost list of postal codes into the one JSON file the server reads:
// governorate, then city (délégation), then code, then the neighbourhoods and villages it serves.
//   git clone --depth 1 https://github.com/walidsa3d/tunipost
//   npm pack map-tunisia@1.4.0, then unpack it
//   npm run data:postal -- ./tunipost ./package
// TuniPost (MIT) gives the codes. map-tunisia (ODbL) gives the official French and Arabic names of the cities.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Governorate } from '../src/data/types.ts';
import { key } from '../src/text.ts';

const [codes, map] = process.argv.slice(2);
if (!codes || !map) throw new Error('Usage: npm run data:postal -- <tunipost clone> <unpacked map-tunisia package>');
interface Named { id: string; name_fr: string; name_fr_ins?: string; name_translit?: string; name_ar: string; governorate: string }
const names = (file: string): Named[] => JSON.parse(readFileSync(join(map, 'dist/data', file), 'utf8'));

/** Cities whose spelling in TuniPost is too far from the official one to be matched by itself. */
const official: Record<string, string> = {
  'KALAAT LANDLOUS': 'Kalaat El Andalous', ETTADHAMEN: 'Cité Ettadhamen', 'MEJEZ EL BAB': 'Medjez El Bab', MOHAMADIA: 'Mohamedia',
  'HAMMAM CHATT': 'Hammam Chott', GHANNOUCHE: 'Ghanouch', 'MENZEL HABIB': 'Menzel El Habib', SNED: 'Sened', 'OUED MLIZ': 'Oued Meliz',
  'BALTA BOU AOUENE': 'Balta Bouawene', CHERARDA: 'Echrarda', 'MEJEL BEL ABBES': 'Majel Bel Abbès', 'HASSI EL FRID': 'Hassi Ferid',
  JEDILIANE: 'Djedeliane', 'KALAAT SINANE': 'Kalaat Senan', 'KALAA EL KHASBA': 'Kalaat Khasba', 'SIDI ALOUENE': 'Sidi Alouane',
  SOUASSI: 'Essouassi', 'OULED CHAMAKH': 'Ouled Chamekh', 'KSOUR ESSAF': 'Ksour Essef', HBIRA: 'Hebira', JEDAIDA: 'Djedaïda',
  'HOUMET ESSOUK': 'Djerba Houmet Souk', MIDOUN: 'Djerba Midoun', AJIM: 'Djerba Ajim', 'BEN GUERDANE': 'Ben Gardane',
  'SAYADA LAMTA BOU HAJAR': 'Sayada-Lamta-Bou Hjar', ESSKHIRA: 'Skhira', 'BIR ALI BEN KHELIFA': 'Bir Ali Ben Khalifa', MAHRAS: 'El Mahrès',
  'BEN OUN': 'Sidi Ali Ben Aoûn', CEBBALA: 'Cebalet Ouled Asker', MAKNASSY: 'Meknassy', 'MENZEL BOUZAIENE': 'Menzel Bouzaïane',
  ROHIA: 'Errouhia', 'SOUSSE VILLE': 'Sousse Medina', SOUSSE: 'Sousse Medina', 'KALAA ESSGHIRA': 'Kalaa Sghira', 'KALAA EL KEBIRA': 'Kalaa Kebira',
  DEGUECHE: 'Degache', HEZOUA: 'Hazoua', 'JEBEL JELLOUD': 'Djebel Jelloud', 'EL OUERDIA': 'El Ouardia', 'HAMMAM ZRIBA': 'Zriba', SAOUEF: 'Saouaf',
};
/** Cities that have been split or renamed since the list was made, so today's names do not fit them. */
const older: Record<string, [fr: string, ar: string]> = { DOUZ: ['Douz', 'دوز'], 'SFAX EST': ['Sfax Est', 'صفاقس الشرقية'] };

/** Chief towns where the list has no place, or two, with the governorate's own name. */
const chief: Record<string, string> = { Tunis: '1000', Sousse: '4000' };

/** Well-known places that TuniPost misses, in its own format. Both come from public directories, not from the Post:
 * 2070 is on the Marsa Safsaf post office in OpenStreetMap and on La Marsa in Wikidata; 2045 is L'Aouina's in business listings. */
const added = ['TUNIS,LA MARSA,LA MARSA CENTRE,2070', 'TUNIS,LA MARSA,EL AOUINA,2045', 'TUNIS,LA MARSA,LAOUINA,2045'];
/** The Post's Rapid-Poste agency in Houmt Souk writes 4180. The list calls that place "Jerba". */
const centres: Record<string, string> = { 'Djerba Houmet Souk': '4180' };

const small = new Set(['de', 'des', 'du', 'et']);
const spelled: Record<string, string> = { cite: 'Cité', residence: 'Résidence', berge: 'Berges', nlle: 'Nouvelle', sup: 'Supérieur', 'sup.': 'Supérieur' };
const initials = new Set(['afh', 'snit', 'cnrps', 'rtt', 'sncft', 'cpg', 'stir', 'steg', 'cnss']);
const tidy = (name: string) => name.toLowerCase().split(/\s+/).map((word, i) => spelled[word] ?? (initials.has(word) ? word.toUpperCase() : i && small.has(word) ? word : word.replace(/(^|[-'(.])\p{L}/gu, (start) => start.toUpperCase()))).join(' ');

const governorates = names('governorates.json');
const cities = names('delegations.json');
const loose = (name: string) => key(name).replace(/ou/g, 'u').replaceAll(' ', '');
const result: Governorate[] = governorates.map(({ id, name_fr, name_ar }) => ({ id, fr: name_fr === 'La Manouba' ? 'Manouba' : name_fr, ar: name_ar, main: '', cities: [] }));

for (const line of readFileSync(join(codes, 'tunipost/codes.csv'), 'utf8').trim().split('\n').concat(added)) {
  const [gov, town, place, code, ...rest] = line.split(',').map((cell) => cell.trim()) as [string, string, string, string];
  if (rest.length || !/^\d{4}$/.test(code)) throw new Error(`Bad row: ${line}`);
  const governorate = result.find((item) => loose(item.fr) === loose(gov));
  if (!governorate) throw new Error(`Unknown governorate: ${gov}`);
  let name = older[town];
  if (!name) {
    const found = cities.filter((city) => city.governorate === governorate.id && [city.name_fr, city.name_fr_ins, city.name_translit].some((other) => other && loose(other) === loose(official[town] ?? town)));
    if (found.length !== 1) throw new Error(`${found.length} cities match ${gov}, ${town}`);
    name = [found[0]!.name_fr, found[0]!.name_ar.replace(/اا/g, 'ا')];
  }
  let city = governorate.cities.find((item) => item.fr === name[0]);
  if (!city) governorate.cities.push((city = { fr: name[0], ar: name[1], main: null, codes: {} }));
  const places = (city.codes[code] ??= []);
  if (loose(place) === loose(town)) city.main ??= code;
  if (!places.includes(tidy(place))) places.push(tidy(place));
}

for (const governorate of result) {
  governorate.cities.sort((a, b) => a.fr.localeCompare(b.fr, 'fr'));
  for (const city of governorate.cities) for (const places of Object.values(city.codes)) places.sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
  // The centre of the chief town: the code of the place that carries the governorate's own name.
  const centre = governorate.cities.flatMap((city) => Object.entries(city.codes)).filter(([, places]) => places.some((place) => loose(place) === loose(governorate.fr)));
  if (chief[governorate.fr]) governorate.main = chief[governorate.fr]!;
  else if (centre.length === 1) governorate.main = centre[0]![0];
  else throw new Error(`${centre.length} centres for ${governorate.fr}: ${centre.map(([code]) => code)}`);
  for (const city of governorate.cities) {
    const own = Object.keys(city.codes);
    if (centres[city.fr]) city.main = centres[city.fr]!;
    else if (own.length === 1) city.main = own[0]!;
    else if (centre.some(([code, places]) => code === governorate.main && city.codes[code] === places)) city.main = governorate.main;
  }
}

writeFileSync(join(import.meta.dirname, '../src/data/postal-codes.json'), `${JSON.stringify(result).replaceAll('{"fr"', '\n{"fr"').replaceAll('{"id"', '\n\n{"id"')}\n`);
const all = result.flatMap((item) => item.cities);
console.log(`${result.length} governorates, ${all.length} cities, ${new Set(all.flatMap((city) => Object.keys(city.codes))).size} codes, ${all.flatMap((city) => Object.values(city.codes).flat()).length} places`);
console.log(result.map((item) => `${item.fr} ${item.main}`).join(', '));
