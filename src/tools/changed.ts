import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import history from '../data/history.json' with { type: 'json' };
import { kinds, type Kind, publishers, scoreFigures } from '../scores.ts';
import { type Deps, expectShape, getJson, provenance, ToolError, tunisNow } from '../core.ts';

/** The day we last compared src/data/history.json with its sources. */
export const checked = '2026-12-30';
/** Consumer prices in October 2026, on the scale of `cost_of_living` (2010 = 100). INS: 200.4 against 186.3 in 2025. */
const pricesNow = 249;

// What happened, in words both sides of a debate can accept. No "coup", "correction", "miracle" or "black decade".
export const moments = [
  { date: '1987-11-07', what: 'Prime Minister Zine El Abidine Ben Ali replaces President Habib Bourguiba, after doctors declare him unable to govern' },
  { date: '2011-01-14', what: 'After weeks of protests, President Ben Ali leaves the country' },
  { date: '2019-10-23', what: 'Kais Saied, elected on 13 October, is sworn in as president' },
  { date: '2020-03', what: 'First Covid-19 case on 2 March, general lockdown from 22 March' },
  { date: '2021-07-25', what: 'President Saied dismisses the head of government and suspends parliament' },
] as const;
const world = [
  { date: '2011', what: 'War in Libya, a neighbour and large trading partner' },
  { date: '2015', what: 'Attacks at the Bardo museum and in Sousse' },
  { date: '2020', what: 'Covid-19 worldwide' },
  { date: '2022', what: 'War in Ukraine, and a worldwide rise in the price of food and energy' },
];

export const topics = ['prices', 'money', 'jobs', 'state', 'democracy', 'press', 'corruption', 'votes', 'life'] as const;
export type Topic = (typeof topics)[number];
type Unit = 'TND' | 'TND/month' | '%' | '% of GDP' | 'bn US$' | 'months of imports' | 'million' | 'million tonnes' | 'thousand' | 'years' | 'per 1,000 births' | 'children' | 'score 0-1' | 'score 0-100' | 'rank' | 'people' | '2010=100';
export interface Figure {
  topic: Topic; unit: Unit; name: [en: string, fr: string, ar: string]; source: [name: string, url: string];
  note?: [en: string, fr: string, ar: string];
  /** Up to how many years back the last known value may be shown, for things that are not measured yearly. */
  reach?: number;
  latest?: [value: number, of: string];
  /** For what cannot be measured directly: how the figure is made, and by whom. */
  kind?: Kind; who?: keyof typeof publishers;
  /** Which way its publisher calls better. Left out when we cannot tell a real change from noise. */
  better?: 'up' | 'down';
  /** Sampling error of a survey, in points. Expert scores have theirs in history.json. */
  margin?: number;
  /** A score of a whole year: for 25 July 2021 the last full year is 2020. */
  full?: true;
  /** The year its method changed. */
  breaks?: string;
}
const wb = (id: string): Figure['source'] => ['World Bank', `https://data.worldbank.org/indicator/${id}?locations=TN`];
const imf = (id: string): Figure['source'] => ['IMF, World Economic Outlook', `https://www.imf.org/external/datamapper/${id}@WEO/TUN`];
const idea: Figure['source'] = ['International IDEA, voter turnout database', 'https://www.idea.int/data-tools/data/country?country=228&database_theme=293'];
const ins: Figure['source'] = ['INS, monthly bulletin of statistics', 'https://www.ins.tn/publication/bulletin-mensuel-de-la-statistique-octobre-2026'];
const official: Figure['source'] = ['Official Journal, through OpenFisca Tunisia', 'https://github.com/openfisca/openfisca-tunisia'];
type Three = [en: string, fr: string, ar: string];
const voters: Three = ['The rules for who is on the voters’ list changed several times, and before 2011 the results were announced by the Ministry of the Interior, not by an independent body. So rates of different periods are not measured the same way.', 'Les règles d’inscription ont changé plusieurs fois, et avant 2011 le ministère de l’Intérieur annonçait les résultats, pas une instance indépendante. Les taux de périodes différentes ne se mesurent donc pas de la même façon.', 'تغيرت قواعد التسجيل عدة مرات، وقبل 2011 كانت وزارة الداخلية تعلن النتائج لا هيئة مستقلة. لذلك لا تُقاس نسب الفترات المختلفة بالطريقة نفسها.'];
const add = (first: Three, more: Three) => first.map((text, n) => `${text} ${more[n]}`) as Three;

