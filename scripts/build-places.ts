// Makes the one JSON file about places that the server reads: governorate, then city (délégation),
// with census, area and position, then postal code, then the neighbourhoods and villages it serves.
//   git clone --depth 1 https://github.com/walidsa3d/tunipost
//   npm pack map-tunisia@1.4.0, then unpack it
//   npm run data:places -- ./tunipost ./package
// TuniPost (MIT) gives the codes. map-tunisia (ODbL) gives the official names, the census figures of the
// Institut National de la Statistique, the areas, the positions and the borders.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { City, Facts, Governorate } from '../src/data/types.ts';
import { key } from '../src/text.ts';

const [codes, map] = process.argv.slice(2);
if (!codes || !map) throw new Error('Usage: npm run data:places -- <tunipost clone> <unpacked map-tunisia package>');
interface Named { id: string; name_fr: string; name_fr_ins?: string; name_translit?: string; name_ar: string; governorate: string; delegation: string; capital_of: string; region: string; population_2014: string; population_2024: string; area_km2: string; label_lat: string; label_lon: string; lat: string; lon: string }
const load = (file: string) => JSON.parse(readFileSync(join(map, 'dist', file), 'utf8'));
const names = (file: string): Named[] => load(`data/${file}`);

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
  'SFAX EST': 'Sfax Ouest', DEGUECHE: 'Degache', HEZOUA: 'Hazoua', 'JEBEL JELLOUD': 'Djebel Jelloud', 'EL OUERDIA': 'El Ouardia', 'HAMMAM ZRIBA': 'Zriba', SAOUEF: 'Saouaf',
};
/** Landline area codes, read on 28 December 2026 in the regional phone directory at https://b3.interieur.gov.tn/fr/contact */
const phones: Record<string, string> = {
  Tunis: '71', Ariana: '71', 'Ben Arous': '71', Manouba: '71', Nabeul: '72', Zaghouan: '72', Bizerte: '72', Sousse: '73', Monastir: '73', Mahdia: '73', Sfax: '74',
  Gabès: '75', Médenine: '75', Tataouine: '75', Kébili: '75', Gafsa: '76', Tozeur: '76', 'Sidi Bouzid': '76', Kairouan: '77', Kasserine: '77', Béja: '78', Jendouba: '78', 'Le Kef': '78', Siliana: '78',
};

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

const loose = (name: string) => key(name).replace(/ou/g, 'u').replaceAll(' ', '');
const tidyAr = (name: string) => name.replace(/اا/g, 'ا');
const areas = names('delegations.json');
const towns = names('cities.json');
const villages = names('sectors.json');
const facts = (item: Named, town?: Named): Facts => ({
  population_2024: Number(item.population_2024), population_2014: Number(item.population_2014), area_km2: Math.round(Number(item.area_km2) * 10) / 10,
  lat: Number(Number(town?.lat ?? item.label_lat).toFixed(4)), lon: Number(Number(town?.lon ?? item.label_lon).toFixed(4)),
});

// Two governorates are neighbours when the map draws one line for both.
const shapes: { arcs: unknown[]; properties: { id: string } }[] = (Object.values(load('topojson/tunisia-governorates-full.topojson').objects)[0] as any).geometries;
const owners = new Map<number, Set<string>>();
for (const { arcs, properties } of shapes)
  for (const arc of arcs.flat(Infinity) as number[]) {
    const line = arc < 0 ? ~arc : arc;
    owners.set(line, (owners.get(line) ?? new Set()).add(properties.id));
  }
const called = (item: Named) => (item.name_fr === 'La Manouba' ? 'Manouba' : item.name_fr);
const all = names('governorates.json');
const result: Governorate[] = all.map((item) => ({
  id: item.id, fr: called(item), ar: item.name_ar, region: item.region, phone: phones[called(item)]!,
  ...facts(item, towns.find((town) => town.capital_of && town.governorate === item.id)),
  neighbours: all.filter((other) => other !== item && [...owners.values()].some((ids) => ids.has(item.id) && ids.has(other.id))).map(called),
  main: '', cities: [],
}));

