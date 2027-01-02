import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { daysBetween, type Deps, provenance, ToolError, tunisNow } from '../core.ts';
import { languages } from './paperwork.ts';
import { payslip, round } from './salary.ts';

// Read in full: the finance law for 2027 (n° 2026-22 of 10 December 2026, JORT n° 118 of 11 December 2026, 100 articles),
// next to an accountants' note that puts the old rule beside each new one. To update: look for the decrees marked needs_decree.
const checked = '2027-01-02';
const pages = {
  law: { name: 'Finance law for 2027, full text (Arabic)', url: 'https://www.lapresse.tn/wp-content/uploads/2026/12/Journal-Arabe-1182026.pdf' },
  note: { name: 'InFirst Auditors, old and new rules side by side', url: 'https://www.infirst.tn/pdf/2026/12/Commentaire-LF-2027-InFirst.pdf' },
  pay: { name: 'La Presse, pay and pensions in January 2027', url: 'https://www.lapresse.tn/2026/12/06/smig-salaires-retraites-ce-qui-changera-en-janvier-2027/' },
  raise: { name: 'La Presse, a professor of labour law on the raises', url: 'https://www.lapresse.tn/2027/01/01/tunisie-les-augmentations-des-salaires-et-des-pensions-seront-appliquees-automatiquement-des-janvier-2027/' },
  law2026: { name: 'InFirst Auditors on the finance law for 2026', url: 'https://www.infirst.tn/wp-content/uploads/2025/12/Commentaire-LF-2026-InFirst-V2.pdf' },
  car: { name: 'La Presse, the family car', url: 'https://www.lapresse.tn/2026/12/30/voiture-pour-chaque-famille-la-mesure-prevue-dans-la-loi-de-finances-2027-sera-appliquee/' },
  fuel: { name: 'La Presse, fuel prices in 2027', url: 'https://www.lapresse.tn/2026/11/18/carburants-pas-de-hausse-des-prix-prevue-en-tunisie-en-2027/' },
  draft: { name: 'Webdo, on the first draft of the law', url: 'https://www.webdo.tn/fr/actualite/national/plf-2027-le-prix-dune-biere-pourrait-augmenter-dun-dinar/405621/' },
} as const;

export const people = ['everyone', 'employee', 'retired', 'freelancer', 'shop_owner', 'new_business', 'farmer', 'car_buyer', 'home_buyer', 'solar', 'abroad', 'disabled', 'state_temp'] as const;
type Person = (typeof people)[number];
export const statuses = ['in_force', 'needs_decree', 'later'] as const;
type Text = readonly [en: string, fr: string, ar: string];
interface Change {
  id: string; for: readonly Person[]; status?: (typeof statuses)[number]; title: Text; before: Text | null; after: Text;
  todo?: Text; deadline?: string; articles?: string; page?: keyof typeof pages;
}

