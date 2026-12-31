import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { addDays, daysBetween, fetchOnce, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { timetable } from '../timetable.ts';
import { customs } from './customs.ts';
import { currencies, rateOf } from './exchange-rate.ts';
import { span, upcoming } from './holidays.ts';
import { languages } from './paperwork.ts';
import { lastMinute, strikesOn, strikesShape } from './strikes.ts';

// A visit to Tunisia by a Tunisian who lives abroad, from the papers to the way back.
// Each rule below was read on this date, on the page named next to it. A step without a page is our own advice.
const checked = '2026-12-31';
type Text = readonly [en: string, fr: string, ar: string];

const pages = {
  france: { name: 'French Foreign Ministry, entry and stay in Tunisia', url: 'https://www.diplomatie.gouv.fr/fr/information-par-pays/tunisie/conseils-aux-voyageurs-entree-sejour' },
  passport: { name: 'E-Consulat, passport renewal', url: 'https://www.econsulat.tn/fr/services-de-chancellerie/renouvellement-et-duplicata-du-passeport' },
  desk: { name: 'Business News, on passports for Tunisians abroad (June 2026)', url: 'https://businessnews.com.tn/2026/06/17/passeports-ce-qui-change-cet-ete-pour-les-tunisiens-de-letranger/1406264/' },
  health_fr: { name: 'Cleiss, health cover on holiday in Tunisia', url: 'https://www.cleiss.fr/particuliers/partir/vacances/tunisie.html' },
  ote_papers: { name: 'Office des Tunisiens à l’Étranger, useful documents', url: 'https://ote.nat.tn/fr/centre-dinformations/documents-utiles/' },
  ote: { name: 'Office des Tunisiens à l’Étranger, reception desks', url: 'https://ote.nat.tn/fr/ote/nos-representations-en-tunisie/les-bureaux-daccueil-de-lote/' },
  apps: { name: 'Business News, reminders by customs (June 2026)', url: 'https://businessnews.com.tn/2026/06/19/tre-fcr-devises-et-formalites-en-ligne-les-rappels-de-la-douane-avant-lete/1406641/' },
  permit: { name: 'Tunisian Customs, temporary admission', url: 'https://www.douane.gov.tn/admission-temporaire/' },
  gifts: { name: 'Tunisian Customs, temporary return', url: 'https://www.douane.gov.tn/retour-provisoire/' },
  cash: { name: 'Tunisian Customs, foreign currency', url: 'https://www.douane.gov.tn/devises-et-change/' },
  cash_form: { name: 'Tunisian Customs, online currency declaration', url: 'https://www.douane.gov.tn/declaration-devise/' },
  insurance: { name: 'La Presse, on foreign vehicles and their insurance (November 2025)', url: 'https://www.lapresse.tn/2025/11/16/46-millions-de-dinars-dindemnisations-pour-les-accidents-de-vehicules-etrangers-en-tunisie/' },
  ferry: { name: 'CTN, practical information', url: 'https://www.ctn.com.tn/infos-pratiques' },
  ferry_bags: { name: 'CTN, questions and answers', url: 'https://www.ctn.com.tn/faq' },
  phone: { name: 'La Presse, on Sajalni and the finance law 2027', url: 'https://www.lapresse.tn/2026/12/15/sajalni-lenregistrement-des-telephones-importes-soumis-a-un-droit-de-timbre-de-20-dinars' },
  phone_30: { name: 'Tuniscope, on registering a phone', url: 'https://www.tuniscope.com/article/437788/actualites/tunisie/enregistre-telephone-etranger-sajalni-tunisie-370413' },
  rental: { name: 'Tuniscope, warning by the car rental chamber', url: 'https://www.tuniscope.com/ar/article/437605/quotdien/tunisiens-de-l-etranger/louer-voiture-tunisie-etranger-facebook-160810' },
  stamp: { name: 'Law 84-2 on the travel tax, articles 12 to 15', url: 'https://www.jurisitetunisie.com/tunisie/codes/voyage/taxevoyages.htm' },
  pets: { name: 'European Commission, bringing a pet into the EU', url: 'https://food.ec.europa.eu/animals/live-animal-movements/dogs-cats-and-ferrets/bringing-pet-eu-non-eu-country_en' },
  eu_food: { name: 'Your Europe, food and plants', url: 'https://europa.eu/youreurope/citizens/travel/carry/meat-dairy-animal/index_en.htm' },
  eu_plants: { name: 'European Commission, plants in passengers’ luggage', url: 'https://food.ec.europa.eu/plants/plant-health-and-biosecurity/trade-plants-plant-products-non-eu-countries_en' },
  eu_goods: { name: 'Your Europe, alcohol, tobacco and other goods', url: 'https://europa.eu/youreurope/citizens/travel/carry/alcohol-tobacco-cash/index_en.htm' },
  eu_cash: { name: 'Your Europe, carrying cash', url: 'https://europa.eu/youreurope/citizens/travel/carry/carrying-cash/index_en.htm' },
} as const;
type Page = keyof typeof pages;

export const countries = ['france', 'italy', 'germany', 'belgium', 'netherlands', 'other_eu', 'other'] as const;
export const ways = ['plane', 'ferry', 'road'] as const;
export const childrenKinds = ['none', 'with_tunisian_parent', 'with_other_parent'] as const;
export const moments = ['before', 'border', 'stay', 'leaving', 'after'] as const;
export const moneyIn = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'SAR', 'QAR', 'AED', 'KWD'] as const satisfies readonly (typeof currencies)[number][];
type Moment = (typeof moments)[number];
const longest = 365;
const stayMost = 183;
const phoneDays = 30;
const strikeAhead = 14; // strikes are announced a week or two before

export const input = z.strictObject({
  arrival: isoDate.describe('Day of arrival in Tunisia. A past day is fine for someone who is already there'),
  departure: isoDate.describe('Day of leaving Tunisia'),
  lives_in: z.enum(countries).describe('Where the user lives. other_eu: another country of the European Union. other: anywhere else, such as Switzerland, the UK, Canada or the Gulf'),
  way: z.enum(ways).describe('How they come. road: from Algeria or Libya'),
  car: z.boolean().default(false).describe('true: they come with a car registered abroad'),
  children: z.enum(childrenKinds).default('none').describe('Children under 18 who are Tunisian. with_other_parent: they travel with a parent who is not Tunisian, without the Tunisian one'),
  pet: z.boolean().default(false).describe('true: a dog or a cat comes too'),
  new_phone: z.boolean().default(false).describe('true: a phone bought abroad will be used here with a Tunisian number, or given to someone'),
  cash: z.number().positive().max(10_000_000).optional().describe('Money carried in notes, by one person, in cash_currency'),
  cash_currency: z.enum(moneyIn).default('EUR'),
  gifts_value: z.number().min(0).max(10_000_000).optional().describe('Worth in dinars of all belongings and presents one person brings in this calendar year, this trip included'),
  days_in_tunisia: z.number().int().min(0).max(365).optional().describe('Days already spent in Tunisia in the 365 days before this arrival'),
  passport_expiry: isoDate.optional().describe('Last day of the Tunisian passport. Do not ask for its number'),
  language: z.enum(languages).default('en').describe('Language of the answer. Use ar for someone who writes in Derja or Arabizi'),
});
type Ask = z.infer<typeof input>;

