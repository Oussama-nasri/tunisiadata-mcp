// The names of the foods, in three languages, with the other ways people write them.
// `sheet` is what the wholesale market's monthly sheet calls the product; scripts/build-food.ts reads it.

type Group = 'staple' | 'vegetable' | 'fruit' | 'fish';
export interface Food { group: Group; en: string; fr: string; ar: string; also: string[]; sheet?: string[] }
const food = (group: Group, en: string, fr: string, ar: string, also: string, sheet?: string[]): Food => ({ group, en, fr, ar, also: also.split(',').map((one) => one.trim()).filter(Boolean), ...(sheet && { sheet }) });

export const foods = {
  baguette: food('staple', 'Baguette, 220 g', 'Baguette, 220 g', 'خبز صغير (باقات)، 220 غ', 'baguette, bagit, bread, pain, khobz, 5obz, خبز, باقات, باڨات, خبزة'),
  large_loaf: food('staple', 'Large loaf, 400 g', 'Gros pain, 400 g', 'خبز كبير، 400 غ', 'large bread, gros pain, pain, bread, khobz, 5obz, خبز, خبز كبير, خبزة'),
  milk_carton: food('staple', 'Semi-skimmed milk, carton', 'Lait demi-écrémé, brique', 'حليب نصف دسم، علبة', 'milk, lait, hlib, 7lib, حليب'),
  milk_bottle: food('staple', 'Semi-skimmed milk, bottle', 'Lait demi-écrémé, bouteille', 'حليب نصف دسم، قارورة', 'milk, lait, hlib, 7lib, حليب'),
  milk_bottle_3: food('staple', 'Semi-skimmed milk, three-layer bottle with a cap', 'Lait demi-écrémé, bouteille à trois couches avec bouchon', 'حليب نصف دسم، قارورة ذات ثلاث طبقات وسدادة', 'milk, lait, hlib, 7lib, حليب'),
  subsidised_oil: food('staple', 'Subsidised vegetable oil', 'Huile végétale subventionnée', 'زيت نباتي مدعم', 'oil, vegetable oil, huile, huile vegetale, huile subventionnee, zit, zit hakem, zit soja, زيت, زيت الحاكم, زيت مدعم'),
  sugar_loose: food('staple', 'Sugar, loose', 'Sucre en vrac', 'سكر صبة', 'sugar, sucre, sokr, sokar, soker, سكر'),
  sugar_packed: food('staple', 'Sugar, packed', 'Sucre conditionné', 'سكر معلب', 'sugar, sucre, sokr, sokar, soker, سكر'),
  sugar_cubes: food('staple', 'Sugar cubes', 'Sucre en morceaux', 'سكر مكعبات', 'sugar, sucre, sokr, sokar, soker, سكر'),
  semolina: food('staple', 'Semolina', 'Semoule', 'سميد', 'semoule, smid, السميد'),
  flour_packed: food('staple', 'Flour, packed', 'Farine conditionnée', 'فارينة معبأة', 'flour, farine, farina, فارينة, دقيق'),
  flour_loose: food('staple', 'Flour, loose', 'Farine en vrac', 'فارينة صبة', 'flour, farine, farina, فارينة, دقيق'),
  couscous: food('staple', 'Couscous', 'Couscous', 'كسكسي', 'kosksi, koskosi, couscous, كسكس'),
  pasta: food('staple', 'Pasta, 1 kg', 'Pâtes alimentaires, 1 kg', 'عجين غذائي، 1 كغ', 'pasta, pates, spaghetti, macaroni, makrouna, ma9rouna, مقرونة, عجين'),
  pasta_half: food('staple', 'Pasta, 500 g', 'Pâtes alimentaires, 500 g', 'عجين غذائي، 500 غ', 'pasta, pates, spaghetti, macaroni, makrouna, ma9rouna, مقرونة, عجين'),

  tomatoes: food('vegetable', 'Tomatoes', 'Tomates', 'طماطم', 'tomato, tomate, tmatem, tamatem', ['طماطم']),
  potatoes: food('vegetable', 'Potatoes', 'Pommes de terre', 'بطاطا', 'potato, pomme de terre, batata, بطاطة', ['بطاطة']),
  dry_onions: food('vegetable', 'Dry onions', 'Oignons secs', 'بصل جاف', 'onion, onions, oignon, bsal, bsall, بصل', ['بصل', 'بصل جاف']),
  spring_onions: food('vegetable', 'New-season onions (rab3i)', 'Oignons nouveaux (rab3i)', 'بصل ربعي', 'onion, onions, oignon, bsal, bsal rab3i, بصل', ['بصل ربعي']),
  green_onions: food('vegetable', 'Green onions', 'Oignons verts', 'بصل أخضر', 'onion, onions, oignon, oignon vert, bsal, بصل', ['بصل أخضر']),
  hot_peppers: food('vegetable', 'Hot peppers', 'Piments forts', 'فلفل حار', 'pepper, peppers, piment, piment fort, felfel, felfel har, فلفل', ['فلفل حار']),
  sweet_peppers: food('vegetable', 'Sweet peppers', 'Poivrons doux', 'فلفل حلو', 'pepper, peppers, poivron, felfel, felfel hlou, فلفل', ['فلفل حلو']),
  cucumbers: food('vegetable', 'Cucumbers', 'Concombres', 'فقوس', 'cucumber, concombre, fakous, fa99ous, خيار', ['فقوس']),
  courgettes: food('vegetable', 'Courgettes', 'Courgettes', 'قرع بوطزينة', 'courgette, zucchini, bouzina, boutzina, 9ra3, قرع', ['قرع بوطزينة']),
  carrots: food('vegetable', 'Carrots', 'Carottes', 'سفنارية', 'carrot, carotte, sfenaria, sfinarya, جزر', ['سفنارية']),
  peas: food('vegetable', 'Peas', 'Petits pois', 'جلبانة', 'pea, petit pois, jelbana', ['جلبانة']),
  broad_beans: food('vegetable', 'Green broad beans', 'Fèves vertes', 'فول أخضر', 'broad bean, fava, feve, feves, foul, فول', ['فول أخضر']),
  artichokes: food('vegetable', 'Artichokes', 'Artichauts', 'قنارية', 'artichoke, artichaut, gannaria, 9annaria', ['قنارية']),
  purple_artichokes: food('vegetable', 'Purple artichokes', 'Artichauts violets', 'قنارية حمراء', 'artichoke, artichaut, gannaria, 9annaria, قنارية', ['قنارية حمراء']),
  fennel: food('vegetable', 'Fennel', 'Fenouil', 'بسباس', 'fenouil, besbes', ['بسباس']),
  turnips: food('vegetable', 'Turnips', 'Navets', 'لفت', 'turnip, navet, left', ['لفت']),
  parsley: food('vegetable', 'Parsley', 'Persil', 'معدنوس', 'persil, maadnous, ma3dnous, بقدونس', ['معدنوس']),
  broccoli: food('vegetable', 'Broccoli', 'Brocoli', 'بروكلو', 'brocoli, broklou', ['بروكلو']),

  maltese_oranges: food('fruit', 'Maltese oranges', 'Oranges maltaises', 'برتقال مالطي', 'orange, oranges, maltaise, bortgal, bordgen, borgden, برتقال, مالطي', ['برتقال مالطي']),
  maltese_cut_oranges: food('fruit', 'Maltese oranges (malti gas)', 'Oranges maltaises (malti gas)', 'مالطي قص', 'orange, oranges, maltaise, bortgal, bordgen, borgden, برتقال, مالطي', ['مالطي قص']),
  meski_oranges: food('fruit', 'Meski oranges', 'Oranges meski', 'برتقال مسكي', 'orange, oranges, meski, bortgal, bordgen, borgden, برتقال, مسكي', ['برتقال مسكي']),
  thomson_oranges: food('fruit', 'Thomson oranges', 'Oranges Thomson', 'برتقال طمسون', 'orange, oranges, thomson, bortgal, bordgen, borgden, برتقال, طمسون', ['برتقال طمسون']),
  summer_oranges: food('fruit', 'Summer oranges', 'Oranges d’été', 'برتقال صيفي', 'orange, oranges, bortgal, bordgen, borgden, برتقال', ['برتقال صيفي']),
  clementines: food('fruit', 'Clementines', 'Clémentines', 'كليمنتين', 'clementine, mandarine, klimantin', ['كليمنتين']),
  lemons: food('fruit', 'Lemons', 'Citrons', 'قارص', 'lemon, citron, gares, 9ares, ليمون', ['قارص']),
  dates: food('fruit', 'Deglet Nour dates', 'Dattes Deglet Nour', 'دقلة', 'date, datte, dattes, deglet nour, degla, تمر, دقلة نور', ['دقلة']),
  apples: food('fruit', 'Apples', 'Pommes', 'تفاح', 'apple, pomme, teffeh, toffeh', ['تفاح']),
  strawberries: food('fruit', 'Strawberries', 'Fraises', 'فراولو', 'strawberry, fraise, fraoulou, frawlou, فراولة', ['فراولو']),
  melons: food('fruit', 'Melons', 'Melons', 'بطيخ', 'melon, battikh, bati5', ['بطيخ']),
  watermelons: food('fruit', 'Watermelons', 'Pastèques', 'دلاع', 'watermelon, pasteque, dellaa, della3', ['دلاع']),
  peaches: food('fruit', 'Peaches', 'Pêches', 'خوخ', 'peach, peche, khoukh, 5ou5', ['خوخ']),
  flat_peaches: food('fruit', 'Flat peaches (boutabgaya)', 'Pêches plates (boutabgaya)', 'خوخ بوطبقاية', 'peach, peche, khoukh, 5ou5, boutabgaya, خوخ', ['خوخ بوطبقاية']),
  apricots: food('fruit', 'Apricots', 'Abricots', 'مشمش', 'apricot, abricot, mechmech, mishmish', ['مشمش']),
  plums: food('fruit', 'Plums', 'Prunes', 'عوينة', 'plum, prune, aouina, 3wina', ['عوينة']),
  grapes: food('fruit', 'Grapes', 'Raisins', 'عنب', 'grape, raisin, aneb, 3neb', ['عنب']),
  figs: food('fruit', 'Figs', 'Figues', 'تين', 'fig, figue, tin, karmous, كرموس', ['تين']),
  green_almonds: food('fruit', 'Green almonds', 'Amandes vertes', 'لوز أخضر', 'green almond, amande, amandes, louz, لوز', ['لوز أخضر']),

  sardines: food('fish', 'Sardines', 'Sardines', 'سردينة', 'sardine, sardina, سردين', ['سردينة']),
  mackerel: food('fish', 'Mackerel (ghzal)', 'Maquereau (ghzal)', 'غزال', 'maquereau, ghzal, 8zal', ['غزال']),
  horse_mackerel: food('fish', 'Horse mackerel (chourou)', 'Chinchard (chourou)', 'شورو', 'chinchard, saurel, chourou', ['شورو']),
  red_mullet: food('fish', 'Red mullet, red (trilia)', 'Rouget rouge (trilia)', 'تريلية حمراء', 'rouget, mullet, trilia, تريلية', ['تريلية حمراء']),
  white_mullet: food('fish', 'Red mullet, white (trilia)', 'Rouget blanc (trilia)', 'تريليا بيضاء', 'rouget, mullet, trilia, تريلية', ['تريليا بيضاء']),
  pandora_richia: food('fish', 'Pandora (mourjan richia)', 'Pageot (mourjan richia)', 'مرجان ريشية', 'pandora, pageot, mourjan, morjen, مرجان', ['مرجان ريشية']),
  pandora_karkara: food('fish', 'Pandora (mourjan karkara)', 'Pageot (mourjan karkara)', 'مرجان كركارة', 'pandora, pageot, mourjan, morjen, مرجان', ['مرجان كركارة']),
  grey_mullet: food('fish', 'Grey mullet (bouri)', 'Mulet (bouri)', 'بوري', 'mulet, mullet, bouri', ['بوري']),
  hake: food('fish', 'Hake (nazalli)', 'Merlu, vendu comme merlan (nazalli)', 'نزلي', 'hake, merlu, merlan, whiting, nazalli, nazelli', ['نزلي']),
  annular_bream: food('fish', 'Annular sea bream (sbares)', 'Sparaillon (sbares)', 'سبارس', 'sparaillon, sbares, صبارس', ['سبارس']),
  cuttlefish: food('fish', 'Cuttlefish (soubia)', 'Seiche (soubia)', 'سوبيا', 'seiche, soubia, sepia', ['سوبيا']),
  octopus: food('fish', 'Octopus (karnit)', 'Poulpe (karnit)', 'قرنيط', 'poulpe, karnit, 9arnit, أخطبوط', ['قرنيط']),
} satisfies Record<string, Food>;

export type FoodId = keyof typeof foods;
export const foodIds = Object.keys(foods) as FoodId[];
export const foodNames = (lang: 'en' | 'fr' | 'ar') => Object.fromEntries(foodIds.map((id) => [id, foods[id][lang]])) as Record<FoodId, string>;
/** Letters stretched for looks, vowel marks and spaces differ from one sheet to the next. */
export const plainLabel = (text: string) => text.replace(/[ـ\u064B-\u0652]/g, '').replace(/\s+/g, ' ').trim();