const none: Text = ['Did not exist.', 'N’existait pas.', 'لم يكن موجودًا.'];
const changes: Change[] = [
  {
    id: 'solidarity', for: ['employee', 'retired'], page: 'law2026', articles: 'LF 2026, 87',
    title: ['Solidarity contribution (CSS) doubles', 'La contribution de solidarité (CSS) double', 'المساهمة الاجتماعية التضامنية تتضاعف'],
    before: ['0.5% of taxable income, a temporary cut.', '0,5 % du revenu imposable, une baisse provisoire.', '0.5% من الدخل الخاضع للضريبة، وهو تخفيض وقتي.'],
    after: ['1% again, from the January pay. None up to 5,000 dinars of taxable income a year.', 'De nouveau 1 %, dès la paie de janvier. Rien jusqu’à 5 000 dinars de revenu imposable par an.', '1% من جديد، بداية من أجر جانفي. لا شيء إلى حد 5000 دينار من الدخل السنوي الخاضع للضريبة.'],
  },
  {
    id: 'private_pay', for: ['employee'], page: 'raise',
    title: ['Private pay goes up', 'Les salaires du privé augmentent', 'زيادة أجور القطاع الخاص'],
    before: null,
    after: ['With a collective agreement: +5% on the base pay, transport and attendance allowances. Without one and above the minimum wage: 48, 55 or 73 dinars a month by category.', 'Avec une convention collective : +5 % sur le salaire de base, les primes de transport et de présence. Sans convention et au-dessus du SMIG : 48, 55 ou 73 dinars par mois selon la catégorie.', 'مع اتفاقية مشتركة: +5% على الأجر الأساسي ومنحتي النقل والحضور. دون اتفاقية وفوق الأجر الأدنى: 48 أو 55 أو 73 دينارًا في الشهر حسب الصنف.'],
    todo: ['Compare the base pay on your December and January payslips.', 'Comparez le salaire de base de vos fiches de décembre et de janvier.', 'قارن الأجر الأساسي في بطاقتي ديسمبر وجانفي.'],
  },
  {
    id: 'public_pay', for: ['employee'], page: 'pay',
    title: ['Public pay goes up', 'Les salaires du public augmentent', 'زيادة أجور القطاع العمومي'],
    before: null,
    after: ['90, 105 or 120 dinars more a month, gross, by category. Less reaches the bank after tax and contributions.', '90, 105 ou 120 dinars bruts de plus par mois, selon la catégorie. Après impôt et cotisations, il en arrive moins sur le compte.', 'زيادة 90 أو 105 أو 120 دينارًا خامًا في الشهر حسب الصنف. يصل أقل من ذلك بعد الضريبة والمساهمات.'],
  },
  {
    id: 'minimum_wage', for: ['employee', 'farmer'], page: 'pay',
    title: ['Minimum wages', 'Salaires minimums', 'الأجور الدنيا'],
    before: ['554.736 dinars a month (48 h), 470.251 (40 h), 21.336 a day on a farm.', '554,736 dinars par mois (48 h), 470,251 (40 h), 21,336 par jour à la ferme.', '554.736 دينارًا في الشهر (48 س)، 470.251 (40 س)، 21.336 في اليوم في الفلاحة.'],
    after: ['582.400 dinars (48 h), 493.304 (40 h), 22.400 a day on a farm.', '582,400 dinars (48 h), 493,304 (40 h), 22,400 par jour à la ferme.', '582.400 دينارًا (48 س)، 493.304 (40 س)، 22.400 في اليوم في الفلاحة.'],
  },
  {
    id: 'pension_tax', for: ['retired'], page: 'law2026', articles: 'LF 2026, 56',
    title: ['Less of a pension is taxed', 'Une plus petite part de la pension est imposée', 'جزء أقل من الجراية يخضع للضريبة'],
    before: ['25% of the pension was left out of the tax.', '25 % de la pension échappait à l’impôt.', '25% من الجراية كانت خارج الضريبة.'],
    after: ['30% in 2027, then 40% in 2028 and 50% in 2029.', '30 % en 2027, puis 40 % en 2028 et 50 % en 2029.', '30% في 2027، ثم 40% في 2028 و50% في 2029.'],
  },
  {
    id: 'pension_raise', for: ['retired'], page: 'raise',
    title: ['Pensions go up', 'Les pensions augmentent', 'زيادة الجرايات'],
    before: null,
    after: ['CNSS: tied to the 5% raise of the minimum wage. CNRPS: follows the raise of people still working, and your own pension rate. We found no official amount.', 'CNSS : liée à la hausse de 5 % du SMIG. CNRPS : suit la hausse des actifs et votre taux de pension. Nous n’avons trouvé aucun montant officiel.', 'الصندوق الوطني للضمان الاجتماعي: مرتبطة بزيادة 5% في الأجر الأدنى. صندوق التقاعد: تتبع زيادة المباشرين ونسبة جرايتك. لم نجد مبلغًا رسميًا.'],
  },
  {
    id: 'freelancer_withholding', for: ['freelancer'], articles: '24',
    title: ['Auto-entrepreneur: clients no longer keep back tax', 'Auto-entrepreneur : plus de retenue à la source', 'المبادر الذاتي: لا خصم من المورد'],
    before: ['A client did not keep back tax only if you showed a certificate.', 'Le client ne retenait rien seulement si vous montriez une attestation.', 'لا يخصم الحريف الضريبة إلا إذا قدمت شهادة.'],
    after: ['No tax kept back on what you are paid from 1 January 2027. This is for the auto-entrepreneur status, not for every freelancer.', 'Aucune retenue sur ce qui vous est payé à partir du 1er janvier 2027. Cela vaut pour le statut d’auto-entrepreneur, pas pour tous les indépendants.', 'لا خصم على ما يُدفع لك بداية من 1 جانفي 2027. يخص هذا نظام المبادر الذاتي لا كل المستقلين.'],
  },
  {
    id: 'professional_vat', for: ['everyone', 'freelancer'], articles: '66',
    title: ['Lawyers, notaries and bailiffs: lower VAT', 'Avocats, notaires, huissiers : TVA plus basse', 'المحامون والعدول: أداء أقل'],
    before: ['19% VAT, court experts too.', 'TVA de 19 %, experts judiciaires compris.', 'أداء 19%، بما فيه الخبراء العدليون.'],
    after: ['7% VAT. Ask for a bill that shows it.', 'TVA de 7 %. Demandez une facture qui la montre.', 'أداء 7%. اطلب فاتورة تبيّنه.'],
  },
  {
    id: 'phone_stamp', for: ['everyone', 'abroad'], articles: '78',
    title: ['20 dinars to register a second phone', '20 dinars pour enregistrer un deuxième téléphone', '20 دينارًا لتسجيل هاتف ثانٍ'],
    before: ['No stamp on registration (Sajalni).', 'Pas de timbre à l’enregistrement (Sajalni).', 'لا طابع عند التسجيل (سجلني).'],
    after: ['The first registration stays free of it. Each one after that costs 20 dinars.', 'Le premier enregistrement reste sans timbre. Chacun des suivants coûte 20 dinars.', 'التسجيل الأول دون طابع. كل تسجيل بعده بـ20 دينارًا.'],
  },
  {
    id: 'recharge', for: ['everyone'], articles: '78',
    title: ['Phone recharges: the extra 0.100 dinar ends', 'Recharges : fin des 0,100 dinar en plus', 'شحن الهاتف: إلغاء 0.100 دينار الإضافية'],
    before: ['0.100 dinar more on each recharge of 5 dinars or over.', '0,100 dinar de plus sur chaque recharge de 5 dinars ou plus.', '0.100 دينار إضافية على كل شحن بـ5 دنانير أو أكثر.'],
    after: ['Ended.', 'Supprimé.', 'أُلغيت.'],
  },
  {
    id: 'phone_duty', for: ['everyone'], articles: '79',
    title: ['Smartphones: lower customs duty', 'Smartphones : droits de douane plus bas', 'الهواتف الذكية: معلوم ديواني أقل'],
    before: ['Sources disagree on the old rate: 20% for the accountants, 37% for the minister as quoted by the press.', 'Les sources divergent sur l’ancien taux : 20 % selon les comptables, 37 % selon le ministre cité par la presse.', 'تختلف المصادر حول النسبة القديمة: 20% حسب المحاسبين، و37% حسب الوزير كما نقلت الصحافة.'],
    after: ['10%. It is paid by the importer: a lower price in the shop is possible, not promised.', '10 %. C’est l’importateur qui paie : une baisse en magasin est possible, pas promise.', '10%. يدفعه المورّد: انخفاض السعر في المحل ممكن وليس مضمونًا.'],
  },
  {
    id: 'alcohol', for: ['everyone'], articles: '25',
    title: ['More tax on beer, wine and spirits', 'Plus de taxe sur la bière, le vin et les alcools', 'ضريبة أعلى على الجعة والنبيذ والكحول'],
    before: ['Beer 0.024 dinar a centilitre, wine 2.4 dinars a litre, spirits 100%.', 'Bière 0,024 dinar le centilitre, vin 2,4 dinars le litre, alcools forts 100 %.', 'الجعة 0.024 دينار للصنتيلتر، النبيذ 2.4 دينار للتر، الكحول القوية 100%.'],
    after: ['Beer 0.030, wine 3 dinars, spirits 150%. For 25 cl of beer that is 0.150 dinar more tax, before VAT.', 'Bière 0,030, vin 3 dinars, alcools forts 150 %. Pour 25 cl de bière : 0,150 dinar de taxe en plus, avant TVA.', 'الجعة 0.030، النبيذ 3 دنانير، الكحول القوية 150%. أي 0.150 دينار إضافية على 25 صل من الجعة، قبل الأداء على القيمة المضافة.'],
  },
  {
    id: 'insurance', for: ['everyone', 'shop_owner'], articles: '34',
    title: ['Insurance: a fixed sum on each contract', 'Assurance : une somme fixe par contrat', 'التأمين: مبلغ ثابت على كل عقد'],
    before: ['3 dinars on each insurance certificate.', '3 dinars par attestation d’assurance.', '3 دنانير على كل شهادة تأمين.'],
    after: ['Once a year: 3 dinars for a person, 30 for a company, 3 for each member of a group contract.', 'Une fois par an : 3 dinars pour une personne, 30 pour une société, 3 par adhérent d’un contrat de groupe.', 'مرة في السنة: 3 دنانير للشخص، 30 للشركة، 3 عن كل منخرط في عقد جماعي.'],
  },
  {
    id: 'road_victims', for: ['everyone'], articles: '35',
    title: ['Hurt by a driver unknown or not insured: three years to ask', 'Blessé par un conducteur inconnu ou sans assurance : trois ans pour demander', 'متضرر من سائق مجهول أو دون تأمين: ثلاث سنوات للطلب'],
    before: ['This time limit was not in the law.', 'Ce délai n’était pas dans la loi.', 'لم يكن هذا الأجل في القانون.'],
    after: ['Write to the guarantee fund for road victims within three years of learning that it must pay, or the right is lost.', 'Écrivez au compte de garantie des victimes dans les trois ans après avoir su que c’est à lui de payer, sinon le droit est perdu.', 'راسل حساب ضمان ضحايا حوادث المرور خلال ثلاث سنوات من علمك بأنه المعني بالدفع، وإلا سقط الحق.'],
    todo: ['Use a registered letter with a receipt, or anything that leaves a written trace.', 'Par lettre recommandée avec accusé de réception, ou tout moyen qui laisse une trace écrite.', 'برسالة مضمونة الوصول مع الإعلام بالبلوغ أو بأي وسيلة تترك أثرًا كتابيًا.'],
  },
  {
    id: 'games', for: ['everyone'], articles: '25',
    title: ['Games and contests by phone or SMS', 'Jeux et concours par téléphone ou SMS', 'الألعاب والمسابقات بالهاتف أو الإرساليات'],
    before: ['40% tax.', 'Taxe de 40 %.', 'معلوم 40%.'], after: ['60% tax.', 'Taxe de 60 %.', 'معلوم 60%.'],
  },
  {
    id: 'home_duty', for: ['home_buyer', 'abroad'], articles: '31',
    title: ['First home: lower registration duty', 'Premier logement : droits d’enregistrement plus bas', 'المسكن الأول: معلوم تسجيل أقل'],
    before: ['5% of the price, whatever the size.', '5 % du prix, quelle que soit la surface.', '5% من الثمن مهما كانت المساحة.'],
    after: ['1% for the first 120 m², 2% from there to 300 m², 3% to 600 m², 5% beyond. Once in a life. The 1% for the land registry stays.', '1 % pour les 120 premiers m², 2 % de là à 300 m², 3 % jusqu’à 600 m², 5 % au-delà. Une seule fois par acheteur. Le 1 % de la conservation foncière reste.', '1% لأول 120 م²، 2% من ذلك إلى 300 م²، 3% إلى 600 م²، 5% فوقها. مرة واحدة لكل مشترٍ. ويبقى 1% للملكية العقارية.'],
    todo: ['Before you sign, ask the tax office to confirm three points the accountants read in the law: no extra duty over 500,000 dinars, nothing for somebody who already had a home, and the yard counted in the size.', 'Avant de signer, faites confirmer par le bureau des impôts trois points lus par les comptables : pas de droit complémentaire au-delà de 500 000 dinars, rien pour qui avait déjà un logement, et la cour comptée dans la surface.', 'قبل الإمضاء، اطلب من القباضة تأكيد ثلاث نقاط حسب قراءة المحاسبين: لا معلوم تكميلي فوق 500 ألف دينار، لا امتياز لمن كان يملك مسكنًا، واحتساب الفناء في المساحة.'],
  },
  {
    id: 'solar_tax', for: ['solar', 'home_buyer'], articles: '54',
    title: ['Solar panels or a battery at home: less income tax', 'Panneaux solaires ou batterie chez soi : moins d’impôt', 'ألواح شمسية أو بطارية في البيت: ضريبة أقل'],
    before: none,
    after: ['Take the cost off your taxable income, up to 10,000 dinars. The tax saved is at most 1,000 dinars for the panels and 1,000 for the battery.', 'Le coût se déduit du revenu imposable, jusqu’à 10 000 dinars. L’économie d’impôt est d’au plus 1 000 dinars pour les panneaux et 1 000 pour la batterie.', 'تُطرح الكلفة من الدخل الخاضع للضريبة إلى حد 10000 دينار. أقصى توفير في الضريبة 1000 دينار للألواح و1000 للبطارية.'],
    todo: ['Use an installer approved by ANME, follow STEG’s rules, keep every paper. Sold or taken down within 5 years: you give the tax back.', 'Prenez un installateur agréé par l’ANME, suivez les règles de la STEG, gardez tous les papiers. Vendu ou démonté avant 5 ans : il faut rendre l’impôt.', 'اختر مركّبًا معتمدًا من وكالة التحكم في الطاقة، واتبع شروط الستاغ، واحتفظ بكل الوثائق. عند البيع أو التفكيك قبل 5 سنوات تُرجع الضريبة.'],
  },
  {
    id: 'solar_duty', for: ['solar'], articles: '52',
    title: ['Solar panels: lower duty and VAT', 'Panneaux solaires : douane et TVA plus basses', 'الألواح الشمسية: معاليم أقل'],
    before: ['30% customs duty, 19% VAT.', '30 % de droits de douane, 19 % de TVA.', '30% معلوم ديواني، 19% أداء.'],
    after: ['10% customs duty, 7% VAT. Ask several installers: nobody promised lower prices.', '10 % de droits de douane, 7 % de TVA. Demandez plusieurs devis : personne n’a promis de baisse.', '10% معلوم ديواني، 7% أداء. اطلب عدة عروض: لم يعد أحد بأسعار أقل.'],
  },
  {
    id: 'family_car', for: ['car_buyer'], status: 'needs_decree', articles: '37', page: 'car',
    title: ['New car for a family without one', 'Voiture neuve pour une famille sans voiture', 'سيارة جديدة لعائلة دون سيارة'],
    before: ['The 2026 law allowed new or used cars up to 8 years old, also bought abroad. It was never applied.', 'La loi de 2026 permettait le neuf ou l’occasion jusqu’à 8 ans, même acheté à l’étranger. Elle n’a jamais été appliquée.', 'سمح قانون 2026 بالجديد أو المستعمل إلى 8 سنوات، حتى من الخارج. لم يُطبق أبدًا.'],
    after: ['A new car bought in Tunisia, petrol up to 1,300 cc or diesel up to 1,500 cc: 10% consumption duty and 7% VAT. Net income up to 10 minimum wages for one person (about 5,824 dinars a month), 14 for a couple (about 8,154). Once, and no resale for 5 years.', 'Une voiture neuve achetée en Tunisie, essence jusqu’à 1 300 cm³ ou diesel jusqu’à 1 500 : 10 % de droit de consommation et 7 % de TVA. Revenu net jusqu’à 10 SMIG pour une personne (environ 5 824 dinars par mois), 14 pour un couple (environ 8 154). Une seule fois, sans revente pendant 5 ans.', 'سيارة جديدة مشتراة في تونس، بنزين إلى 1300 صم³ أو ديزل إلى 1500: 10% معلوم استهلاك و7% أداء. دخل صافٍ إلى 10 مرات الأجر الأدنى لشخص واحد (نحو 5824 دينارًا في الشهر) و14 مرة لزوجين (نحو 8154). مرة واحدة، دون بيع لمدة 5 سنوات.'],
    todo: ['Wait: the decree that says how to apply was not found. Pay nobody who promises you a place.', 'Attendez : le décret qui dit comment demander n’a pas été trouvé. Ne payez personne qui vous promet une place.', 'انتظر: لم نجد الأمر الذي يوضح كيفية الطلب. لا تدفع لأي شخص يعدك بمكان.'],
  },
  {
    id: 'startup_tax', for: ['new_business'], articles: '23',
    title: ['New business: four years without tax on profit', 'Nouvelle entreprise : quatre ans sans impôt sur les bénéfices', 'مؤسسة جديدة: أربع سنوات دون ضريبة على الأرباح'],
    before: null,
    after: ['For those created and declared from 2027 to 2030. Not for shops and trade, cafés and restaurants eaten on the spot, finance, telecoms, mining, property development, or energy other than renewable.', 'Pour celles créées et déclarées de 2027 à 2030. Pas pour le commerce, la consommation sur place, la finance, les télécoms, les mines, la promotion immobilière ni l’énergie hors renouvelable.', 'للمؤسسات المحدثة والمصرح بها من 2027 إلى 2030. لا يشمل التجارة والاستهلاك على عين المكان والمالية والاتصالات والمناجم والبعث العقاري والطاقة غير المتجددة.'],
    todo: ['Ask an accountant first if your activity is in or out.', 'Demandez d’abord à un comptable si votre activité y a droit.', 'اسأل محاسبًا أولًا إن كان نشاطك معنيًا.'],
  },
  {
    id: 'startup_social', for: ['new_business'], status: 'needs_decree', articles: '14',
    title: ['Small new firms: help with social security', 'Petites entreprises nouvelles : aide aux cotisations', 'المؤسسات الصغرى الجديدة: مساعدة في الضمان الاجتماعي'],
    before: null,
    after: ['The State pays the employer’s share, counted up to the minimum wage: 100%, then 75%, then 50% over three years, for small firms created in 2027. An agreement must still set the details.', 'L’État paie la part patronale, comptée jusqu’au SMIG : 100 %, puis 75 %, puis 50 % sur trois ans, pour les petites entreprises créées en 2027. Une convention doit encore fixer les détails.', 'تتكفل الدولة بمساهمة الأعراف في حدود الأجر الأدنى: 100% ثم 75% ثم 50% على ثلاث سنوات للمؤسسات الصغرى المحدثة في 2027. ما زالت اتفاقية ستضبط التفاصيل.'],
  },
  {
    id: 'small_loans', for: ['new_business', 'freelancer', 'disabled'], status: 'needs_decree', articles: '15, 16, 18, 19, 20',
    title: ['Loans without interest', 'Prêts sans intérêt', 'قروض دون فائدة'],
    before: null,
    after: ['Money is set aside for small projects, among them up to 10,000 dinars for poor or low-income people (2027, paid back in 6 years) and for disabled people (to the end of 2028), plus lines for students and for less developed regions.', 'De l’argent est réservé aux petits projets, dont jusqu’à 10 000 dinars pour les personnes pauvres ou à bas revenu (2027, remboursés en 6 ans) et pour les personnes handicapées (jusqu’à fin 2028), et des lignes pour les étudiants et les régions moins développées.', 'خُصصت أموال للمشاريع الصغرى، منها إلى حد 10000 دينار للفئات الفقيرة ومحدودة الدخل (2027، تُسدد في 6 سنوات) ولذوي الإعاقة (إلى موفى 2028)، وخطوط للطلبة وللجهات الأقل تنمية.'],
    todo: ['Ask at the BTS bank which ones are open.', 'Demandez à la banque BTS lesquels sont ouverts.', 'اسأل البنك التونسي للتضامن عن المفتوح منها.'],
  },
  {
    id: 'tax_amnesty', for: ['shop_owner', 'freelancer', 'new_business'], articles: '82', deadline: '2027-06-30',
    title: ['Old tax debts: penalties dropped', 'Anciennes dettes fiscales : pénalités effacées', 'ديون جبائية قديمة: طرح الخطايا'],
    before: null,
    after: ['Pay, or sign a plan of up to five years and pay its first part, and the penalties go. Administrative fines are cut by half.', 'Payez, ou signez un échéancier de cinq ans au plus et réglez-en la première part : les pénalités tombent. Les amendes administratives sont réduites de moitié.', 'ادفع، أو أمضِ روزنامة لا تتجاوز خمس سنوات وادفع قسطها الأول، فتسقط الخطايا. وتُخفض الخطايا الإدارية إلى النصف.'],
  },
  {
    id: 'late_declarations', for: ['shop_owner', 'freelancer', 'new_business'], articles: '82', deadline: '2027-09-30',
    title: ['Forgotten tax declarations: no penalty', 'Déclarations oubliées : sans pénalité', 'تصاريح جبائية منسية: دون خطايا'],
    before: null,
    after: ['For those that were due before 31 October 2026, if you file them from 1 January to 30 September 2027.', 'Pour celles dues avant le 31 octobre 2026, si vous les déposez du 1er janvier au 30 septembre 2027.', 'للتصاريح المستوجبة قبل 31 أكتوبر 2026 إذا أُودعت من 1 جانفي إلى 30 سبتمبر 2027.'],
  },
  {
    id: 'rne', for: ['shop_owner'], articles: '84', deadline: '2027-06-30',
    title: ['Business register (RNE): late fees dropped', 'Registre des entreprises (RNE) : pénalités effacées', 'السجل الوطني للمؤسسات: طرح خطايا التأخير'],
    before: null,
    after: ['If you put your file in order within six months of 1 January 2027.', 'Si vous régularisez votre dossier dans les six mois après le 1er janvier 2027.', 'إذا سويت ملفك خلال ستة أشهر من 1 جانفي 2027.'],
  },
  {
    id: 'customs_amnesty', for: ['shop_owner', 'abroad'], articles: '83', deadline: '2027-06-19',
    title: ['Customs fines and debts: an arrangement', 'Amendes et dettes de douane : un arrangement', 'خطايا وديون ديوانية: تسوية'],
    before: null,
    after: ['Ask before 20 June 2027 to pay by parts, or before 1 November 2027 to pay in one go before 2028.', 'Demande avant le 20 juin 2027 pour payer par tranches, ou avant le 1er novembre 2027 pour tout payer avant 2028.', 'قدم مطلبًا قبل 20 جوان 2027 للدفع بالتقسيط، أو قبل 1 نوفمبر 2027 للدفع دفعة واحدة قبل 2028.'],
  },
  {
    id: 'e_invoice', for: ['shop_owner'], status: 'later', articles: '69',
    title: ['Electronic invoices: fines put off', 'Facture électronique : sanctions reportées', 'الفوترة الإلكترونية: تأجيل الخطايا'],
    before: null,
    after: ['The fines start on 1 January 2028.', 'Les sanctions commencent le 1er janvier 2028.', 'تبدأ الخطايا في 1 جانفي 2028.'],
  },
  {
    id: 'card_machine', for: ['shop_owner'], articles: '80',
    title: ['Card machines: no duty, no VAT', 'Terminaux de paiement : ni douane ni TVA', 'آلات الدفع بالبطاقة: دون معاليم'],
    before: null,
    after: ['0% customs duty and no VAT when they are imported.', '0 % de droits de douane et pas de TVA à l’importation.', '0% معلوم ديواني ودون أداء عند التوريد.'],
  },
  {
    id: 'online_sellers', for: ['shop_owner', 'freelancer', 'new_business'], articles: '77',
    title: ['Selling online: the delivery firm gives your name to the tax office', 'Vente en ligne : le livreur donne votre nom aux impôts', 'البيع على الإنترنت: شركة التوصيل تعطي اسمك للجباية'],
    before: null,
    after: ['Twice a year, platforms and delivery firms must send the list of sellers, with the tax or identity number and the amounts.', 'Deux fois par an, plateformes et sociétés de livraison doivent envoyer la liste des vendeurs, avec le matricule ou le numéro de carte d’identité et les montants.', 'مرتين في السنة، على المنصات وشركات التوصيل إرسال قائمة البائعين مع المعرف الجبائي أو رقم بطاقة التعريف والمبالغ.'],
    todo: ['If you sell without being declared, ask an accountant about the auto-entrepreneur status.', 'Si vous vendez sans être déclaré, demandez à un comptable le statut d’auto-entrepreneur.', 'إذا كنت تبيع دون تصريح، اسأل محاسبًا عن نظام المبادر الذاتي.'],
  },
  {
    id: 'cattle', for: ['farmer'], status: 'needs_decree', articles: '38',
    title: ['Small cattle farmers: help to buy heifers', 'Petits éleveurs : aide à l’achat de génisses', 'صغار مربي الأبقار: مساعدة لشراء الأراخي'],
    before: null,
    after: ['40 million dinars for 2027 to 2030: a grant and loans whose interest the State pays. The ministers must still set the rate and the conditions.', '40 millions de dinars de 2027 à 2030 : une subvention et des crédits dont l’État paie les intérêts. Les ministres doivent encore fixer le taux et les conditions.', '40 مليون دينار من 2027 إلى 2030: منحة وقروض تتكفل الدولة بفوائدها. ما زال على الوزارتين ضبط النسبة والشروط.'],
  },
  {
    id: 'olive', for: ['farmer'], articles: '40',
    title: ['Olive season loans', 'Crédits pour la campagne des olives', 'قروض موسم الزيتون'],
    before: null,
    after: ['100 million dinars for 2027 to 2030, through the BNA bank.', '100 millions de dinars de 2027 à 2030, par la BNA.', '100 مليون دينار من 2027 إلى 2030 عبر البنك الوطني الفلاحي.'],
  },
  {
    id: 'farm_debts', for: ['farmer'], articles: '85, 87', deadline: '2027-12-30',
    title: ['Farm debts and rent of State land', 'Dettes agricoles et loyers des terres de l’État', 'الديون الفلاحية وكراء الأراضي الدولية'],
    before: null,
    after: ['Ask before 31 December 2027 to have late fees on rent dropped. The plan for bad farm debts is also open to the end of 2027.', 'Demande avant le 31 décembre 2027 pour effacer les pénalités de loyer. Le plan pour les dettes agricoles impayées court aussi jusqu’à fin 2027.', 'قدم مطلبًا قبل 31 ديسمبر 2027 لطرح خطايا التأخير على الكراء. كما يتواصل برنامج الديون الفلاحية المتعثرة إلى موفى 2027.'],
  },
  {
    id: 'disabled_jobs', for: ['disabled'], status: 'needs_decree', articles: '36',
    title: ['3% of public jobs for disabled graduates', '3 % des emplois publics pour les diplômés handicapés', '3% من الانتدابات العمومية لأصحاب الشهادات من ذوي الإعاقة'],
    before: null,
    after: ['3% of each year’s public recruitment. The law asks for a decree within three months.', '3 % des recrutements publics de l’année. La loi demande un décret dans les trois mois.', '3% من الانتدابات العمومية السنوية. يطلب القانون أمرًا خلال ثلاثة أشهر.'],
  },
  {
    id: 'state_temp', for: ['state_temp'], status: 'needs_decree', articles: '88–95',
    title: ['Temporary workers of the State', 'Travailleurs précaires de l’État', 'الأعوان الوقتيون لدى الدولة'],
    before: null,
    after: ['The law opens a way to a stable post for several groups: building-site workers, towns, culture, youth and sport, adult education, ISET teachers, the gene bank. Each has its own number of years.', 'La loi ouvre une voie vers un poste stable à plusieurs groupes : chantiers, communes, culture, jeunesse et sport, éducation des adultes, enseignants des ISET, banque de gènes. Chacun a son nombre d’années.', 'يفتح القانون طريقًا إلى وضعية قارة لعدة أصناف: عمال الحضائر، البلديات، الثقافة، الشباب والرياضة، تعليم الكبار، مدرسو المعاهد العليا للدراسات التكنولوجية، بنك الجينات. لكل صنف عدد سنوات.'],
    todo: ['Read your own article, gather proof of your years, and wait for the decree.', 'Lisez l’article qui vous concerne, réunissez les preuves de vos années, et attendez le décret.', 'اقرأ الفصل الذي يخصك، واجمع ما يثبت سنوات عملك، وانتظر الأمر.'],
  },
  {
    id: 'water_price', for: ['everyone'], articles: '98',
    title: ['Bottled water: firms pay more for the spring', 'Eau en bouteille : la source coûte plus cher aux sociétés', 'المياه المعلبة: الشركات تدفع أكثر مقابل المورد'],
    before: ['0.100 dinar a m³.', '0,100 dinar le m³.', '0.100 دينار للمتر المكعب.'],
    after: ['10 dinars a m³ in 2027, which is 0.015 dinar for a 1.5-litre bottle. Then 15 and 20. The law says the State keeps the price for buyers.', '10 dinars le m³ en 2027, soit 0,015 dinar par bouteille de 1,5 litre. Puis 15 et 20. La loi dit que l’État maintient le prix pour l’acheteur.', '10 دنانير للمتر المكعب في 2027، أي 0.015 دينار لقارورة 1.5 لتر. ثم 15 و20. وينص القانون على أن الدولة تحافظ على السعر للمستهلك.'],
  },
];
export const changeIds = changes.map(({ id }) => id);