/** The list knows one Douz; since then it has been cut in two. We keep one, with the figures of both. */
const douz = areas.filter((item) => /^Douz /.test(item.name_fr));
const sum = (field: 'population_2014' | 'population_2024' | 'area_km2') => String(douz.reduce((total, item) => total + Number(item[field]), 0));
const cities: Named[] = [
  ...areas.filter((item) => !douz.includes(item)),
  { ...douz[0]!, name_fr: 'Douz', name_fr_ins: 'Douz', name_translit: 'Douz', name_ar: 'دوز', population_2014: sum('population_2014'), population_2024: sum('population_2024'), area_km2: sum('area_km2') },
];
const made = new Map<string, City>();
for (const item of cities) {
  const town = towns.find((other) => other.governorate === item.governorate && (other.delegation === item.id || douz.some(({ id }) => id === other.delegation && item.name_fr === 'Douz')) && [item.name_fr, item.name_fr_ins ?? ''].some((name) => loose(name) === loose(other.name_fr)));
  const city: City = { fr: item.name_fr, ar: tidyAr(item.name_ar), ...facts(item, town), ...(town ? {} : { middle: true as const }),
    imadas: villages.filter(({ delegation }) => delegation === item.id || (item.name_fr === 'Douz' && douz.some(({ id }) => id === delegation)))
      .map((area): City['imadas'][number] => [area.name_fr, tidyAr(area.name_ar), Number(Number(area.label_lat).toFixed(3)), Number(Number(area.label_lon).toFixed(3))]).sort((a, b) => a[0].localeCompare(b[0], 'fr', { numeric: true })),
    main: null, codes: {} };
  made.set(item.id, city);
  result.find(({ id }) => id === item.governorate)!.cities.push(city);
}

for (const line of readFileSync(join(codes, 'tunipost/codes.csv'), 'utf8').trim().split('\n').concat(added)) {
  const [gov, town, place, code, ...rest] = line.split(',').map((cell) => cell.trim()) as [string, string, string, string];
  if (rest.length || !/^\d{4}$/.test(code)) throw new Error(`Bad row: ${line}`);
  const governorate = result.find((item) => loose(item.fr) === loose(gov));
  if (!governorate) throw new Error(`Unknown governorate: ${gov}`);
  const found = cities.filter((city) => city.governorate === governorate.id && [city.name_fr, city.name_fr_ins, city.name_translit].some((other) => other && loose(other) === loose(official[town] ?? town)));
  if (found.length !== 1) throw new Error(`${found.length} cities match ${gov}, ${town}`);
  const city = made.get(found[0]!.id)!;
  const places = (city.codes[code] ??= []);
  if (loose(place) === loose(town)) city.main ??= code;
  if (!places.includes(tidy(place))) places.push(tidy(place));
}

/** How TuniPost spells the chief place of some newer cities. */
const newer: Record<string, string> = { 'Menzel Mehiri': 'Menzel Mhiri', 'Rjim Maatoug': 'Rejime Maatoug', 'Habib Thameur Bouatouch': 'Bou Attouche', Essaida: 'Saida', 'Sousse Sidi Abdelhamid': 'Cité Sidi Abdelhamid' };
// Cities created after the list was made: move to them the places that carry their name or that of one of
// their sectors (imada). The rest of their places stay under the older city next door.
for (const item of cities.filter(({ id }) => !Object.keys(made.get(id)!.codes).length)) {
  const city = made.get(item.id)!;
  const governorate = result.find(({ id }) => id === item.governorate)!;
  let parent: City | undefined;
  const own = loose(newer[item.name_fr] ?? item.name_fr);
  for (const name of new Set([own, ...villages.filter(({ delegation }) => delegation === item.id).map(({ name_fr }) => loose(name_fr))])) {
    const spots = governorate.cities.filter((other) => other !== city && (!parent || other === parent)).flatMap((other) => Object.entries(other.codes).flatMap(([code, places]) => places.filter((place) => loose(place) === name).map((place) => ({ other, code, places, place }))));
    if (spots.length !== 1) continue;
    const { other, code, places, place } = spots[0]!;
    parent = other;
    places.splice(places.indexOf(place), 1);
    if (!places.length) delete other.codes[code];
    (city.codes[code] ??= []).push(place);
    if (name === own) city.main = code;
    console.log(`  ${item.name_fr}: ${place} ${code}, was under ${other.fr}`);
  }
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

writeFileSync(join(import.meta.dirname, '../src/data/places.json'), `${JSON.stringify(result).replaceAll('{"fr"', '\n{"fr"').replaceAll('{"id"', '\n\n{"id"')}\n`);
const every = result.flatMap((item) => item.cities);
console.log(`${result.length} governorates, ${every.length} cities, ${new Set(every.flatMap((city) => Object.keys(city.codes))).size} codes, ${every.flatMap((city) => Object.values(city.codes).flat()).length} places`);
console.log(result.map((item) => `${item.fr} ${item.main}`).join(', '));
console.log(`No code: ${every.filter((city) => !Object.keys(city.codes).length).map((city) => city.fr).join(', ')}`);