export const figures: Record<string, Figure> = {
  ...scoreFigures,
  inflation: { topic: 'money', unit: '%', name: ['Inflation', 'Inflation', 'التضخم'], source: wb('FP.CPI.TOTL.ZG'), latest: [5.6, '2026-11'], note: ['How fast prices rise in a year. When it falls, prices still rise, only more slowly.', 'La vitesse à laquelle les prix montent en un an. Quand elle baisse, les prix montent encore, mais moins vite.', 'سرعة ارتفاع الأسعار في سنة. عندما تنخفض تبقى الأسعار في ارتفاع، لكن بوتيرة أبطأ.'] },
  cost_of_living: { topic: 'money', unit: '2010=100', name: ['Cost of living (index)', 'Coût de la vie (indice)', 'كلفة المعيشة (مؤشر)'], source: wb('FP.CPI.TOTL'), note: ['An average basket. A family that spends more on food or rent feels another number.', 'Un panier moyen. Une famille qui dépense plus en nourriture ou en loyer ressent un autre chiffre.', 'سلة متوسطة. العائلة التي تنفق أكثر على الأكل أو الكراء تشعر برقم آخر.'] },
  dollar: { topic: 'money', unit: 'TND', name: ['1 US dollar', '1 dollar américain', '1 دولار أمريكي'], source: ['Banque Centrale de Tunisie, through Frankfurter; World Bank for yearly averages', 'https://frankfurter.dev/providers/bct/'], note: ['The dollar moves against every currency. The euro says more about the dinar, because most trade is with Europe.', 'Le dollar bouge face à toutes les monnaies. L’euro en dit plus sur le dinar, car l’essentiel du commerce se fait avec l’Europe.', 'الدولار يتحرك أمام كل العملات. اليورو أدل على حالة الدينار لأن أغلب التجارة مع أوروبا.'] },
  euro: { topic: 'money', unit: 'TND', name: ['1 euro', '1 euro', '1 يورو'], source: ['Banque Centrale de Tunisie, through Frankfurter', 'https://frankfurter.dev/providers/bct/'], note: ['The euro began in 1999.', 'L’euro existe depuis 1999.', 'بدأ العمل باليورو سنة 1999.'] },
  minimum_wage: { topic: 'money', unit: 'TND/month', name: ['Minimum wage, 48 h a week', 'SMIG, 48 h par semaine', 'الأجر الأدنى، 48 ساعة'], source: official, note: ['Gross, without allowances: the hourly rate × 208 hours, in force on that day. Some raises were decided later and backdated. It rises to 582.400 on 1 January 2027. It is the legal floor, not what most people earn.', 'Brut, sans les indemnités : le taux horaire × 208 heures, en vigueur ce jour-là. Certaines hausses ont été décidées plus tard, avec effet rétroactif. Il passe à 582,400 le 1er janvier 2027. C’est le plancher légal, pas ce que gagnent la plupart des gens.', 'خام ودون المنح: أجر الساعة × 208 ساعات، المعمول به في ذلك اليوم. بعض الزيادات تقررت لاحقا بمفعول رجعي. يصبح 582.400 يوم 1 جانفي 2027. هو الحد القانوني الأدنى وليس ما يكسبه أغلب الناس.'] },
  minimum_wage_real: { topic: 'money', unit: 'TND/month', name: ['Minimum wage in today’s prices', 'SMIG aux prix d’aujourd’hui', 'الأجر الأدنى بأسعار اليوم'], source: official, note: ['What that wage would be worth at the prices of October 2026. Our calculation, with the consumer price index.', 'Ce que vaudrait ce salaire aux prix d’octobre 2026. Notre calcul, avec l’indice des prix à la consommation.', 'قيمة ذلك الأجر بأسعار أكتوبر 2026. حسابنا بالاعتماد على مؤشر أسعار الاستهلاك.'] },
  income_per_person: { topic: 'money', unit: 'TND', name: ['Output per person a year, inflation removed', 'PIB par habitant, hors inflation', 'الناتج الفردي السنوي دون تضخم'], source: wb('NY.GDP.PCAP.KN'), note: ['What the country produces divided by its people. Not what a person earns.', 'Ce que le pays produit divisé par sa population. Ce n’est pas ce que gagne une personne.', 'ما تنتجه البلاد مقسوما على عدد السكان، وليس ما يكسبه الفرد.'] },
  unemployment: { topic: 'jobs', unit: '%', name: ['Unemployment', 'Chômage', 'البطالة'], source: imf('LUR'), latest: [15, '2026-Q3'], note: ['Only people who look for work are counted. The IMF has no figure before 1990.', 'Seules les personnes qui cherchent un emploi sont comptées. Le FMI n’a pas de chiffre avant 1990.', 'يُحتسب فقط من يبحث عن عمل. ليس لصندوق النقد رقم قبل 1990.'] },
  civil_servants: { topic: 'jobs', unit: 'thousand', name: ['State employees', 'Agents de la fonction publique', 'أعوان الوظيفة العمومية'], source: ['INS, La fonction publique 2018-2025', 'https://ins.tn/sites/default/files-ftp3/files/publication/pdf/La%20fonction%20publique%20-%202018-2025.pdf'], note: ['State and municipalities, without public companies. This report starts in 2018. The press gives between 404 and 435 thousand for 2010, counted in other ways.', 'État et communes, sans les entreprises publiques. Ce rapport commence en 2018. La presse donne entre 404 et 435 mille pour 2010, comptés autrement.', 'الدولة والبلديات دون المؤسسات العمومية. يبدأ هذا التقرير من 2018. تذكر الصحافة بين 404 و435 ألفا لسنة 2010 بطرق احتساب أخرى.'] },
  growth: { topic: 'state', unit: '%', name: ['Economic growth', 'Croissance économique', 'النمو الاقتصادي'], source: wb('NY.GDP.MKTP.KD.ZG'), latest: [1.9, '2026-Q3'], note: ['One year says little: a good year often follows a very bad one.', 'Une seule année dit peu : une bonne année suit souvent une très mauvaise.', 'سنة واحدة لا تقول الكثير: السنة الجيدة تأتي غالبا بعد سنة سيئة جدا.'] },
  public_debt: { topic: 'state', unit: '% of GDP', name: ['Public debt', 'Dette publique', 'الدين العمومي'], source: imf('GGXWDG_NGDP'), note: ['The IMF has no figure before 1991.', 'Le FMI n’a pas de chiffre avant 1991.', 'ليس لصندوق النقد رقم قبل 1991.'] },
  budget_balance: { topic: 'state', unit: '% of GDP', name: ['State budget (minus: deficit)', 'Budget de l’État (moins : déficit)', 'ميزانية الدولة (سالب: عجز)'], source: imf('GGXCNL_NGDP') },
  external_debt: { topic: 'state', unit: 'bn US$', name: ['Debt owed abroad, public and private', 'Dette extérieure, publique et privée', 'الدين الخارجي العمومي والخاص'], source: wb('DT.DOD.DECT.CD'), note: ['Includes what companies and banks owe. Not the same as public debt.', 'Comprend ce que doivent les entreprises et les banques. Ce n’est pas la dette publique.', 'يشمل ديون الشركات والبنوك، وهو غير الدين العمومي.'] },
  reserves: { topic: 'state', unit: 'months of imports', name: ['Currency reserves', 'Réserves en devises', 'احتياطي العملة'], source: wb('FI.RES.TOTL.MO'), note: ['Central Bank news counts in days of imports and gives other values.', 'La Banque centrale compte en jours d’importation et donne d’autres valeurs.', 'البنك المركزي يحسب بأيام التوريد ويعطي قيما أخرى.'] },
  remittances: { topic: 'state', unit: 'bn US$', name: ['Money sent by Tunisians abroad', 'Transferts des Tunisiens à l’étranger', 'تحويلات التونسيين بالخارج'], source: wb('BX.TRF.PWKR.CD.DT') },
  investment: { topic: 'state', unit: '% of GDP', name: ['Investment', 'Investissement', 'الاستثمار'], source: wb('NE.GDI.FTOT.ZS') },
  foreign_investment: { topic: 'state', unit: '% of GDP', name: ['Foreign investment', 'Investissement étranger', 'الاستثمار الأجنبي'], source: wb('BX.KLT.DINV.WD.GD.ZS') },
  visitors: { topic: 'state', unit: 'million', name: ['Foreign visitors', 'Visiteurs étrangers', 'الزوار الأجانب'], source: ['INS, tourism statistics', 'https://www.ins.tn/statistiques/131'], note: ['Without Tunisians who live abroad. The press often adds them: 9.4 million in 2019 instead of 8.0. Many visitors from Algeria and Libya come by road for a short stay.', 'Sans les Tunisiens de l’étranger. La presse les ajoute souvent : 9,4 millions en 2019 au lieu de 8,0. Beaucoup d’Algériens et de Libyens viennent par la route pour un court séjour.', 'دون التونسيين المقيمين بالخارج. كثيرا ما تضيفهم الصحافة: 9.4 ملايين سنة 2019 عوض 8.0. كثير من الجزائريين والليبيين يأتون برا لإقامة قصيرة.'] },
  phosphate: { topic: 'state', unit: 'million tonnes', name: ['Phosphate produced', 'Production de phosphate', 'إنتاج الفسفاط'], source: ins, note: ['The months of the INS bulletin added up. The ministry counts differently: 8.1 in 2010 and 2.3 in 2011.', 'Les mois du bulletin de l’INS additionnés. Le ministère compte autrement : 8,1 en 2010 et 2,3 en 2011.', 'مجموع أشهر نشرية المعهد الوطني للإحصاء. الوزارة تحسب بطريقة أخرى: 8.1 سنة 2010 و2.3 سنة 2011.'] },
  women_in_parliament: { topic: 'votes', unit: '%', name: ['Women in parliament', 'Femmes au parlement', 'النساء في البرلمان'], source: wb('SG.GEN.PARL.ZS') },
  turnout_parliament: { topic: 'votes', unit: '%', reach: 5, name: ['Turnout, parliament', 'Participation, législatives', 'المشاركة في التشريعية'], source: idea, note: add(voters, ['2011 is left out: 92.2% of those who registered themselves, but only about half of all adults. 2022 is the first round; the second, in January 2023, had 11.4%.', '2011 est laissé de côté : 92,2 % des inscrits volontaires, mais environ la moitié des adultes. 2022 est le premier tour ; le second, en janvier 2023, a eu 11,4 %.', 'تركنا 2011: 92.2% ممن سجلوا أنفسهم لكن نحو نصف البالغين فقط. 2022 هو الدور الأول، وبلغ الثاني في جانفي 2023 نسبة 11.4%.']) },
  turnout_president: { topic: 'votes', unit: '%', reach: 5, name: ['Turnout, president', 'Participation, présidentielle', 'المشاركة في الرئاسية'], source: idea, note: add(voters, ['2014 and 2019 are the second rounds; the first had 62.9% and 49.0%.', '2014 et 2019 sont les seconds tours ; les premiers ont eu 62,9 % et 49,0 %.', '2014 و2019 هما الدور الثاني، وبلغ الأول 62.9% و49.0%.']) },
  population: { topic: 'life', unit: 'million', name: ['Population', 'Population', 'عدد السكان'], source: wb('SP.POP.TOTL') },
  life_expectancy: { topic: 'life', unit: 'years', name: ['Life expectancy', 'Espérance de vie', 'أمل الحياة'], source: wb('SP.DYN.LE00.IN'), note: ['2020 and 2021 fell in most countries because of Covid-19.', 'Recul en 2020 et 2021 dans la plupart des pays, à cause du Covid-19.', 'تراجع سنتي 2020 و2021 في أغلب البلدان بسبب كوفيد-19.'] },
  infant_deaths: { topic: 'life', unit: 'per 1,000 births', name: ['Babies who die before age one', 'Mortalité infantile', 'وفيات الرضع'], source: wb('SP.DYN.IMRT.IN') },
  births_per_woman: { topic: 'life', unit: 'children', name: ['Children per woman', 'Enfants par femme', 'أطفال لكل امرأة'], source: wb('SP.DYN.TFRT.IN') },
  university: { topic: 'life', unit: '%', name: ['Students, compared with the 18-22 age group', 'Étudiants, par rapport aux 18-22 ans', 'الطلبة مقارنة بفئة 18-22 سنة'], source: wb('SE.TER.ENRR') },
  internet: { topic: 'life', unit: '%', name: ['People who use the internet', 'Utilisateurs d’internet', 'مستعملو الإنترنت'], source: wb('IT.NET.USER.ZS') },
  poverty: { topic: 'life', unit: '%', reach: 5, name: ['People below the national poverty line', 'Sous le seuil national de pauvreté', 'تحت خط الفقر الوطني'], source: wb('SI.POV.NAHC'), note: ['Measured by a survey about every five years. The last one is of 2021, so nobody has an official figure for today.', 'Mesurée par une enquête tous les cinq ans environ. La dernière est de 2021 : personne n’a de chiffre officiel pour aujourd’hui.', 'يُقاس بمسح كل خمس سنوات تقريبا. آخره سنة 2021، فلا يوجد رقم رسمي لليوم.'] },
  inequality: { topic: 'life', unit: 'score 0-100', reach: 5, name: ['Inequality (Gini, 0: all equal)', 'Inégalités (Gini, 0 : égalité)', 'التفاوت (جيني، 0: مساواة)'], source: wb('SI.POV.GINI'), note: ['From the same surveys as poverty; the last is of 2021.', 'Mêmes enquêtes que la pauvreté ; la dernière est de 2021.', 'من المسوح نفسها الخاصة بالفقر، وآخرها سنة 2021.'] },
};