const same: { id: string; for: readonly Person[]; text: Text; page?: keyof typeof pages }[] = [
  { id: 'travel_tax', for: ['everyone', 'abroad'], page: 'draft', text: ['The tax to leave Tunisia stays 60 dinars. The first draft had 80; the final law does not.', 'La taxe de voyage reste à 60 dinars. Le premier projet disait 80 ; la loi finale, non.', 'يبقى معلوم السفر 60 دينارًا. كان في المشروع الأول 80، وليس في القانون النهائي.'] },
  { id: 'tax_bands', for: ['employee', 'retired', 'freelancer'], text: ['The income tax bands are the same as in 2026.', 'Les tranches de l’impôt sur le revenu sont les mêmes qu’en 2026.', 'شرائح الضريبة على الدخل هي نفسها كما في 2026.'] },
  { id: 'fuel', for: ['everyone', 'car_buyer'], page: 'fuel', text: ['Fuel: in November 2026 the head of Agil said that no rise is planned for 2027. That is a statement, not a rule.', 'Carburant : en novembre 2026, le patron d’Agil a dit qu’aucune hausse n’est prévue en 2027. C’est une déclaration, pas une règle.', 'المحروقات: في نوفمبر 2026 قال مدير عجيل إنه لا زيادة مبرمجة في 2027. هذا تصريح وليس قاعدة.'] },
  { id: 'abroad', for: ['abroad'], text: ['We found no article in this law that changes the 5,000 dinars of presents or the car and furniture rules (FCR) of Tunisians abroad.', 'Nous n’avons trouvé aucun article qui change les 5 000 dinars de cadeaux ni les règles voiture et meubles (FCR) des Tunisiens à l’étranger.', 'لم نجد في هذا القانون فصلًا يغيّر 5000 دينار من الهدايا أو قواعد السيارة والأثاث (FCR) للتونسيين بالخارج.'] },
];