const output = z.object({
  arrival: z.string(),
  departure: z.string(),
  days: z.number().describe('Days in Tunisia, both ends counted'),
  warnings: z.array(z.string()).describe('Problems found in this very trip. Say these first. Empty: none among what the user told us'),
  dates: z.array(z.object({
    what: z.enum(['passport_ends', 'phone_by', 'car_permit_ends', 'cash_declaration_ends', 'last_office_day']), date: z.string(), days_left: z.number().describe('From today'),
  })).describe('By date'),
  money: z.object({
    amount: z.number(), currency: z.string(), dinars: z.number().nullable().describe('null: no rate, say so and do not guess'), rate_date: z.string().nullable(),
    must_declare: z.boolean().nullable().describe('At 20,000 dinars or more, on the way in'),
    declare_to_take_back: z.boolean().nullable().describe('Over 5,000 dinars: without a declaration on the way in, only 5,000 dinars worth may go out again'),
  }).nullable(),
  days_in_a_year: z.object({ total: z.number(), most: z.number(), over: z.boolean() }).nullable().describe('Days already spent in Tunisia plus this stay'),
  during: z.object({
    holidays: z.array(z.object({ name: z.string(), from: z.string(), to: z.string(), estimated: z.boolean() })),
    ramadan: z.object({ from: z.string(), to: z.string(), estimated: z.boolean() }).nullable().describe('When it falls in the stay'),
    office_days: z.number().describe('Monday to Friday left in the stay, without public holidays'),
    summer_hours: z.boolean().describe('Part of the stay is in July or August, when public offices usually close early in the afternoon'),
  }),
  strikes: strikesShape.describe('Transport and general strikes announced for the day of arrival or of leaving. Null when not looked up or no newspaper answered. An empty list does NOT mean that there is none'),
  strikes_looked_up: z.boolean(),
  steps: z.array(z.object({
    when: z.enum(moments).describe('before: at home. border: on the way in. stay. leaving: on the way out of Tunisia. after: arriving back'),
    id: z.string(), title: z.string(), do: z.string(), by: z.string().nullable().describe('Last day for it'),
    source_name: z.string().nullable(), source_url: z.string().nullable().describe('null: our own advice, not an official rule'),
  })).describe('In order. Only those that fit this trip'),
  bring: z.array(z.string()).describe('Papers to carry'),
  help: z.object({ name: z.string(), free_in_tunisia: z.string(), from_abroad: z.string(), desks: z.array(z.string()), source_url: z.string() }),
  checked_on: z.string().describe('When we last read these pages'),
  ...provenance,
});
export type HomeAnswer = z.infer<typeof output>;

interface Facts extends Ask { today: string; eu: boolean; permitEnds: string }
interface Step { id: string; when: Moment; if?: (facts: Facts) => boolean; title: Text; do: Text; page?: Page; by?: (facts: Facts) => string | null }