type Item = keyof typeof history.prices;
const item = (en: string, fr: string, ar: string, extra: { average?: true; note?: [string, string, string] } = {}) => ({ name: [en, fr, ar] as [string, string, string], ...extra });
// `average`: the price swings with the season or the week, so we compare whole years.
export const items: Record<Item, ReturnType<typeof item>> = {
  baguette: item('Baguette', 'Baguette', 'باقات', { note: ['The loaf shrank: 250 g in 1987, 220 g now.', 'Le pain a rétréci : 250 g en 1987, 220 g aujourd’hui.', 'نقص الوزن: 250 غ سنة 1987 و220 غ الآن.'] }),
  loaf: item('Large loaf', 'Gros pain', 'خبزة كبيرة', { note: ['The loaf shrank: 600 g in 1987, 400 g now.', 'Le pain a rétréci : 600 g en 1987, 400 g aujourd’hui.', 'نقص الوزن: 600 غ سنة 1987 و400 غ الآن.'] }),
  couscous: item('Couscous, 1 kg', 'Couscous, 1 kg', 'كسكسي، 1 كغ', { note: ['Subsidised. In 1987 the price is for couscous sold loose.', 'Subventionné. En 1987, c’est le prix du couscous en vrac.', 'مدعم. سعر 1987 هو للكسكسي السائب.'] }),
  pasta: item('Pasta, 500 g', 'Pâtes, 500 g', 'مقرونة، 500 غ'),
  sugar: item('Sugar, 1 kg', 'Sucre, 1 kg', 'سكر، 1 كغ'),
  oil: item('Subsidised cooking oil, 1 L', 'Huile végétale subventionnée, 1 L', 'زيت نباتي مدعم، 1 ل', { note: ['The official price. It is often missing in shops, and other oils cost several times more. In 1987 it was mixed oil, sold loose.', 'Le prix officiel. Elle manque souvent en magasin, et les autres huiles coûtent plusieurs fois plus. En 1987 : huile de mélange en vrac.', 'السعر الرسمي. كثيرا ما يغيب من المتاجر، والزيوت الأخرى أغلى بعدة مرات. سنة 1987: زيت خليط سائب.'] }),
  oliveoil: item('Olive oil, 1 L', 'Huile d’olive, 1 L', 'زيت زيتونة، 1 ل', { average: true }),
  milk: item('Milk, 1 L carton', 'Lait, brique 1 L', 'حليب، علبة 1 ل', { note: ['In 1987 the price is that of 1982, still in force as far as we know.', 'En 1987, c’est le prix fixé en 1982, encore en vigueur à notre connaissance.', 'سعر 1987 هو المحدد سنة 1982 وكان ساريا حسب علمنا.'] }),
  eggs: item('One egg', 'Un œuf', 'عظمة', { average: true }),
  beef: item('Beef without bone, 1 kg', 'Bœuf sans os, 1 kg', 'لحم بقري هبرة، 1 كغ'),
  lamb: item('Lamb, 1 kg', 'Agneau, 1 kg', 'لحم ضأن، 1 كغ'),
  chicken: item('Whole chicken, 1 kg', 'Poulet entier, 1 kg', 'دجاج كامل، 1 كغ', { average: true }),
  turkey: item('Turkey escalope, 1 kg', 'Escalope de dinde, 1 kg', 'اسكالوب ديك رومي، 1 كغ', { average: true }),
  sardines: item('Sardines, 1 kg', 'Sardines, 1 kg', 'سردينة، 1 كغ', { average: true }),
  tomatoes: item('Tomatoes, 1 kg', 'Tomates, 1 kg', 'طماطم، 1 كغ', { average: true }),
  potatoes: item('Potatoes, 1 kg', 'Pommes de terre, 1 kg', 'بطاطا، 1 كغ', { average: true }),
  onions: item('Onions, 1 kg', 'Oignons, 1 kg', 'بصل، 1 كغ', { average: true }),
  peppers: item('Hot peppers, 1 kg', 'Piments, 1 kg', 'فلفل حار، 1 كغ', { average: true }),
  carrots: item('Carrots, 1 kg', 'Carottes, 1 kg', 'سفنارية، 1 كغ', { average: true }),
  paste: item('Tomato paste, small can', 'Concentré de tomate, petite boîte', 'طماطم مصبرة، علبة صغيرة'),
  coffee: item('Blended coffee, 100 g', 'Café mélangé, 100 g', 'قهوة مخلوطة، 100 غ'),
  espresso: item('Espresso in a café', 'Express au café', 'اكسبراس في المقهى'),
  water15: item('Bottled water, 1.5 L', 'Eau minérale, 1,5 L', 'ماء معدني، 1.5 ل'),
  petrol: item('Petrol, 1 L', 'Essence sans plomb, 1 L', 'بنزين، 1 ل', { note: ['The INS average for December 2010 was 1.320 TND. The price rose to 1.370 on 12 December 2010, according to the ministry.', 'Moyenne INS de décembre 2010 : 1,320 TND. Le prix est passé à 1,370 le 12 décembre 2010, selon le ministère.', 'معدل ديسمبر 2010 حسب المعهد: 1.320 دينار. ارتفع السعر إلى 1.370 يوم 12 ديسمبر 2010 حسب الوزارة.'] }),
  diesel: item('Diesel, 1 L', 'Gasoil, 1 L', 'مازوط، 1 ل', { note: ['The INS average for December 2010 was 0.960 TND. The price rose to 1.010 on 12 December 2010, according to the ministry.', 'Moyenne INS de décembre 2010 : 0,960 TND. Le prix est passé à 1,010 le 12 décembre 2010, selon le ministère.', 'معدل ديسمبر 2010 حسب المعهد: 0.960 دينار. ارتفع السعر إلى 1.010 يوم 12 ديسمبر 2010 حسب الوزارة.'] }),
  gas: item('Gas bottle, 13 kg', 'Bouteille de gaz, 13 kg', 'قارورة غاز، 13 كغ'),
  tapwater: item('Tap water, 1 m³, second price step', 'Eau du robinet, 1 m³, 2e tranche', 'ماء الحنفية، 1 م³، الشريحة 2'),
  ticket: item('Bus or metro ticket', 'Ticket de bus ou métro', 'تذكرة حافلة أو مترو'),
  cinema: item('Cinema ticket', 'Place de cinéma', 'تذكرة سينما'),
  cristal: item('Cigarettes, Cristal, 1 pack', 'Cigarettes Cristal, 1 paquet', 'سجائر كريستال، علبة'),
  cement: item('Cement, 50 kg', 'Ciment, 50 kg', 'إسمنت، 50 كغ', { average: true }),
};