const amount = (what: string) => z.number().min(0).max(100_000_000).optional().describe(what);
export const input = z.strictObject({
  who: z.enum(people).describe('Who asks. everyone: things any buyer or citizen meets. freelancer: auto-entrepreneur or self-employed. shop_owner: any shop or company that already runs. solar: wants solar panels or a battery at home. state_temp: temporary worker of the State or a town. Call again for a second one'),
  gross_monthly: amount('employee or solar: gross monthly pay in dinars, 12 payments'),
  pension_monthly: amount('retired: gross monthly pension in dinars'),
  home_price: amount('home_buyer: price in dinars'),
  home_size: z.number().positive().max(100_000).optional().describe('home_buyer: size in m², yard included'),
  solar_cost: amount('solar: cost of the panels in dinars'),
  battery_cost: amount('solar: cost of the home battery in dinars'),
  language: z.enum(languages).default('en').describe('Language of the answer. Use ar for someone who writes in Derja or Arabizi'),
});
type Ask = z.infer<typeof input>;

const item = z.object({
  id: z.string(), title: z.string(), status: z.enum(statuses).describe('needs_decree: in the law, but nobody can ask for it until a decree, order or agreement says how. later: starts after 2027 begins'),
  before: z.string().nullable().describe('null: the old rule was not checked, or it is a new measure'), after: z.string(), todo: z.string().nullable(),
  deadline: z.string().nullable().describe('Last day'), days_left: z.number().nullable().describe('From today. Below 0: too late'),
  articles: z.string().nullable().describe('Of the finance law for 2027, unless it says LF 2026. null: set by decree, not by this law'),
  source_name: z.string(), source_url: z.string(),
});
const output = z.object({
  who: z.enum(people),
  started: z.boolean().describe('false: 1 January 2027 is still ahead'),
  yours: z.object({
    what: z.enum(['net_pay', 'net_pension', 'home_duty', 'solar_saving']),
    before: z.number().nullable(), after: z.number(), difference: z.number().describe('Dinars. Above 0: more for the user'), per: z.enum(['month', 'once']),
  }).nullable().describe('Counted from the figures given. null: none given'),
  changes: z.array(item),
  for_everyone: z.array(item).describe('What touches anybody. Empty when who is everyone'),
  unchanged: z.array(z.object({ id: z.string(), text: z.string(), source_url: z.string() })).describe('What did not change, often after a rumour or a draft that said so'),
  checked_on: z.string(),
  ...provenance,
});
export type NewYearAnswer = z.infer<typeof output>;

