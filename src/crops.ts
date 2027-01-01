// The crops of the farmer's day, with what FAO publishes about them.
// Water: crop coefficients (Kc) of FAO Irrigation and Drainage Paper 56, table 12: at the start, in full growth, at the end.
// Frost: critical temperatures of FAO's "Frost protection: fundamentals, practice and economics", chapter 4.
import type { FoodId } from './foods.ts';

export const stages = ['start', 'full', 'end', 'this_month', 'bare'] as const;
export const parts = ['germination', 'flowers', 'fruit', 'new shoots', 'small fruit', 'heads'] as const;
/** What the plant is doing when this cold harms it. `c`: where damage starts. `to`: where it is worse. */
export interface Frost { part: (typeof parts)[number]; c: number; to?: number }
export interface Crop {
  en: string; fr: string; ar: string; also: string;
  kc?: [start: number, full: number, end: number];
  /** Olive trees only: one figure for each month, measured in Spain (FAO 56, table 12, note 24). */
  monthly?: number[];
  /** A tree that loses its leaves: about 0.2 then (note 18). */
  bare?: true;
  frost?: Frost[];
  foods?: FoodId[];
  price?: ('durum' | 'soft' | 'barley' | 'oil' | 'milk')[];
}
const stone: Crop['kc'] = [0.55, 0.9, 0.65];
const solanum = 0.6;
export const crops = {
  olives: { en: 'Olive trees', fr: 'Oliviers', ar: 'زيتون', also: 'olive, olives, olivier, zitoun, zaytoun, zeitoun, olive oil, huile d’olive, zit zitouna, زيتونة, زياتين, زيت زيتون', monthly: [0.5, 0.5, 0.65, 0.6, 0.55, 0.5, 0.45, 0.45, 0.55, 0.6, 0.65, 0.5], frost: [{ part: 'fruit', c: -1.4 }], price: ['oil'] },
  wheat: { en: 'Wheat', fr: 'Blé', ar: 'قمح', also: 'ble dur, ble tendre, durum, durum wheat, soft wheat, cereals, cereales, gam7, 9am7, gamh, kamh, farina, قمح صلب, قمح لين, حبوب', kc: [0.7, 1.15, 0.3], frost: [{ part: 'germination', c: -9, to: -10 }, { part: 'flowers', c: -1, to: -2 }, { part: 'fruit', c: -2, to: -4 }], price: ['durum', 'soft'] },
  barley: { en: 'Barley', fr: 'Orge', ar: 'شعير', also: 'ch3ir, chir, chaïr, triticale, تريتيكال', kc: [0.3, 1.15, 0.25], frost: [{ part: 'germination', c: -7, to: -8 }, { part: 'flowers', c: -1, to: -2 }, { part: 'fruit', c: -2, to: -4 }], price: ['barley'] },
  potatoes: { en: 'Potatoes', fr: 'Pommes de terre', ar: 'بطاطا', also: 'potato, pomme de terre, batata, بطاطة', kc: [0.5, 1.15, 0.75], frost: [{ part: 'germination', c: -2, to: -3 }, { part: 'flowers', c: -1, to: -2 }], foods: ['potatoes'] },
  tomatoes: { en: 'Tomatoes', fr: 'Tomates', ar: 'طماطم', also: 'tomato, tomate, tmatem, tamatem', kc: [solanum, 1.15, 0.8], frost: [{ part: 'germination', c: 0, to: -1 }, { part: 'flowers', c: 0, to: -1 }, { part: 'fruit', c: 0, to: -1 }], foods: ['tomatoes'] },
  peppers: { en: 'Peppers', fr: 'Piments et poivrons', ar: 'فلفل', also: 'pepper, piment, poivron, felfel, chili', kc: [solanum, 1.05, 0.9], frost: [{ part: 'fruit', c: -0.7 }], foods: ['hot_peppers', 'sweet_peppers'] },
  onions: { en: 'Onions', fr: 'Oignons', ar: 'بصل', also: 'onion, oignon, bsal', kc: [0.7, 1.05, 0.75], frost: [{ part: 'heads', c: -0.8 }], foods: ['dry_onions', 'green_onions'] },
  garlic: { en: 'Garlic', fr: 'Ail', ar: 'ثوم', also: 'thoum, toum, ثومة', kc: [0.7, 1, 0.7], frost: [{ part: 'heads', c: -2 }] },
  carrots: { en: 'Carrots', fr: 'Carottes', ar: 'سفنارية', also: 'carrot, carotte, sfenaria, جزر', kc: [0.7, 1.05, 0.95], frost: [{ part: 'germination', c: -6, to: -7 }], foods: ['carrots'] },
  lettuce: { en: 'Lettuce', fr: 'Laitue', ar: 'سلاطة', also: 'salade, salad, slata, خس', kc: [0.7, 1, 0.95], frost: [{ part: 'heads', c: -0.2 }] },
  artichokes: { en: 'Artichokes', fr: 'Artichauts', ar: 'قنارية', also: 'artichoke, artichaut, gannaria, 9annaria, ganaria, خرشف', kc: [0.5, 1, 0.95], frost: [{ part: 'heads', c: -1.2 }], foods: ['artichokes', 'purple_artichokes'] },
  broad_beans: { en: 'Broad beans', fr: 'Fèves', ar: 'فول', also: 'broad bean, fava, faba, feve, feverole, foul', kc: [0.5, 1.15, 1.1], foods: ['broad_beans'] },
  peas: { en: 'Peas', fr: 'Petits pois', ar: 'جلبانة', also: 'pea, petit pois, jelbana', kc: [0.5, 1.15, 1.1], frost: [{ part: 'germination', c: -7, to: -8 }, { part: 'flowers', c: -2, to: -3 }, { part: 'fruit', c: -3, to: -4 }], foods: ['peas'] },
  chickpeas: { en: 'Chickpeas', fr: 'Pois chiches', ar: 'حمص', also: 'chickpea, pois chiche, homs, 7omms, hommos', kc: [0.4, 1, 0.35] },
  cucumbers: { en: 'Cucumbers', fr: 'Concombres', ar: 'فقوس', also: 'cucumber, concombre, fakous, خيار', kc: [0.6, 1, 0.75], frost: [{ part: 'germination', c: -0.5, to: -1 }], foods: ['cucumbers'] },
  courgettes: { en: 'Courgettes', fr: 'Courgettes', ar: 'قرع', also: 'courgette, zucchini, bouzina, 9ra3, قرع بوطزينة', kc: [0.5, 0.95, 0.75], frost: [{ part: 'fruit', c: -0.5 }], foods: ['courgettes'] },
  melons: { en: 'Melons', fr: 'Melons', ar: 'بطيخ', also: 'melon, battikh, bati5', kc: [0.5, 1.05, 0.75], frost: [{ part: 'germination', c: -0.5, to: -1 }, { part: 'flowers', c: -0.5, to: -1 }, { part: 'fruit', c: -1 }], foods: ['melons'] },
  watermelons: { en: 'Watermelons', fr: 'Pastèques', ar: 'دلاع', also: 'watermelon, pasteque, dellaa, della3', kc: [0.4, 1, 0.75], frost: [{ part: 'fruit', c: -0.4 }], foods: ['watermelons'] },
  strawberries: { en: 'Strawberries', fr: 'Fraises', ar: 'فراولو', also: 'strawberry, fraise, fraoulou, فراولة', kc: [0.4, 0.85, 0.75], frost: [{ part: 'flowers', c: -0.6 }, { part: 'small fruit', c: -2.2 }], foods: ['strawberries'] },
  citrus: { en: 'Oranges, lemons and other citrus', fr: 'Agrumes (oranges, citrons…)', ar: 'قوارص (برتقال، ليمون…)', also: 'orange, oranges, lemon, lemons, citron, citrons, agrumes, clementine, clementines, mandarine, maltaise, bortgal, bordgen, gares, 9ares, 9wares, برتقال, قارص, قوارص, كليمنتين', kc: [0.7, 0.65, 0.7], frost: [{ part: 'small fruit', c: -1.4, to: -1.9 }, { part: 'fruit', c: -2.2, to: -2.8 }], foods: ['maltese_oranges', 'thomson_oranges', 'clementines', 'lemons'] },
  almonds: { en: 'Almond trees', fr: 'Amandiers', ar: 'لوز', also: 'almond, almonds, amande, amandes, amandier, louz', kc: [0.4, 0.9, 0.65], bare: true, frost: [{ part: 'small fruit', c: -1.7, to: -2.8 }, { part: 'flowers', c: -2.2, to: -3.3 }], foods: ['green_almonds'] },
  peaches: { en: 'Peach trees', fr: 'Pêchers', ar: 'خوخ', also: 'peach, peaches, peche, peches, nectarine, khoukh, 5ou5', kc: stone, bare: true, frost: [{ part: 'small fruit', c: -2.5, to: -3.9 }, { part: 'flowers', c: -2.7, to: -4.9 }], foods: ['peaches'] },
  apricots: { en: 'Apricot trees', fr: 'Abricotiers', ar: 'مشمش', also: 'apricot, apricots, abricot, abricots, mechmech', kc: stone, bare: true, frost: [{ part: 'small fruit', c: -2.3, to: -3.3 }, { part: 'flowers', c: -2.9, to: -6.4 }], foods: ['apricots'] },
  apples: { en: 'Apple trees', fr: 'Pommiers', ar: 'تفاح', also: 'apple, apples, pomme, pommes, teffeh, toffeh', kc: [0.45, 0.95, 0.7], bare: true, frost: [{ part: 'small fruit', c: -1.9, to: -3 }, { part: 'flowers', c: -2.9, to: -4.7 }], foods: ['apples'] },
  grapes: { en: 'Grapes (table)', fr: 'Vigne (raisin de table)', ar: 'عنب', also: 'grape, raisin, raisins, vine, vigne, vignes, aneb, 3neb, دالية', kc: [0.3, 0.85, 0.45], bare: true, frost: [{ part: 'new shoots', c: -1.1 }], foods: ['grapes'] },
  pistachios: { en: 'Pistachio trees', fr: 'Pistachiers', ar: 'فستق', also: 'pistachio, pistache, pistaches, fozdok, فزدق', kc: [0.4, 1.1, 0.45], bare: true },
  dates: { en: 'Date palms', fr: 'Palmiers dattiers', ar: 'نخيل', also: 'date, dates, dattes, datte, palm, palms, palmier, palmiers, palmeraie, oasis, nkhal, na5la, nakhl, degla, deglet nour, دقلة, نخل, تمر, تمور', kc: [0.9, 0.95, 0.95], foods: ['dates'] },
  alfalfa: { en: 'Alfalfa (lucerne)', fr: 'Luzerne', ar: 'فصة', also: 'lucerne, fassa, fossa, fodder, fourrage, برسيم, علف', kc: [0.4, 0.95, 0.9] },
  milk: { en: 'Dairy cows (milk price only)', fr: 'Vaches laitières (prix du lait seulement)', ar: 'أبقار حلوب (سعر الحليب فقط)', also: 'milk, lait, cow, cows, vache, vaches, hlib, 7lib, bagra, begri, dairy, حليب, بقر, أبقار', price: ['milk'] },
} satisfies Record<string, Crop>;

export type CropId = keyof typeof crops;
export const cropIds = Object.keys(crops) as CropId[];
export const cropNames = (lang: 'en' | 'fr' | 'ar') => Object.fromEntries(cropIds.map((id) => [id, crops[id][lang]])) as Record<CropId, string>;