/** Names for the page, in English, French or Arabic. */
export const namesIn = (lang: 0 | 1 | 2): Record<string, string> => Object.fromEntries([...Object.entries(figures), ...Object.entries(items)].map(([id, { name }]) => [id, name[lang]]));

export const overview = ['cost_of_living', 'inflation', 'euro', 'minimum_wage', 'minimum_wage_real', 'unemployment', 'growth', 'income_per_person', 'public_debt', 'poverty', 'vdem_democracy', 'press_rank', 'wb_corruption', 'turnout_parliament', 'life_expectancy'];
export const abouts = ['overview', ...topics, ...Object.keys(figures), ...Object.keys(items)];
const when = z.string().regex(/^(today|(19|20)\d{2}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?)$/, 'Use today, YYYY, YYYY-MM or YYYY-MM-DD');
export const input = z.strictObject({
  about: z.enum(abouts as [string, ...string[]]).default('overview').describe('overview, a topic (prices, money, jobs, state, democracy, press, corruption, votes, life), or one figure or product. One figure gives every year we have'),
  from: when.default('2011-01-14').describe('Usual dates: 1987-11-07 (Ben Ali takes power), 2011-01-14 (he leaves), 2019-10-23 (Saied sworn in), 2020-03 (Covid), 2021-07-25. Or any year from 1985'),
  to: when.default('today').describe('Same as from. Must be later'),
  said: z.number().optional().describe('A number someone claimed, to check it. Needs one figure or product in `about`. Dinars for prices, not millimes'),
  said_is: z.enum(['at_from', 'at_to', 'percent_change', 'times']).default('at_from').describe('What the claimed number is: the value at `from`, the value at `to`, the change in percent (-20 for a fall), or "x times more"'),
});