const steps: [upTo: number, rate: number][] = [[120, 0.01], [300, 0.02], [600, 0.03], [Infinity, 0.05]];
/** Registration duty of a first home, by the share of the price that falls in each step of the size. */
export function homeDuty(price: number, size: number) {
  let from = 0, duty = 0;
  for (const [upTo, rate] of steps) { duty += (Math.max(0, Math.min(size, upTo) - from) / size) * price * rate; from = upTo; }
  return round(duty);
}
/** Income tax and solidarity contribution of a year's pension, for a single person. */
export function pensionCharges(yearly: number, allowance: number, solidarityRate: number) {
  const taxed = payslip(yearly * (1 - allowance), 1, 0, solidarityRate, 0);
  // payslip also takes off a worker's 10% for expenses, which a pension does not have: give it back through the family part.
  const { tax, solidarity } = payslip(yearly * (1 - allowance), 1, -taxed.expenses, solidarityRate, 0);
  return round(tax + solidarity);
}
/** The tax saved on panels and on a battery, each counted on its own limit. */
export function solarSaving(grossMonthly: number, costs: number[]) {
  const taxWith = (less: number) => payslip(grossMonthly, 12, less, 0.01).tax;
  let less = 0, saved = 0;
  for (const cost of costs) { const next = less + Math.min(cost, 10_000); saved += Math.min(1_000, taxWith(less) - taxWith(next)); less = next; }
  return round(saved);
}