const steps: Step[] = [
  // --- before
  { id: 'passports', when: 'before', page: 'france', title: ['Check every passport', 'Vérifiez chaque passeport', 'تثبّت من كل جوازات السفر'],
    do: ['Tunisians, children too, need a Tunisian passport that is valid on the way in and on the way out. With a second nationality, also take the passport or card of that country, for the way back. We read this in the French rules for people with both nationalities; from another country, ask your consulate. A foreigner who comes with you needs a passport valid 3 more months on arrival.', 'Les Tunisiens, enfants compris, ont besoin d’un passeport tunisien valide à l’entrée et à la sortie. Avec une deuxième nationalité, prenez aussi le passeport ou la carte de ce pays, pour le retour. C’est la règle lue pour les Franco-Tunisiens ; depuis un autre pays, demandez à votre consulat. Un étranger qui vous accompagne a besoin d’un passeport encore valide 3 mois à l’arrivée.', 'يحتاج التونسيون، والأطفال أيضًا، إلى جواز سفر تونسي صالح عند الدخول وعند الخروج. ولمن له جنسية ثانية، يأخذ معه أيضًا جواز ذلك البلد أو بطاقته للعودة. قرأنا هذه القاعدة لمزدوجي الجنسية التونسية الفرنسية، ومن بلد آخر اسأل قنصليتك. أما الأجنبي المرافق لك فيحتاج إلى جواز صالح 3 أشهر أخرى عند الوصول.'] },
  { id: 'renew', when: 'before', page: 'desk', if: (f) => !!f.passport_expiry && f.passport_expiry <= f.departure, by: (f) => (f.passport_expiry! < f.arrival ? f.arrival : f.passport_expiry!), title: ['Renew the Tunisian passport', 'Renouvelez le passeport tunisien', 'جدّد جواز السفر التونسي'],
    do: ['At your consulate before the trip, if there is still time. Otherwise the Interior Ministry has a desk for Tunisians abroad at the border police in Tunis (avenue Kheireddine Pacha), about 30 minutes according to the ministry, and offices on the ferries Carthage and Tanit. Book online first.', 'Au consulat avant le voyage, s’il reste du temps. Sinon, le ministère de l’Intérieur a un espace pour les Tunisiens à l’étranger à la police des frontières à Tunis (avenue Khaireddine Pacha), environ 30 minutes selon le ministère, et des bureaux à bord des ferries Carthage et Tanit. Réservez d’abord en ligne.', 'في القنصلية قبل السفر إن بقي وقت. وإلا فلوزارة الداخلية فضاء للتونسيين بالخارج في شرطة الحدود بتونس (شارع خير الدين باشا)، نحو 30 دقيقة حسب الوزارة، ومكاتب على متن الباخرتين قرطاج وتانيت. احجز موعدًا عبر الإنترنت أولًا.'] },
  { id: 'residence_card', when: 'before', title: ['Check your right to go back', 'Vérifiez votre droit au retour', 'تثبّت من حقك في العودة'],
    do: ['Your residence card abroad must still be valid on the day you go back. If not, the company can refuse to take you. Renew it before you travel.', 'Votre titre de séjour à l’étranger doit encore être valide le jour du retour. Sinon, la compagnie peut refuser de vous embarquer. Renouvelez-le avant de partir.', 'يجب أن تكون بطاقة إقامتك في الخارج صالحة يوم العودة، وإلا فقد ترفض الشركة نقلك. جدّدها قبل السفر.'] },
  { id: 'health_france', when: 'before', if: (f) => f.lives_in === 'france', page: 'health_fr', title: ['Health: ask for form SE 351-04', 'Santé : demandez le formulaire SE 351-04', 'الصحة: اطلب الاستمارة SE 351-04'],
    do: ['It is for people with Tunisian nationality only, not both, who are insured in France through work or paid unemployment and come on leave. Ask your CPAM or MSA before leaving: the CNAM then covers care you cannot put off, for up to 3 months. If you also have French nationality, it does not apply: take a travel insurance, and keep every paid bill.', 'Il est réservé aux personnes de nationalité tunisienne seulement, sans la française, assurées en France par leur travail ou un chômage indemnisé, et qui viennent en congé. Demandez-le à votre CPAM ou MSA avant de partir : la CNAM prend alors en charge les soins qui ne peuvent pas attendre, jusqu’à 3 mois. Avec la double nationalité, il ne s’applique pas : prenez une assurance voyage et gardez les factures payées.', 'هي لمن له الجنسية التونسية فقط دون الفرنسية، ومؤمَّن في فرنسا بعمله أو ببطالة مدفوعة، وقادم في عطلة. اطلبها من CPAM أو MSA قبل السفر، فيتكفل الكنام بالعلاج الذي لا ينتظر، إلى حد 3 أشهر. أما مزدوج الجنسية فلا تنطبق عليه: خذ تأمين سفر واحتفظ بالفواتير المدفوعة.'] },
  { id: 'health_agreement', when: 'before', if: (f) => ['italy', 'germany', 'belgium', 'netherlands'].includes(f.lives_in), page: 'ote_papers', title: ['Health: ask your fund for its form', 'Santé : demandez le formulaire de votre caisse', 'الصحة: اطلب استمارة صندوقك'],
    do: ['Tunisia has a social security agreement with your country. Ask your health fund, before leaving, if it covers care during a holiday in Tunisia, and which form to bring. We did not read who is covered. If you are not, take a travel insurance.', 'La Tunisie a une convention de sécurité sociale avec votre pays. Demandez à votre caisse, avant de partir, si elle couvre les soins pendant des vacances en Tunisie et quel formulaire apporter. Nous n’avons pas lu qui est couvert. Sinon, prenez une assurance voyage.', 'لتونس اتفاقية ضمان اجتماعي مع بلدك. اسأل صندوقك قبل السفر هل يغطي العلاج خلال عطلة في تونس وأي استمارة تجلب. لم نقرأ من تشمله. إن لم تشملك فخذ تأمين سفر.'] },
  { id: 'health_other', when: 'before', if: (f) => ['other_eu', 'other'].includes(f.lives_in), title: ['Health: take a travel insurance', 'Santé : prenez une assurance voyage', 'الصحة: خذ تأمين سفر'],
    do: ['We did not check an agreement for your country. Ask your health insurer in writing what it pays for in Tunisia, and take a travel insurance for the rest.', 'Nous n’avons pas vérifié de convention pour votre pays. Demandez par écrit à votre assurance santé ce qu’elle paie en Tunisie, et prenez une assurance voyage pour le reste.', 'لم نتحقق من وجود اتفاقية مع بلدك. اسأل تأمينك الصحي كتابيًا عما يغطيه في تونس، وخذ تأمين سفر للباقي.'] },
  { id: 'child_permission', when: 'before', if: (f) => f.children === 'with_other_parent', page: 'france', title: ['Get the exit permission for the children', 'Obtenez l’autorisation de sortie des enfants', 'احصل على ترخيص خروج الأطفال'],
    do: ['Without it the children can be stopped when leaving Tunisia. The Tunisian parent signs it at a Tunisian consulate, or at a town hall in Tunisia, before the trip. The OTE site has the form. Each child also needs a Tunisian passport.', 'Sans elle, les enfants peuvent être bloqués à la sortie de Tunisie. Le parent tunisien la signe avant le voyage, dans un consulat de Tunisie ou une municipalité en Tunisie. Le formulaire est sur le site de l’OTE. Chaque enfant a aussi besoin d’un passeport tunisien.', 'من دونه قد يُمنع الأطفال من الخروج من تونس. يمضيه الوالد التونسي قبل السفر في قنصلية تونسية أو في بلدية بتونس. الاستمارة في موقع ديوان التونسيين بالخارج. ويحتاج كل طفل أيضًا إلى جواز سفر تونسي.'] },
  { id: 'child_papers', when: 'before', if: (f) => f.children === 'with_tunisian_parent', title: ['Papers for the children', 'Papiers des enfants', 'أوراق الأطفال'],
    do: ['Bring something that shows you are the parent: birth certificate or family book, above all if your names differ. If the other parent stays at home, ask your consulate if a signed permission is needed. We found no official page that settles it.', 'Apportez une preuve que vous êtes le parent : acte de naissance ou livret de famille, surtout si les noms diffèrent. Si l’autre parent ne vient pas, demandez au consulat si une autorisation signée est nécessaire. Nous n’avons pas trouvé de page officielle qui tranche.', 'اجلب ما يثبت أنك الوالد: مضمون ولادة أو دفتر عائلي، خاصة إن اختلفت الألقاب. وإن لم يسافر الوالد الآخر فاسأل القنصلية هل يلزم ترخيص ممضى. لم نجد صفحة رسمية تحسم ذلك.'] },
  { id: 'pet_test', when: 'before', if: (f) => f.pet && (f.eu), page: 'pets', title: ['Pet: do the rabies blood test before you leave', 'Animal : faites le test sanguin de la rage avant de partir', 'الحيوان: أجرِ تحليل دم داء الكلب قبل السفر'],
    do: ['Tunisia is not on the EU list of countries without this test. Do it in the EU, at least 30 days after the rabies vaccine, and have the vet write the good result in the pet passport. If you test only in Tunisia, the animal must wait 90 days before it can go back.', 'La Tunisie n’est pas sur la liste européenne des pays dispensés. Faites-le dans l’UE, au moins 30 jours après le vaccin contre la rage, et faites noter le bon résultat dans le passeport de l’animal. Si vous ne le faites qu’en Tunisie, l’animal doit attendre 90 jours avant de rentrer.', 'تونس ليست في القائمة الأوروبية للبلدان المعفاة من هذا التحليل. أجرِه في الاتحاد الأوروبي بعد 30 يومًا على الأقل من تلقيح داء الكلب، واطلب من البيطري تسجيل النتيجة السليمة في جواز الحيوان. وإن أجريته في تونس فقط فعلى الحيوان انتظار 90 يومًا قبل العودة.'] },
  { id: 'pet_entry', when: 'before', if: (f) => f.pet, page: 'gifts', title: ['Pet: health certificate and breed', 'Animal : certificat sanitaire et race', 'الحيوان: شهادة صحية وسلالة'],
    do: ['Tunisia asks for a health certificate: ask your vet how recent it must be. Pit-bulls, rottweilers, tosas, mastiffs and boerbulls may not enter, and the ferries refuse them too.', 'La Tunisie demande un certificat sanitaire : demandez à votre vétérinaire de quand il doit dater. Les pit-bulls, rottweilers, tosas, mastiffs et boerbulls ne peuvent pas entrer, et les ferries les refusent aussi.', 'تطلب تونس شهادة صحية: اسأل البيطري عن تاريخها المطلوب. ويُمنع دخول كلاب بيتبول وروتوايلر وتوزا وماستيف وبوربول، وترفضها البواخر أيضًا.'] },
  { id: 'car_papers', when: 'before', if: (f) => f.car, page: 'permit', title: ['Car: get the papers ready', 'Voiture : préparez les papiers', 'السيارة: جهّز الأوراق'],
    do: ['The registration document. If the car is not yours, a written permission from its owner, with the signature legalised.', 'La carte grise. Si la voiture n’est pas à vous, une autorisation écrite du propriétaire, avec signature légalisée.', 'البطاقة الرمادية. وإن لم تكن السيارة لك، فترخيص كتابي من صاحبها بإمضاء معرَّف به.'] },
  { id: 'car_insurance', when: 'before', if: (f) => f.car, page: 'insurance', title: ['Car: insurance that covers Tunisia', 'Voiture : une assurance qui couvre la Tunisie', 'السيارة: تأمين يشمل تونس'],
    do: ['Customs check the insurance on the way in. Ask your insurer for the international card (green card), and look at the list of countries on it: TN must not be crossed out.', 'La douane contrôle l’assurance à l’entrée. Demandez à votre assureur la carte internationale (carte verte) et regardez la liste des pays : TN ne doit pas être barré.', 'تراقب الديوانة التأمين عند الدخول. اطلب من مؤمّنك البطاقة الدولية (البطاقة الخضراء) وانظر قائمة البلدان فيها: يجب ألا يكون رمز TN مشطوبًا.'] },
  { id: 'car_online', when: 'before', if: (f) => f.car, page: 'apps', title: ['Car: ask for the permit online', 'Voiture : demandez l’autorisation en ligne', 'السيارة: اطلب رخصة الجولان عن بعد'],
    do: ['Use “Rokhsati” on the customs site, or their phone app “Smart Traveller”: you get a QR code to show at the port. Customs say that the permit (diptyque) becomes fully electronic in 2027, so check their site just before you leave.', 'Utilisez « Rokhsati » sur le site de la douane, ou son application « Smart Traveller » : vous recevez un code QR à montrer au port. La douane annonce une autorisation (diptyque) entièrement électronique en 2027 : regardez son site juste avant de partir.', 'استعمل «رخصتي» في موقع الديوانة أو تطبيقها «Smart Traveller»، فتحصل على رمز QR تستظهر به في الميناء. وأعلنت الديوانة أن رخصة الجولان (diptyque) تصبح إلكترونية بالكامل سنة 2027، فانظر موقعها قبيل السفر.'] },
  { id: 'bags_list', when: 'before', page: 'apps', title: ['Make the list of what you bring', 'Faites la liste de ce que vous apportez', 'أعدّ قائمة ما تجلبه'],
    do: ['Customs have an online list for it, “Amtiati”. Keep the purchase invoices: they decide what the things are worth.', 'La douane a une liste en ligne pour cela, « Amtiati ». Gardez les factures d’achat : elles servent à fixer la valeur.', 'للديوانة قائمة على الإنترنت لذلك، «أمتعتي». احتفظ بفواتير الشراء، فبها تُحدَّد القيمة.'] },
  { id: 'ferry_check', when: 'before', if: (f) => f.way === 'ferry', page: 'ferry', by: (f) => f.arrival, title: ['Ferry: check the sailing, then come early', 'Ferry : vérifiez le départ, puis venez tôt', 'الباخرة: تثبّت من الرحلة ثم احضر باكرًا'],
    do: ['CTN asks you to check in at least 4 hours before boarding, both ways. It moved and cancelled sailings in early January 2027 because of the weather, so look at its site the day before. Another company has its own rules.', 'La CTN demande de s’enregistrer au moins 4 heures avant l’embarquement, dans les deux sens. Elle a déplacé et annulé des traversées début janvier 2027 à cause de la météo : regardez son site la veille. Une autre compagnie a ses propres règles.', 'تطلب الشركة التونسية للملاحة التسجيل قبل الصعود بأربع ساعات على الأقل، ذهابًا وإيابًا. وقد غيّرت وألغت رحلات في أوائل جانفي 2027 بسبب الطقس، فانظر موقعها في اليوم السابق. وللشركات الأخرى قواعدها.'] },
  { id: 'ferry_bags', when: 'before', if: (f) => f.way === 'ferry' && !f.car, page: 'ferry_bags', title: ['Ferry on foot: count your bags', 'Ferry à pied : comptez vos bagages', 'الباخرة دون سيارة: احسب حقائبك'],
    do: ['At Marseille, CTN takes two bags and one backpack or handbag per passenger over 10, carried in one go, and refuses the rest. At Genoa, up to two suitcases.', 'À Marseille, la CTN accepte deux bagages et un sac à dos ou à main par passager de plus de 10 ans, portés en une fois, et refuse le reste. À Gênes, jusqu’à deux valises.', 'في مرسيليا تقبل الشركة حقيبتين وحقيبة ظهر أو يد لكل مسافر فوق 10 سنوات، يحملها دفعة واحدة، وترفض الباقي. وفي جنوة حقيبتان على الأكثر.'] },
  // --- border
  { id: 'gifts', when: 'border', page: 'gifts', title: ['Presents and belongings: 5,000 dinars free', 'Cadeaux et effets : 5 000 dinars sans taxe', 'الهدايا والأمتعة: 5000 دينار دون أداء'],
    do: ['Per person, 18 or older, from 1 January to 31 December, in one or more trips. You must have lived abroad for a year, with 183 days in Tunisia at most in that year. What is not used is lost, and goods to sell are not covered.', 'Par personne de 18 ans ou plus, du 1er janvier au 31 décembre, en un ou plusieurs voyages. Il faut avoir vécu un an à l’étranger, avec 183 jours au plus en Tunisie cette année-là. Le reste non utilisé est perdu, et les marchandises à vendre ne sont pas couvertes.', 'لكل شخص عمره 18 سنة أو أكثر، من 1 جانفي إلى 31 ديسمبر، في سفرة أو أكثر. يُشترط العيش في الخارج سنة، مع 183 يومًا على الأكثر في تونس خلالها. وما لا يُستعمل يضيع، ولا يشمل ذلك البضائع المعدة للبيع.'] },
  { id: 'cash_in', when: 'border', page: 'cash_form', title: ['Declare your cash on the way in', 'Déclarez votre argent à l’entrée', 'صرّح بأموالك عند الدخول'],
    do: ['Required from 20,000 dinars’ worth. Below that, still do it if you may want to take more than 5,000 dinars’ worth out again: without the stamped paper you cannot. Customs advise to declare any amount. There is an online form. Tunisian dinars may not come in.', 'Obligatoire à partir de la valeur de 20 000 dinars. En dessous, faites-le quand même si vous pensez ressortir plus de la valeur de 5 000 dinars : sans le papier visé, c’est impossible. La douane conseille de déclarer tout montant. Il y a un formulaire en ligne. Les dinars tunisiens ne peuvent pas entrer.', 'واجب ابتداءً مما يعادل 20.000 دينار. ودون ذلك صرّح أيضًا إن كنت قد تُخرج أكثر مما يعادل 5000 دينار، فلا يمكن ذلك دون الوثيقة المؤشرة. وتنصح الديوانة بالتصريح بأي مبلغ. توجد استمارة على الإنترنت. ولا يجوز إدخال الدينار التونسي.'] },
  { id: 'car_permit', when: 'border', if: (f) => f.car, page: 'permit', by: (f) => f.permitEnds, title: ['Car: a permit for 3 months', 'Voiture : une autorisation de 3 mois', 'السيارة: رخصة لمدة 3 أشهر'],
    do: ['Read the end date on it: that date counts, not ours. Name the customs office where you may want to renew.', 'Lisez la date de fin : c’est elle qui compte, pas la nôtre. Indiquez le bureau de douane où vous pourriez la renouveler.', 'اقرأ تاريخ نهايتها، فهو المعتمد لا تاريخنا. وحدّد مكتب الديوانة الذي قد تجددها فيه.'] },
  { id: 'medicines', when: 'border', page: 'gifts', title: ['Medicines: with the prescription', 'Médicaments : avec l’ordonnance', 'الأدوية: مع الوصفة'],
    do: ['Only for your own use and for the length of the stay.', 'Seulement pour votre usage et pour la durée du séjour.', 'لاستعمالك الشخصي فقط ولمدة الإقامة.'] },
  // --- stay
  { id: 'phone', when: 'stay', if: (f) => f.new_phone, page: 'phone_30', by: (f) => addDays(f.arrival, phoneDays), title: ['Register the phone within 30 days', 'Enregistrez le téléphone sous 30 jours', 'سجّل الهاتف خلال 30 يومًا'],
    do: ['On Sajalni, or it can be cut off from Tunisian networks. It asks for the passport number, the day of entry, both IMEI numbers and the serial number.', 'Sur Sajalni, sinon il peut être coupé des réseaux tunisiens. Il faut le numéro de passeport, la date d’entrée, les deux numéros IMEI et le numéro de série.', 'في منصة «سجّلني»، وإلا فقد يُقطع عن الشبكات التونسية. يُطلب رقم الجواز وتاريخ الدخول ورقما IMEI والرقم التسلسلي.'] },
  { id: 'phone_fee', when: 'stay', if: (f) => f.new_phone && f.departure >= '2027-01-01', page: 'phone', title: ['Phone: 20 dinars from the second one', 'Téléphone : 20 dinars à partir du deuxième', 'الهاتف: 20 دينارًا ابتداءً من الثاني'],
    do: ['From 1 January 2027 the first registration is free and each other one needs a 20-dinar stamp. We could not find how the first one is counted.', 'À partir du 1er janvier 2027, le premier enregistrement est gratuit et chaque autre demande un timbre de 20 dinars. Nous n’avons pas trouvé comment le premier est compté.', 'ابتداءً من 1 جانفي 2027 يكون أول تسجيل مجانيًا، ويتطلب كل تسجيل آخر طابعًا بـ20 دينارًا. ولم نجد كيف يُحتسب الأول.'] },
  { id: 'car_renew', when: 'stay', if: (f) => f.car && f.departure > f.permitEnds, page: 'permit', by: (f) => f.permitEnds, title: ['Car: renew the permit before it ends', 'Voiture : renouvelez l’autorisation avant la fin', 'السيارة: جدّد الرخصة قبل انتهائها'],
    do: ['Your stay is longer than the first 3 months. At the customs office you named. The first renewal means paying the vignette and putting on special plates. 12 months in all at most.', 'Votre séjour dépasse les 3 premiers mois. Au bureau de douane indiqué. Le premier renouvellement demande de payer la vignette et de mettre des plaques spéciales. 12 mois en tout au plus.', 'إقامتك أطول من الأشهر الثلاثة الأولى. في مكتب الديوانة الذي حددته. ويتطلب التجديد الأول دفع معلوم الجولان ووضع لوحات خاصة. والمدة القصوى 12 شهرًا.'] },
  { id: 'offices', when: 'stay', page: 'ote_papers', title: ['Do your papers in the first days', 'Faites vos papiers dès les premiers jours', 'أنجز أوراقك في الأيام الأولى'],
    do: ['Some take days, and offices close on holidays. If someone must act for you after you leave (a house, a bank, a court), the OTE site has models of a power of attorney. A signature is legalised in person, here at a town hall or later at your consulate.', 'Certains prennent des jours, et les bureaux ferment les jours fériés. Si quelqu’un doit agir pour vous après votre départ (maison, banque, tribunal), le site de l’OTE a des modèles de procuration. Une signature se légalise en personne, ici à la municipalité ou plus tard au consulat.', 'بعضها يستغرق أيامًا، والإدارات تغلق في العطل. وإن كان أحد سينوبك بعد سفرك (منزل، بنك، محكمة)، ففي موقع ديوان التونسيين بالخارج نماذج توكيل. والتعريف بالإمضاء يكون حضوريًا، هنا في البلدية أو لاحقًا في القنصلية.'] },
  { id: 'rental', when: 'stay', if: (f) => !f.car, page: 'rental', title: ['Renting a car: do not pay a Facebook page', 'Location de voiture : ne payez pas une page Facebook', 'كراء سيارة: لا تدفع لصفحة فيسبوك'],
    do: ['The rental chamber warns of fake pages that aim at Tunisians abroad: low price, paid ahead, no car. Pay only to the bank account of a registered company.', 'La chambre des loueurs met en garde contre de fausses pages qui visent les Tunisiens à l’étranger : petit prix, payé d’avance, pas de voiture. Ne payez que sur le compte bancaire d’une société déclarée.', 'تحذر غرفة كراء السيارات من صفحات وهمية تستهدف التونسيين بالخارج: سعر منخفض، دفع مسبق، ولا سيارة. لا تدفع إلا في الحساب البنكي لشركة قانونية.'] },
  // --- leaving
  { id: 'car_out', when: 'leaving', if: (f) => f.car, page: 'permit', title: ['Car: do not leave without it', 'Voiture : ne partez pas sans elle', 'السيارة: لا تغادر من دونها'],
    do: ['You cannot leave Tunisia while the car stays, unless it is settled first at customs: stored with them, or its duties paid.', 'Vous ne pouvez pas quitter la Tunisie en laissant la voiture, sauf si la douane a réglé son cas avant : dépôt chez elle, ou droits payés.', 'لا يمكنك مغادرة تونس وترك السيارة إلا بعد تسوية وضعيتها لدى الديوانة: إيداعها لديها أو دفع معاليمها.'] },
  { id: 'cash_out', when: 'leaving', page: 'cash', title: ['Money on the way out', 'L’argent à la sortie', 'المال عند الخروج'],
    do: ['Spend or change your dinars: they may not go out. Foreign notes: up to 5,000 dinars’ worth without a paper, up to 30,000 with the declaration stamped on the way in. It is good for 3 months and one trip. Above that, through a bank.', 'Dépensez ou changez vos dinars : ils ne peuvent pas sortir. Billets étrangers : jusqu’à la valeur de 5 000 dinars sans papier, jusqu’à 30 000 avec la déclaration visée à l’entrée. Elle vaut 3 mois et un seul voyage. Au-delà, par une banque.', 'أنفق دنانيرك أو صرّفها، فلا يجوز إخراجها. أما العملة الأجنبية فإلى ما يعادل 5000 دينار دون وثيقة، وإلى 30.000 بالتصريح المؤشر عند الدخول، وهو صالح 3 أشهر ولسفرة واحدة. وما زاد فعن طريق بنك.'] },
  { id: 'stamp', when: 'leaving', if: (f) => f.way !== 'road', page: 'stamp', title: ['The 60-dinar travel stamp', 'Le timbre de voyage de 60 dinars', 'طابع السفر بـ60 دينارًا'],
    do: ['The law asks it from people who live in Tunisia, so not from you: keep proof that you live abroad at hand. Family who live in Tunisia and travel with you pay it, but the law exempts someone whose husband or wife lives abroad, and children with a parent abroad.', 'La loi le demande aux personnes qui résident en Tunisie, donc pas à vous : gardez une preuve de votre résidence à l’étranger. La famille qui vit en Tunisie et voyage avec vous le paie, mais la loi exonère la personne dont le conjoint réside à l’étranger, et les enfants dont un parent y réside.', 'يفرضه القانون على المقيمين في تونس، أي ليس عليك: اجعل ما يثبت إقامتك في الخارج في متناولك. أما أفراد العائلة المقيمون في تونس والمسافرون معك فيدفعونه، لكن القانون يعفي من يقيم زوجه في الخارج، والأبناء الذين يقيم أحد والديهم في الخارج.'] },
  { id: 'pet_back', when: 'leaving', if: (f) => f.pet && f.eu, page: 'pets', title: ['Pet: papers for the way back', 'Animal : papiers du retour', 'الحيوان: أوراق العودة'],
    do: ['A passport filled in by a vet in the EU before you left, with the rabies vaccine and the blood test, is enough. Without it: a certificate from an official vet in Tunisia, at most 10 days old, and show the animal to customs on arrival.', 'Le passeport rempli par un vétérinaire dans l’UE avant le départ, avec le vaccin et le test sanguin de la rage, suffit. Sans lui : un certificat d’un vétérinaire officiel en Tunisie, de 10 jours au plus, et présentez l’animal au contrôle à l’arrivée.', 'يكفي الجواز الذي ملأه بيطري في الاتحاد الأوروبي قبل السفر، وفيه تلقيح داء الكلب وتحليل الدم. ومن دونه: شهادة من بيطري رسمي في تونس لا تتجاوز 10 أيام، مع تقديم الحيوان للمراقبة عند الوصول.'] },
  // --- after
  { id: 'eu_food', when: 'after', if: (f) => f.eu, page: 'eu_food', title: ['Food: no meat, no milk products', 'Nourriture : ni viande, ni produits laitiers', 'الطعام: لا لحوم ولا مشتقات حليب'],
    do: ['Not even a little, and not cooked: no merguez, no kadid, no cheese. They are taken away and there can be a fine. Fish up to 20 kg, honey up to 2 kg.', 'Même un peu, même cuits : pas de merguez, de kadid ni de fromage. Ils sont saisis et une amende est possible. Poisson jusqu’à 20 kg, miel jusqu’à 2 kg.', 'ولو قليلًا ولو مطبوخًا: لا مرقاز ولا قديد ولا جبن. تُحجز وقد تُفرض خطية. السمك إلى 20 كغ والعسل إلى 2 كغ.'] },
  { id: 'eu_plants', when: 'after', if: (f) => f.eu, page: 'eu_plants', title: ['Fruit and plants: dates yes, the rest no', 'Fruits et plantes : les dattes oui, le reste non', 'الغلال والنباتات: التمر نعم، والباقي لا'],
    do: ['Dates, bananas, pineapples, coconuts and durians pass freely. Any other fresh fruit, vegetable, flower or plant needs a plant health certificate, so leave the figs and the mint at home.', 'Dattes, bananes, ananas, noix de coco et durians passent librement. Tout autre fruit, légume, fleur ou plante fraîche demande un certificat phytosanitaire : laissez les figues et la menthe à la maison.', 'يمر التمر والموز والأناناس وجوز الهند والدوريان بحرية. وكل ما عداها من غلال وخضر وزهور ونباتات طازجة يحتاج إلى شهادة صحية نباتية، فاترك التين والنعناع في البيت.'] },
  { id: 'eu_goods', when: 'after', if: (f) => f.eu, page: 'eu_goods', title: ['What you bring back: 430 euros free', 'Ce que vous rapportez : 430 euros sans taxe', 'ما تعود به: 430 يورو دون أداء'],
    do: ['Per traveller, by plane or ferry; 300 euros by road. Besides: 200 cigarettes in most countries, 40 in some, and 1 litre of spirits or 2 litres of sparkling wine.', 'Par voyageur, en avion ou en ferry ; 300 euros par la route. En plus : 200 cigarettes dans la plupart des pays, 40 dans certains, et 1 litre d’alcool fort ou 2 litres de mousseux.', 'لكل مسافر، بالطائرة أو الباخرة، و300 يورو برًا. وفوق ذلك: 200 سيجارة في أغلب البلدان و40 في بعضها، ولتر من المشروبات القوية أو لتران من الخمر الفوار.'] },
  { id: 'eu_cash', when: 'after', if: (f) => f.eu, page: 'eu_cash', title: ['10,000 euros in cash: declare', '10 000 euros en espèces : déclarez', '10.000 يورو نقدًا: صرّح بها'],
    do: ['The EU asks for its own declaration from 10,000 euros, in or out. It is not the Tunisian one: do both.', 'L’UE demande sa propre déclaration à partir de 10 000 euros, à l’entrée comme à la sortie. Ce n’est pas la tunisienne : faites les deux.', 'يطلب الاتحاد الأوروبي تصريحه الخاص ابتداءً من 10.000 يورو، دخولًا وخروجًا. وهو غير التصريح التونسي: قم بالاثنين.'] },
  { id: 'other_back', when: 'after', if: (f) => !f.eu, title: ['Rules of the country you go back to', 'Règles du pays où vous rentrez', 'قواعد البلد الذي تعود إليه'],
    do: ['We only read those of the European Union. Look at your country’s customs site for food, gifts, cash and pets before you pack.', 'Nous n’avons lu que celles de l’Union européenne. Regardez le site de la douane de votre pays pour la nourriture, les cadeaux, l’argent et les animaux avant de faire vos valises.', 'لم نقرأ إلا قواعد الاتحاد الأوروبي. انظر موقع ديوانة بلدك بخصوص الطعام والهدايا والمال والحيوانات قبل إعداد حقائبك.'] },
];
export const stepIds = steps.map(({ id }) => id);