const point = z.object({ value: z.number(), of: z.string().describe('The day, month or year this value is really for. Say it'), low: z.number().optional().describe('With `high`, the margin of error: the true value is probably between them'), high: z.number().optional() });
type Point = z.infer<typeof point>;
const row = z.object({
  id: z.string(), topic: z.enum(topics), name: z.string(), name_fr: z.string(), name_ar: z.string(), unit: z.string(),
  from: point.nullable().describe('Null: nobody we trust publishes it for that time. Say so, never fill it in'),
  to: point.nullable(),
  change: z.object({
    difference: z.number(),
    percent: z.number().nullable().describe('Null for shares, scores and ranks: give the difference in points'),
    times: z.number().nullable(),
    after_inflation_percent: z.number().nullable().describe('For dinars: the change once the general rise of prices is removed. Below 0: it rose less than other prices'),
  }).nullable(),
  reading: z.enum(['better', 'worse', 'unclear']).nullable().describe('For democracy, press freedom and corruption: which way its publisher says it went. unclear: the margins of error overlap, so do not call it a change. Null: it cannot be told'),
  first_known: point.nullable().describe('When `from` is null: the oldest figure there is. Offer it, with its date'),
  kind: z.enum(kinds).nullable().describe('How it is made. count: things that can be checked one by one. survey: what people or companies in Tunisia answered. experts: opinion of experts. mixed: several of these combined'),
  who: z.string().nullable().describe('Who publishes it and who pays for them. Tell the person'), who_fr: z.string().nullable(), who_ar: z.string().nullable(),
  every_date: z.array(point.extend({ date: z.string() }).nullable()).describe('The value at 7 Nov 1987, 14 Jan 2011, 23 Oct 2019, March 2020, 25 July 2021 and today'),
  minutes_of_work: z.array(z.number().nullable()).nullable().describe('For products, at the same six dates: how many minutes at the minimum wage pay for it'),
  latest: point.nullable().describe('A newer figure for part of this year. Not comparable with a whole year'),
  note: z.string().nullable(), note_fr: z.string().nullable(), note_ar: z.string().nullable(),
  source: z.object({ name: z.string(), url: z.string() }),
});
export type ChangedRow = z.infer<typeof row>;
const output = z.object({
  asked_at: z.string(), about: z.string(),
  from: z.object({ date: z.string(), what: z.string().nullable() }),
  to: z.object({ date: z.string(), what: z.string().nullable() }),
  dates: z.array(z.string()).describe('The dates of every_date and minutes_of_work, in order'),
  rows: z.array(row),
  check: z.object({
    said: z.number(), said_is: z.string(),
    real: z.number().nullable(), of: z.string().nullable(),
    verdict: z.enum(['right', 'close', 'off', 'no_figure']).describe('right: within about 5%. close: within about 15%. no_figure: it cannot be checked, so it is neither true nor false'),
    fits_years: z.array(z.string()).describe('Other years when the claimed number was about right. The person may be thinking of those'),
  }).nullable(),
  every_year: z.array(point).nullable().describe('For one figure: all the years we have. Look at them before you agree with a comparison'),
  other_starts: z.array(z.object({ from: z.string(), difference: z.number(), percent: z.number().nullable() })).nullable().describe('For one figure: the same change if you start one or two years earlier or later. If these disagree, the choice of the date makes the argument: say so'),
  also: z.array(z.object({ date: z.string(), what: z.string() })).describe('World events in between. They are context, not proof of a cause'),
  ...provenance,
});
export type ChangedAnswer = z.infer<typeof output>;