function count(ask: Ask): NewYearAnswer['yours'] {
  const { who, gross_monthly: gross, pension_monthly: pension, home_price: price, home_size: size } = ask;
  if (who === 'employee' && gross) {
    const [before, after] = [0.005, 0.01].map((rate) => round(payslip(gross, 12, 0, rate).net / 12)) as [number, number];
    return { what: 'net_pay', before, after, difference: round(after - before), per: 'month' };
  }
  if (who === 'retired' && pension) {
    const net = (allowance: number, rate: number) => round(pension - pensionCharges(pension * 12, allowance, rate) / 12);
    const [before, after] = [net(0.25, 0.005), net(0.3, 0.01)];
    return { what: 'net_pension', before, after, difference: round(after - before), per: 'month' };
  }
  if (who === 'home_buyer' && price && size) {
    const [before, after] = [round(price * 0.05), homeDuty(price, size)];
    return { what: 'home_duty', before, after, difference: round(before - after), per: 'once' };
  }
  if (who === 'solar' && gross && (ask.solar_cost || ask.battery_cost)) {
    const after = solarSaving(gross, [ask.solar_cost ?? 0, ask.battery_cost ?? 0]);
    return { what: 'solar_saving', before: null, after, difference: after, per: 'once' };
  }
  return null;
}