const desks: Record<(typeof ways)[number], Text> = {
  plane: ['Airports of Tunis-Carthage and Djerba-Zarzis; Monastir in season', 'Aéroports de Tunis-Carthage et Djerba-Zarzis ; Monastir en saison', 'مطارا تونس قرطاج وجربة جرجيس، والمنستير في الموسم'],
  ferry: ['Ports of La Goulette, Radès and Zarzis; on board Tanit and Carthage in summer', 'Ports de La Goulette, Radès et Zarzis ; à bord du Tanit et du Carthage en été', 'موانئ حلق الوادي ورادس وجرجيس، وعلى متن تانيت وقرطاج صيفًا'],
  road: ['Ras Jedir (border with Libya)', 'Ras Jedir (frontière libyenne)', 'رأس جدير (الحدود الليبية)'],
};

const bring: [Text, ((facts: Facts) => boolean)?][] = [
  [['Tunisian passport, and the old one if it is new', 'Passeport tunisien, et l’ancien s’il est neuf', 'جواز السفر التونسي، والقديم إن كان جديدًا']],
  [['Residence card or passport of the country where you live', 'Titre de séjour ou passeport du pays où vous vivez', 'بطاقة الإقامة أو جواز البلد الذي تعيش فيه']],
  [['Tunisian identity card', 'Carte d’identité tunisienne', 'بطاقة التعريف التونسية']],
  [['List of what you bring, and the invoices', 'Liste de ce que vous apportez, et les factures', 'قائمة ما تجلبه والفواتير']],
  [['Prescriptions', 'Ordonnances', 'الوصفات الطبية']],
  [['Form SE 351-04 if you have it, or the travel insurance', 'Formulaire SE 351-04 si vous l’avez, ou l’assurance voyage', 'الاستمارة SE 351-04 إن كانت لديك، أو تأمين السفر'], (f) => f.lives_in === 'france'],
  [['Your health fund’s form, or the travel insurance', 'Formulaire de votre caisse, ou assurance voyage', 'استمارة صندوقك الصحي أو تأمين السفر'], (f) => f.lives_in !== 'france'],
  [['Car: registration, international insurance card, driving licence', 'Voiture : carte grise, carte internationale d’assurance, permis de conduire', 'السيارة: البطاقة الرمادية وبطاقة التأمين الدولية ورخصة السياقة'], (f) => f.car],
  [['Children: Tunisian passport, birth certificate', 'Enfants : passeport tunisien, acte de naissance', 'الأطفال: جواز سفر تونسي ومضمون ولادة'], (f) => f.children !== 'none'],
  [['Exit permission signed by the Tunisian parent', 'Autorisation de sortie signée par le parent tunisien', 'ترخيص الخروج بإمضاء الوالد التونسي'], (f) => f.children === 'with_other_parent'],
  [['Pet: passport or health certificate, vaccine, blood test result', 'Animal : passeport ou certificat sanitaire, vaccin, résultat du test sanguin', 'الحيوان: جواز أو شهادة صحية، التلقيح، نتيجة تحليل الدم'], (f) => f.pet],
  [['Phone: invoice, both IMEI numbers', 'Téléphone : facture, les deux numéros IMEI', 'الهاتف: الفاتورة ورقما IMEI'], (f) => f.new_phone],
];