const round = (value: number, digits: number) => Number(value.toFixed(digits));
const series = history.series as Record<string, Record<string, number>>;
const margins = history.margins as unknown as Record<string, Record<string, [number, number]>>;
const surveys = history.surveys as Record<string, Record<string, number>>;
const isPrice = (id: string): id is Item => id in items;
const months = ['2010-12', '2019-10', '2020-03', '2021-07', '2026-10'];
const years = ['2010', '2019', '2020', '2021', '2025'];
const spots = [...moments.map(({ date }) => date as string), 'today'];
/** Central bank rates on the days themselves; 25 July 2021 was a Sunday. */
const rates: Record<string, Record<string, [number, string]>> = {
  dollar: { '2011-01-14': [1.437, '2011-01-14'], '2019-10-23': [2.832, '2019-10-23'], '2020-03': [2.869, '2020-03-02'], '2021-07-25': [2.802, '2021-07-23'], last: [3.143, '2026-12-28'] },
  euro: { '2011-01-14': [1.912, '2011-01-14'], '2019-10-23': [3.15, '2019-10-23'], '2020-03': [3.175, '2020-03-02'], '2021-07-25': [3.291, '2021-07-23'], last: [3.313, '2026-12-28'] },
}

/** The year a date stands for. In January the year has hardly begun, so it is the one before. */
export const yearOf = (date: string) => (date.slice(5, 7) === '01' ? String(Number(date.slice(0, 4)) - 1) : date.slice(0, 4));
/** The hourly minimum wage in force. A year alone means its last day. */
export function hourly(date: string): number | undefined {
  const day = date.length === 4 ? `${date}-12-31` : date.length === 7 ? `${date}-15` : date;
  return (history.smig as [string, number][]).findLast(([since]) => since <= day)?.[1];
}
const pricesAt = (date: string, today: string): number | undefined => (date === today ? pricesNow : series.cost_of_living![yearOf(date)]);

/** Adds the margin of error, where there is one. */
function spread(id: string, value: number, of: string): Point {
  const { margin } = figures[id]!;
  const [low, high] = margins[id]?.[of] ?? (margin ? [round(value - margin, 1), round(Math.min(100, value + margin), 1)] : []);
  return low === undefined ? { value, of } : { value, of, low, high };
}
/** The oldest value of a score, unless it is the newest one too. */
function oldest(id: string, newest: Point | null): Point | null {
  const [[of, value] = []] = Object.entries(surveys[id] ?? series[id]!);
  return of === undefined || value === undefined || !newest || of >= newest.of ? null : spread(id, value, of);
}
/** Which way a score went on its own scale, and whether the margins of error allow saying so. */
export function read(id: string, from: Point | null, to: Point | null): ChangedRow['reading'] {
  const { better, breaks } = figures[id] ?? {};
  if (!better || !from || !to || from.of === to.of || (breaks && from.of < breaks && to.of >= breaks)) return null;
  if (from.value === to.value || (from.low !== undefined && to.low !== undefined && from.low <= to.high! && to.low <= from.high!)) return 'unclear';
  return to.value > from.value === (better === 'up') ? 'better' : 'worse';
}

interface Now { today: string; live: Record<string, [number, string]> }
/** The value of a figure or product at a date; `date` equal to today means the newest one. */
function valueAt(id: string, date: string, { today, live }: Now): Point | null {
  const now = date === today;
  if (isPrice(id)) {
    const { then, months: monthly, years: yearly } = history.prices[id];
    if (date.startsWith('1987')) return then === null ? null : { value: then / 1000, of: '1987' };
    const spot = now ? 4 : [...spots.keys()].find((n) => n && spots[n] === date);
    const index = spot !== undefined ? spot - (now ? 0 : 1) : years.indexOf(yearOf(date));
    if (index < 0) return null;
    return items[id].average || spot === undefined ? { value: yearly[index]! / 1000, of: years[index]! } : { value: monthly[index]! / 1000, of: months[index]! };
  }
  if (id === 'dollar' || id === 'euro') {
    const [value, of] = (now ? live[id] : rates[id]![date]) ?? [];
    if (value && of) return { value, of };
  }
  if (id.startsWith('minimum_wage')) {
    const hour = hourly(date);
    if (hour === undefined) return null;
    const level = pricesAt(date, today);
    if (id === 'minimum_wage') return { value: round(hour * 208, 3), of: date };
    return level ? { value: round((hour * 208 * pricesNow) / level, 0), of: date } : null;
  }
  if (now && id === 'cost_of_living') return { value: pricesNow, of: '2026-10' };
  const figure = figures[id]!;
  if (surveys[id]) {
    // The last answer known at that date, unless it was already more than three years old.
    const last = Object.keys(surveys[id]).findLast((of) => of <= (date.length === 4 ? `${date}-12` : date));
    if (!last || (!now && Number(date.slice(0, 4)) - Number(last.slice(0, 4)) > 3)) return null;
    return spread(id, surveys[id][last]!, last);
  }
  const all = series[id]!;
  if (now) {
    const last = Object.keys(all).at(-1)!;
    return spread(id, all[last]!, last);
  }
  const year = Number(figure.full && date.startsWith('2021-07') ? '2020' : yearOf(date));
  for (let back = 0; back <= (figure.reach ?? 0); back++) if (all[year - back] !== undefined) return spread(id, all[year - back]!, String(year - back));
  return null;
}

