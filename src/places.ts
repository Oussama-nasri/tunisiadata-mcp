import { key } from './text.ts';

/** A town people name in questions. `stations` lists its SNCFT stations, main one first. */
export interface Place {
  name: string;
  ar: string;
  lat: number;
  lon: number;
  /** Derja and Arabizi spellings that `key` cannot fold by itself. */
  aliases?: string[];
  stations?: string[];
}

// The 24 governorate seats, then towns people often ask about.
// Coordinates: GeoNames (CC BY 4.0), through Open-Meteo's place search.
export const places: Place[] = [
  { name: 'Tunis', ar: 'تونس', lat: 36.819, lon: 10.166, aliases: ['tounes', 'tounis', 'tunes', 'العاصمة', 'el 3asma', 'capitale'], stations: ['TRN-TUNISVILLE'] },
  { name: 'Ariana', ar: 'أريانة', lat: 36.865, lon: 10.178, aliases: ['aryena', 'aryana', 'اريانة'] },
  { name: 'Ben Arous', ar: 'بن عروس', lat: 36.755, lon: 10.222, aliases: ['ben 3arous', 'bin arous'] },
  { name: 'Manouba', ar: 'منوبة', lat: 36.81, lon: 10.096, aliases: ['mannouba'], stations: ['TRN-MANOUBA'] },
  { name: 'Nabeul', ar: 'نابل', lat: 36.456, lon: 10.738, aliases: ['nabel', 'nebel'], stations: ['TRN-NABEUL'] },
  { name: 'Zaghouan', ar: 'زغوان', lat: 36.403, lon: 10.143, aliases: ['zaghwen', 'zaghwan', 'za8ouan'] },
  { name: 'Bizerte', ar: 'بنزرت', lat: 37.274, lon: 9.874, aliases: ['benzart', 'binzart', 'bizerta', 'banzart'], stations: ['TRN-BIZERTE'] },
  { name: 'Béja', ar: 'باجة', lat: 36.726, lon: 9.182, aliases: ['beja', 'baja'], stations: ['TRN-BEJA'] },
  { name: 'Jendouba', ar: 'جندوبة', lat: 36.501, lon: 8.78, aliases: ['jandouba'], stations: ['TRN-JENDOUBA'] },
  { name: 'Le Kef', ar: 'الكاف', lat: 36.174, lon: 8.705, aliases: ['el kef', 'kaf'], stations: ['TRN-LEKEF'] },
  { name: 'Siliana', ar: 'سليانة', lat: 36.085, lon: 9.371, aliases: ['seliana'] },
  { name: 'Sousse', ar: 'سوسة', lat: 35.825, lon: 10.637, aliases: ['soussa', 'susa'], stations: ['TRN-SOUSSE', 'TRN-SOUSSEBABJEDID', 'TRN-SOUSSEMOHAMEDV'] },
  { name: 'Monastir', ar: 'المنستير', lat: 35.778, lon: 10.826, aliases: ['mestir', 'mistir', 'mnestir', 'monastyr'], stations: ['TRN-MONASTIR'] },
  { name: 'Mahdia', ar: 'المهدية', lat: 35.505, lon: 11.062, aliases: ['mehdia', 'mahdeya'], stations: ['TRN-MAHDIA'] },
  { name: 'Sfax', ar: 'صفاقس', lat: 34.741, lon: 10.76, aliases: ['sfa9es', 'sfa9s', 'safa9es', 'sfaks'], stations: ['TRN-SFAX'] },
  { name: 'Kairouan', ar: 'القيروان', lat: 35.678, lon: 10.096, aliases: ['9irouan', '9irwen', '9ayrawan', 'kairawan', 'kirwan'] },
  { name: 'Kasserine', ar: 'القصرين', lat: 35.168, lon: 8.837, aliases: ['9asrine', 'gasrine', '9esrine', 'kasrine'] },
  { name: 'Sidi Bouzid', ar: 'سيدي بوزيد', lat: 35.038, lon: 9.485, aliases: ['sidi bou zid', 'bouzid'] },
  { name: 'Gabès', ar: 'قابس', lat: 33.881, lon: 10.098, aliases: ['gabes', '9abes', 'gebes'], stations: ['TRN-GABES'] },
  { name: 'Médenine', ar: 'مدنين', lat: 33.355, lon: 10.505, aliases: ['mednine', 'madnine'] },
  { name: 'Tataouine', ar: 'تطاوين', lat: 32.93, lon: 10.452, aliases: ['tatawine', 'tatawin', 'tatouine'] },
  { name: 'Gafsa', ar: 'قفصة', lat: 34.425, lon: 8.784, aliases: ['9afsa', 'gafsa'], stations: ['TRN-GAFSA'] },
  { name: 'Tozeur', ar: 'توزر', lat: 33.92, lon: 8.134, aliases: ['touzer', 'touzeur', 'tozer'], stations: ['TRN-TOZEUR'] },
  { name: 'Kébili', ar: 'قبلي', lat: 33.704, lon: 8.969, aliases: ['gbelli', '9billi', 'gebili', '9ebili'] },
  { name: 'Hammamet', ar: 'الحمامات', lat: 36.4, lon: 10.617, aliases: ['7ammamet', 'hamamet', '7amamet'], stations: ['TRN-HAMMAMET'] },
  { name: 'Djerba', ar: 'جربة', lat: 33.876, lon: 10.857, aliases: ['jerba', 'houmt souk', '7oumt souk', 'حومة السوق'] },
  { name: 'Tabarka', ar: 'طبرقة', lat: 36.954, lon: 8.758, aliases: ['tabar9a', 'tbarka'] },
  { name: 'Zarzis', ar: 'جرجيس', lat: 33.504, lon: 11.112, aliases: ['jarjis', 'gargis'] },
  { name: 'Douz', ar: 'دوز', lat: 33.466, lon: 9.02 },
  { name: 'La Marsa', ar: 'المرسى', lat: 36.878, lon: 10.325, aliases: ['marsa', 'el marsa'] },
  { name: 'Kélibia', ar: 'قليبية', lat: 36.848, lon: 11.094, aliases: ['9libya', '9elibia', 'klibia'] },
];

export const placeNames = (place: Place) => [place.name, place.ar, ...(place.aliases ?? [])];
const byKey = new Map(places.flatMap((place) => placeNames(place).map((name) => [key(name), place] as const)));

export const findPlace = (name: string): Place | undefined => byKey.get(key(name));