const needs: Partial<Record<keyof Ask, readonly Person[]>> = { gross_monthly: ['employee', 'solar'], pension_monthly: ['retired'], home_price: ['home_buyer'], home_size: ['home_buyer'], solar_cost: ['solar'], battery_cost: ['solar'] };

export function newYear({ now }: Pick<Deps, 'now'>, ask: Ask): NewYearAnswer {
  for (const [field, whose] of Object.entries(needs)) {
    if (ask[field as keyof Ask] !== undefined && !whose!.includes(ask.who)) throw new ToolError(`${field} only goes with who: ${whose!.join(' or ')}.`);
  }
  if ((ask.home_price === undefined) !== (ask.home_size === undefined)) throw new ToolError('Give the price and the size of the home together: the duty depends on both.');
  if ((ask.solar_cost ?? ask.battery_cost) !== undefined && ask.gross_monthly === undefined) throw new ToolError('Give gross_monthly too: the saving depends on the income tax paid.');
  const { date: today } = tunisNow(now());
  const say = (text: Text) => text[languages.indexOf(ask.language)]!;
  const show = (change: Change) => ({
    id: change.id, title: say(change.title), status: change.status ?? ('in_force' as const), before: change.before && say(change.before), after: say(change.after), todo: change.todo ? say(change.todo) : null,
    deadline: change.deadline ?? null, days_left: change.deadline ? daysBetween(today, change.deadline) : null, articles: change.articles ?? null,
    source_name: pages[change.page ?? 'note'].name, source_url: pages[change.page ?? 'note'].url,
  });
  const of = (who: Person) => changes.filter((change) => change.for.includes(who));
  const mine = of(ask.who);
  const yours = count(ask);
  const waiting = mine.some(({ status }) => status === 'needs_decree');
  return {
    who: ask.who, started: today >= '2027-01-01', yours,
    changes: mine.map(show),
    for_everyone: ask.who === 'everyone' ? [] : of('everyone').filter((change) => !mine.includes(change)).map(show),
    unchanged: same.filter((one) => one.for.includes(ask.who) || one.for.includes('everyone')).map((one) => ({ id: one.id, text: say(one.text), source_url: pages[one.page ?? 'law'].url })),
    checked_on: checked,
    source: { name: 'Finance law for 2027 (n° 2026-22, Official Journal n° 118 of 11 December 2026), and the accountants InFirst', url: pages.law.url, licence: 'Official text; the note and the articles are reused as facts with their links' },
    freshness: yours ? 'calculated' : 'published',
    notes: [
      ...(today >= '2028-01-01' ? ['This is about the year 2027. There is a newer finance law now: say that these rules can be out of date.'] : daysBetween(checked, today) > 90 ? [`The decrees were last looked for on ${checked}. Say that some may have come out since.`] : []),
      'Start with the changes for this person, then the deadlines. Give the facts without calling a change good or bad, and do not guess why it was made.',
      'A lower tax or duty does not mean a lower price in the shop. Never promise one.',
      ...(waiting ? ['needs_decree: the law says it, but nobody can ask for it yet. Say so each time. We found no decree by the day in checked_on; that does not prove that there is none.'] : []),
      ...(yours?.what === 'net_pay' ? ['yours: the same gross pay under the 2026 and the 2027 rate, for a single person without children, 12 payments. The raise is not in it. For a raise or a family, use tunisia_net_salary.'] : []),
      ...(yours?.what === 'net_pension' ? ['yours: the same pension under the 2026 and the 2027 rules, for a single person. The raise and the health insurance part are not in it.'] : []),
      ...(yours?.what === 'home_duty' ? ['yours: the registration duty only, for a first home. Add 1% for the land registry, the contract and the lawyer or notary. A new home from an approved developer has its own rules, sometimes better: ask for both counts.', ...(ask.home_price! > 500_000 ? ['Over 500,000 dinars an extra duty of 2% (4% over a million) exists. The accountants think a first home does not pay it, if the tax office agrees: ask first.'] : [])] : []),
      ...(yours?.what === 'solar_saving' ? ['yours: the most that the income tax can go down, once, for a single person without children. The law keeps the rule of a minimum tax (45% of the tax due), which can lower it. An accountant or the tax office must confirm.'] : []),
      'This is a summary of a law of 100 articles, with what touches daily life. It is not legal advice, and budget lines, customs tables and rules for a few trades are left out.',
      'For more: tunisia_net_salary, tunisia_pay_check (is my pay legal?), tunisia_car_costs, tunisia_customs, tunisia_rumour_check for a claim that is not here.',
    ],
  };
}

export function registerNewYear(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_new_rules_2027',
    {
      title: 'What changed in Tunisia on 1 January 2027',
      description:
        'What the finance law for 2027 and the pay decrees change for one kind of person in Tunisia: employee, retired, auto-entrepreneur, shop owner, new business, farmer, car or home buyer, solar at home, Tunisian abroad, disabled person, temporary State worker, or everyone. Each change has the old rule, the new one, the article, the last day to act, and whether it still waits for a decree. It also lists what did not change. ' +
        'It counts the effect on a pay, a pension, a first home or solar panels when the figures are given. ' +
        'For questions like "chnowa tbadel fi 2027?", "شنوة الجديد في قانون المالية 2027؟" or "qu’est-ce qui change pour moi en janvier ?". For Tunisia compared with earlier dates in history, use tunisia_what_changed.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (ask) => {
      const structuredContent = newYear(deps, ask);
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