const plain = new Set<Unit>(['%', '% of GDP', 'score 0-1', 'score 0-100', 'rank', 'people']);
function changeOf(unit: Unit, from: Point | null, to: Point | null, inflation?: number): ChangedRow['change'] {
  if (!from || !to) return null;
  const share = plain.has(unit) || from.value <= 0;
  return {
    difference: round(to.value - from.value, unit === 'score 0-1' ? 2 : 3),
    percent: share ? null : round((to.value / from.value - 1) * 100, 1),
    times: share ? null : round(to.value / from.value, 2),
    after_inflation_percent: share || !inflation || !unit.startsWith('TND') ? null : round((to.value / from.value / inflation - 1) * 100, 1),
  };
}

/** How far a claim is from the figure. Percentages may be off by a rounding. */
export function judge(said: number, real: number, percent: boolean): 'right' | 'close' | 'off' {
  const gap = Math.abs(said - real) - 1e-9;
  const within = (share: number, points: number) => gap <= Math.max(Math.abs(real) * share, percent ? points : 0);
  return within(0.05, 0.5) ? 'right' : within(0.15, 1.5) ? 'close' : 'off';
}

const rateShape = z.object({ date: z.string(), rate: z.number().positive() });
/** Today's rates, or those of the day we checked if the site does not answer. */
async function readRates(deps: Deps): Promise<{ live: Now['live']; read: boolean }> {
  const ask = async (code: string): Promise<[number, string]> => {
    const { status, body } = await getJson(deps, 'Frankfurter', new URL(`https://api.frankfurter.dev/v2/rate/${code}/TND?providers=BCT`), 1800);
    if (status !== 200) throw new ToolError(`HTTP ${status}`);
    const { rate, date } = expectShape('Frankfurter', rateShape, body);
    return [round(rate, 3), date];
  };
  try {
    const [dollar, euro] = await Promise.all([ask('USD'), ask('EUR')]);
    return { live: { dollar, euro }, read: true };
  } catch (error) {
    console.error('Frankfurter:', error);
    return { live: { dollar: rates.dollar!.last!, euro: rates.euro!.last! }, read: false };
  }
}