/** Monday to Friday, without the public holidays. */
function officeDays(from: string, to: string, off: { from: string; to: string }[]): string[] {
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    if (weekday > 0 && weekday < 6 && !off.some((one) => one.from <= day && day <= one.to)) days.push(day);
  }
  return days;
}

export async function comingHome(given: Deps, ask: Ask): Promise<HomeAnswer> {
  const deps = fetchOnce(given);
  const today = tunisNow(deps.now()).date;
  const { arrival, departure, language } = ask;
  if (departure < arrival) throw new ToolError('The user cannot leave before they arrive. Ask for the right dates.');
  if (departure < today) throw new ToolError('This trip is already over. Ask for the dates of the next one.');
  if (departure > span.to) throw new ToolError(`Our calendar stops on ${span.to}. Say so; do not guess.`);
  const days = daysBetween(arrival, departure) + 1;
  if (days > longest) throw new ToolError('More than a year is no longer a visit. For someone who moves back for good, use tunisia_customs with household or car.');

  const visit = customs({ topic: 'visit_car', arrival }, today);
  const permitEnds = visit.dates.find(({ what }) => what === 'permit_until')!.date;
  const cashRules = customs({ topic: 'cash' }, today).cash!;
  const facts: Facts = { ...ask, today, permitEnds, eu: ask.lives_in !== 'other' };
  const say = (text: Text) => text[languages.indexOf(language)]!;
  const show = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString({ en: 'en-GB', fr: 'fr-FR', ar: 'ar-TN-u-nu-latn' }[language], { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

  const inside = (one: { from: string; to: string }) => one.to >= arrival && one.from <= departure;
  const here = arrival < today; // the first two parts are behind them, except what can still be put right
  const holidays = upcoming(arrival, 20).filter(inside);
  const ramadan = timetable.ramadan.find(inside);
  const start = arrival > today ? arrival : today;
  const open = officeDays(start, departure, holidays);
  const near = daysBetween(today, arrival) <= strikeAhead;

  const [rate, strikes] = await Promise.all([
    ask.cash === undefined ? null : rateOf(deps, ask.cash_currency).catch((error: unknown) => {
      if (error instanceof ToolError) return null; // the checklist is still worth having
      throw error;
    }),
    near ? strikesOn(deps, today, [...new Set([arrival, departure])].filter((day) => day >= today), [], ['transport', 'general']) : null,
  ]);
  const dinars = rate && Math.round(ask.cash! * rate.rate);
  const money = ask.cash === undefined ? null : {
    amount: ask.cash, currency: ask.cash_currency, dinars, rate_date: rate?.date ?? null,
    must_declare: dinars === null ? null : dinars >= cashRules.declare_from, declare_to_take_back: dinars === null ? null : dinars > cashRules.declare_to_take_back_over,
  };
  const spent = ask.days_in_tunisia;
  const year = spent === undefined ? null : { total: spent + days, most: stayMost, over: spent + days > stayMost };
  const expiry = ask.passport_expiry;
  const gifts = ask.gifts_value === undefined ? null : customs({ topic: 'gifts', value: ask.gifts_value }, today);

  const count = (value: number) => value.toLocaleString({ en: 'en-GB', fr: 'fr-FR', ar: 'ar-TN-u-nu-latn' }[language]);
  const warnings: Text[] = [];
  if (expiry && expiry <= departure) {
    const end = show(expiry);
    warnings.push([`The Tunisian passport ends on ${end}, before you leave Tunisia. You need a valid one to come in and to go out.`, `Le passeport tunisien expire le ${end}, avant votre départ de Tunisie. Il en faut un valide pour entrer et pour sortir.`, `ينتهي جواز السفر التونسي يوم ${end}، قبل مغادرتك تونس. تحتاج إلى جواز صالح للدخول والخروج.`]);
  }
  if (spent !== undefined && spent > stayMost) warnings.push([`${spent} days in Tunisia in the last year is over ${stayMost}: the tax-free 5,000 dinars do not apply on this trip.`, `${spent} jours en Tunisie en un an, c’est plus que ${stayMost} : les 5 000 dinars sans taxe ne s’appliquent pas à ce voyage.`, `${spent} يومًا في تونس خلال السنة الأخيرة أكثر من ${stayMost}: لا ينطبق إعفاء 5000 دينار على هذه السفرة.`]);
  else if (year?.over) warnings.push([`With this stay you reach about ${year.total} days in Tunisia in a year. Over ${stayMost}, you can lose the tax-free 5,000 dinars on the next trip, and the right to bring a car (FCR).`, `Avec ce séjour, vous arrivez à environ ${year.total} jours en Tunisie en un an. Au-delà de ${stayMost}, vous pouvez perdre les 5 000 dinars sans taxe au prochain voyage, et le droit à la voiture (FCR).`, `بهذه الإقامة تبلغ نحو ${year.total} يومًا في تونس خلال سنة. وفوق ${stayMost} يومًا قد تفقد إعفاء 5000 دينار في السفرة القادمة وحقك في توريد سيارة (FCR).`]);
  if (ask.car && departure > permitEnds) {
    const end = show(permitEnds);
    warnings.push([`The first car permit ends about ${end}, before you leave: renew it in time.`, `La première autorisation de la voiture finit vers le ${end}, avant votre départ : renouvelez-la à temps.`, `تنتهي رخصة السيارة الأولى نحو ${end}، قبل سفرك: جدّدها في الوقت.`]);
  }
  if (here && (money?.must_declare || money?.declare_to_take_back)) warnings.push([`Your cash is worth about ${count(dinars!)} dinars. Without the declaration stamped on the way in, you may only take 5,000 dinars’ worth out again: ask customs before you travel.`, `Votre argent vaut environ ${count(dinars!)} dinars. Sans la déclaration visée à l’entrée, vous ne pouvez ressortir que la valeur de 5 000 dinars : demandez à la douane avant de voyager.`, `يساوي مالك نحو ${count(dinars!)} دينار. ومن دون التصريح المؤشر عند الدخول لا يمكنك إخراج أكثر مما يعادل 5000 دينار: اسأل الديوانة قبل السفر.`]);
  else if (money?.must_declare) warnings.push([`Your cash is worth about ${count(dinars!)} dinars: you must declare it on the way in.`, `Votre argent vaut environ ${count(dinars!)} dinars : la déclaration à l’entrée est obligatoire.`, `يساوي مالك نحو ${count(dinars!)} دينار: التصريح به عند الدخول واجب.`]);
  else if (money?.declare_to_take_back) warnings.push([`Your cash is worth about ${count(dinars!)} dinars. Declare it on the way in, or you may only take 5,000 dinars’ worth out again.`, `Votre argent vaut environ ${count(dinars!)} dinars. Déclarez-le à l’entrée, sinon vous ne pourrez ressortir que la valeur de 5 000 dinars.`, `يساوي مالك نحو ${count(dinars!)} دينار. صرّح به عند الدخول، وإلا فلن يمكنك إخراج أكثر مما يعادل 5000 دينار.`]);
  if (gifts?.above_it) warnings.push([`Presents and belongings are ${count(gifts.above_it)} dinars over the tax-free 5,000. Ask customs how that part is taxed.`, `Cadeaux et effets dépassent de ${count(gifts.above_it)} dinars les 5 000 sans taxe. Demandez à la douane comment cette partie est taxée.`, `تتجاوز الهدايا والأمتعة حد 5000 دينار بمقدار ${count(gifts.above_it)} دينار. اسأل الديوانة كيف يُحتسب الأداء على هذا الجزء.`]);
  if (ask.children === 'with_other_parent') warnings.push(['The children need a permission to leave Tunisia, signed by the Tunisian parent.', 'Les enfants ont besoin d’une autorisation de sortie de Tunisie, signée par le parent tunisien.', 'يحتاج الأطفال إلى ترخيص للخروج من تونس، يمضيه الوالد التونسي.']);
  if (!open.length) warnings.push(['No public office is open during this stay. Do your papers at the consulate.', 'Aucune administration n’est ouverte pendant ce séjour. Faites vos papiers au consulat.', 'لا توجد إدارة عمومية مفتوحة خلال هذه الإقامة. أنجز أوراقك في القنصلية.']);
  if (ask.pet && facts.eu && !here) warnings.push(['The animal needs its rabies blood test before it leaves the EU, or it may have to wait 90 days to go back.', 'L’animal doit faire son test sanguin de la rage avant de quitter l’UE, sinon il peut devoir attendre 90 jours pour rentrer.', 'يجب إجراء تحليل دم داء الكلب للحيوان قبل مغادرة الاتحاد الأوروبي، وإلا فقد ينتظر 90 يومًا للعودة.']);

  const dates = [
    ...(expiry ? [{ what: 'passport_ends' as const, date: expiry }] : []),
    ...(ask.new_phone ? [{ what: 'phone_by' as const, date: addDays(arrival, phoneDays) }] : []),
    ...(ask.car ? [{ what: 'car_permit_ends' as const, date: permitEnds }] : []),
    ...(ask.cash === undefined ? [] : [{ what: 'cash_declaration_ends' as const, date: permitEnds }]), // 3 months from the entry too
    ...(open.length ? [{ what: 'last_office_day' as const, date: open.at(-1)! }] : []),
  ].sort((a, b) => a.date.localeCompare(b.date)).map((one) => ({ ...one, days_left: daysBetween(today, one.date) }));

  return {
    arrival, departure, days,
    warnings: warnings.map(say),
    dates, money,
    days_in_a_year: year,
    during: {
      holidays: holidays.map((one) => ({ name: { en: one.name, fr: one.name_fr, ar: one.name_ar }[language], from: one.from, to: one.to, estimated: one.estimated })),
      ramadan: ramadan ? { from: ramadan.from, to: ramadan.to, estimated: ramadan.estimated } : null,
      office_days: open.length,
      summer_hours: [arrival, departure].some((day) => /-0[78]-/.test(day)) || (arrival.slice(5) < '07-01' && departure.slice(5) > '08-31'),
    },
    strikes, strikes_looked_up: near,
    steps: steps.filter((step) => (!step.if || step.if(facts)) && (!here || step.id === 'renew' || step.id === 'child_permission' || (step.when !== 'before' && step.when !== 'border'))).map((step) => ({
      when: here && step.when === 'before' ? ('stay' as const) : step.when,
      id: step.id, title: say(step.title), do: say(step.do), by: step.by?.(facts) ?? null,
      source_name: step.page ? pages[step.page].name : null, source_url: step.page ? pages[step.page].url : null,
    })),
    bring: bring.filter(([, fits]) => !fits || fits(facts)).map(([text]) => say(text)),
    help: {
      name: say(['Office des Tunisiens à l’Étranger (OTE)', 'Office des Tunisiens à l’Étranger (OTE)', 'ديوان التونسيين بالخارج']),
      free_in_tunisia: '80 100 227', from_abroad: '+216 71 343 665', desks: [say(desks[ask.way])], source_url: pages.ote.url,
    },
    checked_on: checked,
    source: { name: 'Tunisian Customs, OTE, E-Consulat, CTN, European Union, Tunisian press: named on each step', url: 'https://www.douane.gov.tn/retour-provisoire/', licence: 'Public information of administrations; reused as facts with its source' },
    freshness: 'published',
    notes: [
      ...(today > addDays(checked, 180) ? ['These rules were read more than six months ago: tell the user to check the links first.'] : []),
      'Say the warnings first, then the steps in order. Each rule has its link; a step without one is our own advice. Officers at the border decide on each case.',
      ...(here ? ['The user is already in Tunisia: the steps for before the trip and for the way in are left out.'] : []),
      'Everything here is for one adult who has lived abroad for a year or more. Do not add a rule, a fee or a phone number from memory.',
      ...(money ? [money.dinars === null ? 'No exchange rate was available, so the cash was not compared with the limits. Say so; the limits are in dinars.' : `Cash was changed at the central bank rate of ${money.rate_date}. Customs can use another rate: near a limit, declare.`] : []),
      ...(year ? ['The count of days is a simple sum. Customs count the days in the passport, over any 365 days.'] : []),
      ...(near ? [strikes?.list.length ? lastMinute : strikes ? 'Strikes: none was found for these days. Never say that there is none.' : 'Strikes: the newspapers did not answer. Say that strikes could not be checked.'] : [`Strikes are announced shortly before: ask again from ${addDays(arrival, -strikeAhead)}, or use tunisia_strikes.`]),
      ...(ramadan ? ['Part of the stay falls in Ramadan: offices close earlier. See tunisia_ramadan.'] : []),
      ...(facts.eu ? [] : ['Rules for the way back were read for the European Union only. For this country, say that they are not covered.']),
      ...(ask.lives_in === 'other_eu' || ask.lives_in === 'other' ? ['Whether that country has a health agreement with Tunisia was not checked: do not say that there is none.'] : []),
      'Not covered: prices and seats of flights and ferries, how long a foreign driving licence may be used, military service, visas of other countries.',
      'For more: tunisia_customs (a car to keep under the FCR, furniture), tunisia_paperwork (each paper), tunisia_phone_plans (a SIM), tunisia_trip (from the port or airport home), tunisia_exchange_rate.',
    ],
  };
}

export function registerComingHome(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_coming_home',
    {
      title: 'Coming home to Tunisia for a visit',
      description:
        'A checklist made for one trip of a Tunisian who lives abroad: what to do before leaving, at the border, during the stay, on the way out and back in Europe. It checks the dates and amounts given (passport, car permit, cash to declare, gifts, days spent in Tunisia), and lists the public holidays, office days and strikes of the stay. Covers papers for children, health cover, car, phone, pets, the travel stamp and food. ' +
        'For questions like "rawe7 l’été bel karhba, chnowa lazemni n7adher?", "أنا مقيم في فرنسا وراجع لتونس، شنوة لازمني؟" or "Je rentre en Tunisie en août avec ma voiture et 8000 euros, que dois-je préparer ?". ' +
        'Ask for the two dates, the country and how they travel. Do not ask for a passport or card number. For one rule only, or for a car to keep (FCR), use tunisia_customs.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (ask) => {
      const structuredContent = await comingHome(deps, ask);
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