export function registerChanged(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_what_changed',
    {
      title: 'What changed in Tunisia: figures to settle a debate',
      description:
        'Compare Tunisia between two dates with sourced figures, or check a number someone claimed: 7 November 1987, 14 January 2011 (the revolution), 23 October 2019, March 2020, 25 July 2021, today, or any year from 1985. ' +
        'About 30 products at official shop prices (bread, milk, meat, coffee, petrol) with the minutes of minimum-wage work they cost, plus inflation, the dinar, wages, jobs, growth, debt, visitors, democracy, press freedom and corruption (counts, surveys of Tunisians and expert scores, with who pays for them), turnout, health and schooling. ' +
        'For questions like "9addech kén l7am 9bal ethawra?", "هل كان اليورو بـ1.5 دينار سنة 2010؟" or "Is life more expensive than before 25 July?". ' +
        'It says what changed, never why or thanks to whom. Do not take a side.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ about, from, to, said, said_is }) => {
      const now = tunisNow(deps.now());
      const today = now.date;
      const start = from === 'today' ? today : from;
      const end = to === 'today' || (to.slice(0, 4) >= '2026' && to <= today) ? today : to; // no whole year after 2025 yet
      if (start >= end) throw new ToolError('`from` must be before `to`.');
      if (end > today) throw new ToolError(`${end} is in the future. This tool only knows the past.`);
      if (start < '1985') throw new ToolError('The figures start in 1985. Say so; do not estimate older ones.');
      const single = about in figures || isPrice(about);
      if (said !== undefined && !single) throw new ToolError('To check a number, put the one figure or product it is about in `about`.');

      const ids = about === 'overview' ? overview : about === 'prices' ? Object.keys(items) : single ? [about] : Object.keys(figures).filter((id) => figures[id]!.topic === about);
      const needRates = ids.includes('euro') || ids.includes('dollar');
      const { live, read: fresh } = needRates ? await readRates(deps) : { live: {}, read: true };
      const known: Now = { today, live };
      const at = (id: string, date: string) => valueAt(id, date, known);
      const inflation = (a: string, b: string) => {
        const [one, two] = [pricesAt(a, today), pricesAt(b, today)];
        return one && two ? two / one : undefined;
      };
      const priceTo = (id: string, date: string) => (isPrice(id) && items[id].average && date === today ? '2025' : date);

      const rows = ids.map((id): ChangedRow => {
        const price = isPrice(id);
        const { name, note } = price ? items[id] : figures[id]!;
        const unit: Unit = price ? 'TND' : figures[id]!.unit;
        const source = price ? ins : figures[id]!.source;
        const [a, b] = [at(id, start), at(id, end)];
        const all = spots.map((spot) => {
          const found = at(id, spot === 'today' ? today : spot);
          return found && { date: spot, ...found };
        });
        const who = figures[id]?.who && publishers[figures[id].who];
        const dinars = price || id === 'minimum_wage';
        const latest = price ? undefined : figures[id]!.latest;
        return {
          id, topic: price ? 'prices' : figures[id]!.topic, name: name[0], name_fr: name[1], name_ar: name[2], unit,
          from: a, to: b,
          change: changeOf(unit, a, b, dinars ? inflation(start, priceTo(id, end)) : undefined),
          reading: price ? null : read(id, a, b),
          first_known: a || price || !figures[id]!.kind ? null : oldest(id, b),
          kind: figures[id]?.kind ?? null,
          who: who?.[0] ?? null, who_fr: who?.[1] ?? null, who_ar: who?.[2] ?? null,
          every_date: all,
          minutes_of_work: price ? all.map((one) => (one ? round((one.value / hourly(one.of.length === 4 ? `${one.of}-${one.of === '1987' ? '11-07' : '07-01'}` : one.of)!) * 60, 0) : null)) : null,
          latest: latest ? { value: latest[0], of: latest[1] } : null,
          note: note?.[0] ?? null, note_fr: note?.[1] ?? null, note_ar: note?.[2] ?? null,
          source: price && a?.of === '1987' ? { name: `${ins[0]}; for 1987 the ${official[0]}`, url: ins[1] } : { name: source[0], url: source[1] },
        };
      });

      const one = rows[0]!;
      let every_year: Point[] | null = null;
      let other_starts: ChangedAnswer['other_starts'] = null;
      if (single) {
        const list = isPrice(about) ? years.map((of, n) => ({ value: history.prices[about].years[n]! / 1000, of }))
          : about.startsWith('minimum_wage') ? Array.from({ length: Number(today.slice(0, 4)) - 1985 }, (_, n) => at(about, String(1985 + n))).filter((found) => found !== null)
          : Object.entries(surveys[about] ?? series[about]!).map(([of, value]) => spread(about, value, of));
        every_year = list;
        if (!isPrice(about) && one.to) {
          const base = Number(one.from?.of.slice(0, 4) ?? yearOf(start));
          other_starts = [-2, -1, 1, 2].flatMap((step) => {
            const found = list.find(({ of }) => of.slice(0, 4) === String(base + step));
            const change = found && found.of < one.to!.of.slice(0, 4) ? changeOf(one.unit as Unit, found, one.to) : null;
            return change ? [{ from: String(base + step), difference: change.difference, percent: change.percent }] : [];
          });
        }
      }

      let check: ChangedAnswer['check'] = null;
      if (said !== undefined) {
        const share = plain.has(one.unit as Unit);
        const real = said_is === 'at_from' ? one.from?.value : said_is === 'at_to' ? one.to?.value : said_is === 'times' ? one.change?.times : (one.change?.percent ?? (share ? one.change?.difference : undefined));
        const of = said_is === 'at_from' ? one.from?.of : said_is === 'at_to' ? one.to?.of : one.from && one.to && `${one.from.of} → ${one.to.of}`;
        const level = said_is === 'at_from' || said_is === 'at_to';
        const verdict = real === undefined || real === null ? 'no_figure' : judge(said, real, said_is === 'percent_change' || one.unit.startsWith('%'));
        check = {
          said, said_is, real: real ?? null, of: of || null, verdict,
          fits_years: level && (verdict === 'off' || verdict === 'no_figure') ? (every_year ?? []).filter(({ value }) => Math.abs(value - said) <= Math.abs(value) * 0.03).map(({ of: year }) => year).slice(0, 5) : [],
        };
      }

      const [y1, y2] = [yearOf(start), yearOf(end)];
      const notes = [
        'Never say that an event or a person caused a change: these figures only show what came after what. Give what rose and what fell, and use neutral names: 25 July 2021 is called different things by supporters and critics, so just say the date.',
        'Most figures are for a whole year. A date in January stands for the year before, any other date for its own year (for yearly scores of democracy, press freedom and corruption, 25 July 2021 stands for 2020). Always say the year in `of`.',
      ];
      if (rows.some(({ kind }) => kind)) {
        notes.push('Democracy, press freedom and corruption cannot be measured directly. Give several kinds of evidence, not one score: what was counted, what Tunisians answer, what experts think. Name the publisher each time and say who pays for it (`who`), so people can judge for themselves.');
        notes.push('Say clearly where the sources disagree. `reading` is the direction on the publisher’s own scale; when it is unclear, do not call it a rise or a fall. World Bank scores already include some of the others, so do not count them as extra proof.');
      }
      if ([y1, y2].some((year) => year === '2020' || year === '2021')) notes.push('2020 and 2021 are the Covid years. Starting from them makes almost everything after look better than starting from 2019. Say so.');
      if (y1 === '2010') notes.push('2010 is the last full year before 14 January 2011. Official figures of that time could not be freely checked by journalists or researchers.');
      if (y1 < '1990') notes.push('Few figures reach back to 1987. A missing one is unknown, not zero.');
      if (rows.some(({ topic }) => topic === 'prices')) notes.push('Prices are the averages INS found in shops in Tunis. Other towns can differ. We keep 1987 (official prices), 2010, 2019, 2020, 2021 and now, not the years between. Subsidised goods can be cheap and still hard to find, and quality or size can change.');
      if (rows.some(({ change }) => change?.after_inflation_percent !== null && change)) notes.push('A higher price alone does not mean people are poorer: compare it with wages and with the general rise of prices.');
      if (!fresh) notes.push(`Today’s exchange rate could not be read, so it is the one of ${rates.euro!.last![1]}.`);
      if (today > '2027-06-30') notes.push(`The figures were last checked on ${checked}: newer ones exist. Say so.`);

      const structuredContent: ChangedAnswer = {
        asked_at: `${today}T${String(Math.floor(now.minutes / 60)).padStart(2, '0')}:${String(now.minutes % 60).padStart(2, '0')}`,
        about,
        from: { date: start, what: moments.find(({ date }) => date === start)?.what ?? null },
        to: { date: end === today ? 'today' : end, what: moments.find(({ date }) => date === end)?.what ?? null },
        dates: spots, rows, check, every_year, other_starts,
        also: world.filter(({ date }) => date > y1 && date <= y2),
        source: { name: 'INS, World Bank, IMF, Banque Centrale de Tunisie and others: see each row', url: 'https://www.ins.tn/', licence: 'World Bank and Our World in Data: CC BY 4.0. The others are public figures, quoted with their source' },
        freshness: 'published',
        notes,
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
