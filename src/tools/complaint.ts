import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance } from '../core.ts';
import { languages } from './paperwork.ts';
import { point } from './places.ts';

// Each office, number and time limit below was read on this date, on the page named next to it.
const checked = '2026-12-31';
type Language = (typeof languages)[number];
type Text = readonly [en: string, fr: string, ar: string];
interface Page { name: string; url: string }

const jurisite = 'https://www.jurisitetunisie.com/tunisie/codes';
const pages = {
  contact: { name: 'Ministry of Trade, contact page', url: 'https://www.commerce.gov.tn/contact' },
  disputes: { name: 'Ministry of Trade, consumer disputes', url: 'https://www.commerce.gov.tn/Reglement-r%C3%A9clamations-consommateurs' },
  rights: { name: 'Ministry of Trade, consumer rights', url: 'https://www.commerce.gov.tn/droit-consom-commerce' },
  trade: { name: 'Tunisie Numérique, on the trade inspection (September 2026)', url: 'https://www.tunisienumerique.com/controle-economique-7953-infractions-relevees-septembre-2026/' },
  shopping: { name: 'Law 2000-83 on electronic commerce', url: 'https://www.cmf.tn/sites/default/files/pdfs/reglementation/textes-reference/loi_2000-83_090800_fr.pdf' },
  labour: { name: 'Labour Code', url: `${jurisite}/ct/menu.html` },
  judge: { name: 'Code of civil procedure, articles 39 and 43 to 49', url: `${jurisite}/cpcc/menu.html` },
  order: { name: 'Code of civil procedure, articles 59 and after', url: `${jurisite}/cpcc/cpcc1055.htm` },
  rent: { name: 'Code of civil procedure, article 23', url: `${jurisite}/cpcc/cpcc1015.htm` },
  food: { name: 'Business News, on the food safety authority (February 2026)', url: 'https://businessnews.com.tn/2026/02/11/securite-sanitaire-des-aliments-une-vaste-campagne-de-controle-engagee-avant-le-ramadan/1387743/' },
  steg: { name: 'Webdo, on a claim to STEG (2026)', url: 'https://www.webdo.tn/fr/actualite/national/la-procedure-a-ete-simple-et-rapide-temoigne-un-commercant-indemnise-par-la-steg/402456/' },
  sonede: { name: 'SONEDE', url: 'https://www.sonede.com.tn/' },
  telecom: { name: 'Instance Nationale des Télécommunications', url: 'https://www.intt.tn/fr/index.php?typeactu=93&actu=692' },
  bank: { name: 'Observatoire de l’Inclusion Financière (Central Bank)', url: 'https://oif.tn/reclamation-et-mediation/' },
  insurance: { name: 'Comité Général des Assurances', url: 'https://www.cga.gov.tn/index.php?id=100' },
  state: { name: 'Tuniscope, reminder by the government (July 2025)', url: 'https://www.tuniscope.com/article/409851/administration/quotdien/administration-005109' },
  court: { name: 'Law 72-40 on the administrative court, articles 35 to 37', url: 'https://www.icj.org/wp-content/uploads/2015/02/Tunisia-Loi-72-40-FRA.pdf' },
  police: { name: 'Code of criminal procedure, article 18', url: `${jurisite}/cpp/cpp1015.htm` },
  women: { name: 'Tuniscope, on the 1899 line (October 2026)', url: 'https://www.tuniscope.com/article/443243/actualites/societe/violence-174011' },
  child: { name: 'Tuniscope, ministry note on the 1809 line (May 2026)', url: 'https://www.tuniscope.com/article/431127/societe/actualites/le-ministere-de-la-famille-de-la-femme-de-l-enfance-et-des-personnes-agees-105514' },
  urgent: { name: 'Tuniscope, emergency numbers (July 2026)', url: 'https://www.tuniscope.com/article/436747/actu-arabe/arabe/numero-tunisie-102614' },
} satisfies Record<string, Page>;

interface Step { who: Text; how: Text; phones?: readonly string[]; email?: string; online?: string; /** Left out when the step is our own advice, not something a source says. */ page?: Page; regional?: true }
interface Route { title: Text; steps: Step[]; bring: Text[]; limits?: { rule: Text; page: Page }[]; urgent?: { say: Text; phones: readonly string[]; page: Page }; notes: string[] }

/** The regional trade offices, from the ministry's contact page. */
export const tradeOffices: Record<string, readonly string[]> = {
  Tunis: ['71 893 445', '71 847 067'], Ariana: ['71 821 163'], Manouba: ['71 607 250'], 'Ben Arous': ['71 310 971'], Bizerte: ['72 435 333'], Nabeul: ['72 285 357'],
  Zaghouan: ['72 675 944'], Béja: ['78 451 577'], Jendouba: ['78 601 225'], 'Le Kef': ['78 223 668'], Siliana: ['78 871 681'], Sousse: ['73 225 115', '73 205 303'],
  Monastir: ['73 464 240'], Mahdia: ['73 671 057'], Kairouan: ['77 270 461'], Kasserine: ['77 474 675'], 'Sidi Bouzid': ['76 630 862'], Sfax: ['74 405 210'],
  Gafsa: ['76 221 488'], Tozeur: ['76 461 055'], Kébili: ['75 493 737'], Gabès: ['75 271 467'], Médenine: ['75 640 697'], Tataouine: ['75 861 775'],
};

const regional: Step = {
  who: ['The regional trade office', 'La direction régionale du commerce', 'الإدارة الجهوية للتجارة'],
  how: ['Outside the capital, this is where the ministry sends consumers.', 'Hors de la capitale, c’est là que le ministère oriente les consommateurs.', 'داخل الجمهورية، توجّه الوزارة المستهلكين إلى هذه الإدارة.'],
  page: pages.contact, regional: true,
};
const consumerService: Step = {
  who: ['The consumer service of the Ministry of Trade', 'Le service des relations avec le consommateur, ministère du Commerce', 'مصلحة العلاقات مع المستهلك بوزارة التجارة'],
  how: ['It settles disputes between buyers and shops or service providers. Fill in its complaint form and attach your papers.', 'Il règle les litiges entre consommateurs et professionnels. Remplissez son formulaire de plainte et joignez vos pièces.', 'تتولى فض النزاعات بين المستهلكين والمهنيين. عمّر مطبوعة الشكوى وأرفقها بالوثائق.'],
  phones: ['71 354 455'], online: 'https://commerce.gov.tn/storage/Qualite/%D8%B4%D9%83%D8%A7%D9%8A%D8%A9_1.pdf', page: pages.disputes,
};
const seller: Step = {
  who: ['The seller, in writing', 'Le vendeur, par écrit', 'البائع، كتابيًا'],
  how: ['Say what is wrong and what you want: repair, exchange or money back. Keep a copy.', 'Dites ce qui ne va pas et ce que vous demandez : réparation, échange ou remboursement. Gardez une copie.', 'اذكر المشكل وما تطلبه: إصلاح أو تعويض أو إرجاع الثمن. واحتفظ بنسخة.'],
};
const judge: Step = {
  who: ['The district judge (juge cantonal)', 'Le juge cantonal', 'حاكم الناحية'],
  how: ['For claims up to 7,000 dinars. File a written request at the court office. The judge first tries to make both sides agree. You can go without a lawyer.', 'Pour les demandes jusqu’à 7 000 dinars. Déposez une requête écrite au greffe. Le juge tente d’abord la conciliation. L’avocat n’est pas obligatoire.', 'للمطالب التي لا تتجاوز 7000 دينار. قدّم عريضة كتابية إلى كتابة المحكمة. يحاول الحاكم الصلح أولًا. ولا يُشترط محامٍ.'],
  page: pages.judge,
};
const police: Step = {
  who: ['The police, the National Guard or the public prosecutor', 'La police, la garde nationale ou le procureur', 'الشرطة أو الحرس الوطني أو وكيل الجمهورية'],
  how: ['You can complain out loud at the station: the officer must write it down and sign it with you. You can also write to the prosecutor.', 'Vous pouvez porter plainte de vive voix au poste : l’officier doit la consigner et la signer avec vous. Vous pouvez aussi écrire au procureur.', 'يمكنك تقديم الشكاية شفاهيًا في المركز، وعلى المأمور أن يحرر بها محضرًا ويمضيه معك. ويمكنك أيضًا الكتابة إلى وكيل الجمهورية.'],
  page: pages.police,
};
const portal: Step = {
  who: ['The government’s complaint portal, E-People', 'Le portail de réclamations du gouvernement, E-People', 'البوابة الوطنية «ء-مواطن» التابعة للحكومة'],
  how: ['For any public office that blocks you or does not answer. You can attach papers.', 'Pour toute administration qui vous bloque ou ne répond pas. On peut joindre des pièces.', 'لكل من يواجه صعوبات مع إدارة عمومية. ويمكن رفع الوثائق.'],
  phones: ['1860'], email: 'boc@pm.gov.tn', online: 'https://www.e-people.gov.tn/', page: pages.state,
};
const receipt: Text = ['The receipt or invoice. The seller must give you one if you ask', 'Le ticket ou la facture. Le vendeur doit la donner si vous la demandez', 'الفاتورة أو الوصل. البائع ملزم بتسليمها عند طلبها'];
const pictures: Text = ['Photos: the price shown, the product, the damage', 'Des photos : le prix affiché, le produit, les dégâts', 'صور: السعر المعروض، المنتوج، الأضرار'];
const messages: Text = ['Every letter and message, with its date', 'Tous les courriers et messages, avec leur date', 'كل المراسلات والرسائل مع تواريخها'];
const lastBill: Text = ['Your last bill, with the customer number', 'Votre dernière facture, avec la référence client', 'آخر فاتورة، وفيها مرجع الحريف'];
const police197 = { phones: ['197', '193'], page: pages.urgent } as const;

const routes = {
  work: {
    title: ['Pay, payslip, overtime or dismissal', 'Salaire, fiche de paie, heures sup ou licenciement', 'الأجر أو بطاقة الخلاص أو الساعات الإضافية أو الطرد'],
    steps: [
      { who: ['The labour inspection of your area', 'L’inspection du travail de votre région', 'تفقدية الشغل بجهتك'], how: ['Inspectors check employers and can write up a breach. This is the first door for a pay below the minimum, missing payslips or hours not paid.', 'Les inspecteurs contrôlent les employeurs et peuvent dresser procès-verbal. C’est la première porte pour un salaire sous le minimum, des fiches de paie absentes ou des heures non payées.', 'يراقب المتفقدون المؤجرين ويمكنهم تحرير محاضر. هي الباب الأول عند أجر دون الأدنى أو غياب بطاقات الخلاص أو ساعات غير مدفوعة.'], page: pages.labour },
      { who: ['The labour court (conseil de prud’hommes)', 'Le conseil de prud’hommes', 'دائرة الشغل (مجلس العرف)'], how: ['File a written request at its office, or send it by registered letter. You can go with a colleague of the same trade or a lawyer.', 'Déposez une requête écrite au greffe, ou envoyez-la en recommandé. Vous pouvez être assisté par un salarié du même métier ou un avocat.', 'قدّم عريضة كتابية إلى كتابة المجلس، أو أرسلها برسالة مضمونة الوصول. يمكن أن يساعدك أجير من نفس المهنة أو محامٍ.'], page: pages.labour },
    ],
    bring: [
      ['Your contract, if you have one, and your payslips', 'Le contrat, s’il existe, et les fiches de paie', 'عقد الشغل إن وُجد وبطاقات الخلاص'],
      ['Bank statements or any proof of what you were paid', 'Les relevés bancaires ou toute preuve des paiements', 'كشوفات بنكية أو أي إثبات لما قبضته'],
      ['Your own list of days and hours worked', 'Votre propre relevé des jours et heures travaillés', 'قائمة بالأيام والساعات التي عملتها'],
      ['The full name and address of the employer', 'Le nom complet et l’adresse de l’employeur', 'اسم المؤجر الكامل وعنوانه'],
    ],
    limits: [{ rule: ['One year to claim, counted from the end of the job (articles 147 and 148)', 'Un an pour agir, à partir de la fin du travail (articles 147 et 148)', 'سنة واحدة للمطالبة، تُحسب من نهاية علاقة الشغل (الفصلان 147 و148)'], page: pages.labour }],
    notes: [
      'A payslip taken without protest does not give up what is owed (article 145). To compare a pay with the legal minimum, call tunisia_pay_check first.',
      'No official list of the labour inspection’s addresses and phone numbers could be opened. Do not give one from memory: say to ask at the regional office of social affairs. The ministry announced in September 2026 that workers will be able to send complaints online; no public address was found.',
    ],
  },
  price: {
    title: ['A price too high, not shown, or a forced sale', 'Prix trop élevé, non affiché ou vente forcée', 'سعر مشطّ أو غير معروض أو بيع مشروط'],
    steps: [
      { who: ['The trade inspection (contrôle économique)', 'Le contrôle économique', 'المراقبة الاقتصادية'], how: ['A free number to report a shop. Give the name, the place, the product and the price.', 'Un numéro vert pour signaler un commerce. Donnez le nom, le lieu, le produit et le prix.', 'رقم أخضر للتبليغ عن محل. اذكر الاسم والمكان والمنتوج والسعر.'], phones: ['80 100 191'], page: pages.trade },
      regional,
    ],
    bring: [receipt, pictures, ['The shop’s name and address, and the day', 'Le nom et l’adresse du commerce, et le jour', 'اسم المحل وعنوانه واليوم']],
    notes: ['Many prices are free: a high price is not always against the rules. tunisia_price_check says which rule applies. Never accuse a shop.'],
  },
  product: {
    title: ['A faulty product, a refused guarantee or a bad repair', 'Produit défectueux, garantie refusée ou mauvaise réparation', 'منتوج معيب أو رفض الضمان أو إصلاح رديء'],
    steps: [seller, consumerService, regional, judge],
    bring: [receipt, ['The guarantee, dated, signed and stamped by the seller', 'La garantie, datée, signée et tamponnée par le vendeur', 'وثيقة الضمان مؤرخة وممضاة ومختومة من البائع'], ['The order or delivery slip, and any quote', 'Le bon de commande ou de livraison, et le devis', 'وصل الطلبية أو التسليم والتقديرات المالية'], pictures],
    notes: ['The ministry says the buyer chooses between a repair at the seller’s cost and the money back, when a product does not match (law 92-117, article 17). The consumer organisation (ODC) can also help to settle; no current phone number was confirmed.'],
  },
  online_order: {
    title: ['An online order: late, wrong or to send back', 'Commande en ligne : retard, erreur ou retour', 'شراء عبر الإنترنت: تأخير أو خطأ أو إرجاع'],
    steps: [seller, consumerService, regional, judge],
    bring: [['The order, the advert and the seller’s page, as screenshots', 'La commande, l’annonce et la page du vendeur, en captures d’écran', 'لقطات شاشة للطلبية والإعلان وصفحة البائع'], ['Proof of payment and the delivery slip with its date', 'La preuve de paiement et le bon de livraison daté', 'إثبات الدفع ووصل التسليم مع تاريخه'], messages],
    limits: [
      { rule: ['10 working days after delivery to change your mind and send it back. You pay for the return (article 30)', '10 jours ouvrables après la réception pour se rétracter. Le retour est à vos frais (article 30)', '10 أيام عمل بعد التسلّم للعدول عن الشراء. وتتحمل مصاريف الإرجاع (الفصل 30)'], page: pages.shopping },
      { rule: ['10 working days after delivery to return it if it is not what you ordered or came late (article 31)', '10 jours ouvrables après la livraison pour le rendre s’il n’est pas conforme ou en retard (article 31)', '10 أيام عمل بعد التسليم لإرجاعه إن كان غير مطابق أو متأخرًا (الفصل 31)'], page: pages.shopping },
      { rule: ['The seller then has 10 working days to pay you back', 'Le vendeur a ensuite 10 jours ouvrables pour rembourser', 'ثم للبائع 10 أيام عمل لإرجاع المبلغ'], page: pages.shopping },
    ],
    notes: ['No return for a change of mind on personalised or perishable goods, opened recordings or software, newspapers, or a service already started at the buyer’s request (article 32). If the seller has disappeared, or was never real, use the topic scam.'],
  },
  scam: {
    title: ['An online scam, a fake page or blackmail', 'Arnaque en ligne, fausse page ou chantage', 'تحيّل عبر الإنترنت أو صفحة وهمية أو ابتزاز'],
    steps: [police, { who: ['Your bank or the Post, at once', 'Votre banque ou la Poste, tout de suite', 'البنك أو البريد، فورًا'], how: ['If you gave a card number or a code, ask them to block the card or the account.', 'Si vous avez donné un numéro de carte ou un code, demandez le blocage de la carte ou du compte.', 'إن أعطيت رقم بطاقة أو رمزًا، فاطلب إيقاف البطاقة أو الحساب.'] }],
    bring: [['Screenshots of the page, the profile and the messages', 'Captures d’écran de la page, du profil et des messages', 'لقطات شاشة للصفحة والحساب والرسائل'], ['Proof of payment and the account or phone it went to', 'La preuve de paiement et le compte ou le numéro qui l’a reçu', 'إثبات الدفع والحساب أو الرقم الذي استلمه'], ['The numbers, links and names the person used', 'Les numéros, liens et noms utilisés', 'الأرقام والروابط والأسماء المستعملة']],
    notes: ['A lawyer quoted by La Presse (https://www.lapresse.tn/2026/12/29/escroqueries-numeriques-et-ia-lhypervigilance-est-de-mise/) says these cases go to the National Guard’s cybercrime brigade in El Aouina or to the judicial police, and that tracing people takes time. Never pay again to get money back. Do not name or accuse a person in public.'],
  },
  food_safety: {
    title: ['Unsafe food or a dirty kitchen', 'Aliment dangereux ou cuisine sale', 'أكل غير سليم أو مطبخ غير نظيف'],
    steps: [{ who: ['The food safety authority (INSSPA)', 'L’instance de sécurité sanitaire des aliments (INSSPA)', 'الهيئة الوطنية للسلامة الصحية للمنتجات الغذائية'], how: ['A free number to report a shop, a restaurant or a product.', 'Un numéro vert pour signaler un commerce, un restaurant ou un produit.', 'رقم أخضر للتبليغ عن محل أو مطعم أو منتوج.'], phones: ['80 106 977'], page: pages.food }],
    bring: [['The food or its package, with the date and batch number', 'L’aliment ou son emballage, avec la date et le numéro de lot', 'المنتوج أو غلافه مع التاريخ ورقم الدفعة'], receipt, ['The place, the day and the hour, and who else was ill', 'Le lieu, le jour et l’heure, et qui d’autre est malade', 'المكان واليوم والساعة ومن مرض أيضًا'], ['The doctor’s paper, if someone was ill', 'Le certificat du médecin, si quelqu’un est malade', 'شهادة الطبيب إن مرض أحد']],
    urgent: { say: ['Someone is seriously ill: call an ambulance first', 'Quelqu’un va très mal : appelez d’abord le SAMU', 'إن كان أحد في حالة خطيرة: اتصل بالإسعاف أولًا'], phones: ['190'], page: pages.urgent },
    notes: [],
  },
  power: {
    title: ['An electricity or gas bill, or an appliance damaged by the current', 'Facture d’électricité ou de gaz, ou appareil abîmé par le courant', 'فاتورة كهرباء أو غاز أو جهاز أفسده التيار'],
    steps: [
      { who: ['Your STEG office, or its call centre', 'Votre agence STEG, ou son centre d’appel', 'فرع الستاغ أو مركز النداء'], how: ['At the counter, by phone or in the online customer area. Write down the number of your complaint.', 'Au guichet, par téléphone ou dans l’espace client en ligne. Notez la référence de la réclamation.', 'في الشباك أو بالهاتف أو عبر فضاء الحرفاء. سجّل مرجع الشكوى.'], phones: ['71 239 222'], page: pages.steg },
      portal,
    ],
    bring: [lastBill, ['The number on your meter today, with a photo', 'Le relevé du compteur aujourd’hui, avec une photo', 'رقم العداد اليوم مع صورة'], ['For a damaged appliance: its invoice or the repair invoice', 'Pour un appareil abîmé : sa facture ou celle de la réparation', 'لجهاز متضرر: فاتورة شرائه أو فاتورة إصلاحه']],
    urgent: { say: ['Fire risk, gas smell or a fallen cable: STEG emergencies', 'Risque d’incendie, odeur de gaz ou câble tombé : urgences STEG', 'خطر حريق أو رائحة غاز أو سلك ساقط: طوارئ الستاغ'], phones: ['80 100 444'], page: pages.steg },
    notes: ['For damage, report it fast and let STEG see it before the repair if you can. One shopkeeper was paid 70 % of the damage in 2026; that is one case, not a rule. No time limit was found: say so. tunisia_bills works out what a bill should be.'],
  },
  water: {
    title: ['A water bill, a leak or bad water', 'Facture d’eau, fuite ou eau de mauvaise qualité', 'فاتورة ماء أو تسرب أو ماء رديء'],
    steps: [{ who: ['SONEDE, free number or your local office', 'La SONEDE, numéro vert ou agence locale', 'الصوناد، الرقم الأخضر أو الفرع المحلي'], how: ['Call or go to the office. Write down the number of your complaint.', 'Appelez ou allez à l’agence. Notez la référence de la réclamation.', 'اتصل أو اذهب إلى الفرع. وسجّل مرجع الشكوى.'], phones: ['80 100 319'], page: pages.sonede }, portal],
    bring: [lastBill, ['The number on your meter today, with a photo', 'Le relevé du compteur aujourd’hui, avec une photo', 'رقم العداد اليوم مع صورة'], pictures],
    notes: ['Only the free number was confirmed on SONEDE’s site. No official procedure or time limit for a disputed bill was found: say so. tunisia_bills works out what a bill should be.'],
  },
  telecom: {
    title: ['Phone or internet: slow, cut or wrongly billed', 'Téléphone ou internet : lent, coupé ou mal facturé', 'هاتف أو إنترنت: بطء أو انقطاع أو فوترة خاطئة'],
    steps: [
      { who: ['Your operator, in writing', 'Votre opérateur, par écrit', 'المشغّل، كتابيًا'], how: ['Ask for a complaint number. The regulator will want to know what you were told.', 'Demandez un numéro de réclamation. Le régulateur voudra savoir ce qu’on vous a répondu.', 'اطلب رقم الشكوى. سيسألك الهيكل المنظم عمّا أجابوك به.'] },
      { who: ['The telecom regulator (INT)', 'L’Instance Nationale des Télécommunications (INT)', 'الهيئة الوطنية للاتصالات'], how: ['It has a page for complaints against an operator.', 'Elle a une page pour les réclamations contre un opérateur.', 'لها صفحة لتقديم الشكاوى ضد المشغّلين.'], email: 'contact@intt.tn', online: 'http://www.intt-info-conso.tn/Reclamations', page: pages.telecom },
    ],
    bring: [['Your number or line reference, and the contract', 'Votre numéro ou référence de ligne, et le contrat', 'رقمك أو مرجع الخط والعقد'], ['The bills or the top-ups you dispute', 'Les factures ou recharges contestées', 'الفواتير أو الشحنات محل الخلاف'], ['For a slow line: speed tests with day and hour', 'Pour une ligne lente : des tests de débit avec jour et heure', 'لخط بطيء: قياسات للسرعة مع اليوم والساعة'], messages],
    notes: ['The regulator’s site links to that complaint page, but it did not open from our server on the day we checked. If it does not work for the user, write to the email. No legal time to answer was found.'],
  },
  bank: {
    title: ['A bank: fees, card, loan or account', 'Banque : frais, carte, crédit ou compte', 'بنك: عمولات أو بطاقة أو قرض أو حساب'],
    steps: [
      { who: ['Your bank, in writing', 'Votre banque, par écrit', 'بنكك، كتابيًا'], how: ['This step is required before the mediator. Keep proof of the date.', 'Cette étape est obligatoire avant le médiateur. Gardez la preuve de la date.', 'هذه المرحلة إجبارية قبل الموفّق. احتفظ بما يثبت التاريخ.'], page: pages.bank },
      { who: ['The bank mediator, free', 'Le médiateur bancaire, gratuit', 'الموفّق البنكي، مجانًا'], how: ['Send a written request with your papers. The address is on your bank statement. The mediator suggests a solution; either side can refuse it.', 'Envoyez une requête écrite avec vos pièces. L’adresse est sur le relevé de compte. Il propose une solution, que chacun peut refuser.', 'أرسل طلبًا كتابيًا مع الوثائق. العنوان موجود في كشف الحساب. يقترح الموفّق حلًا ويمكن لكل طرف رفضه.'], online: 'https://oif.tn/liste-des-mediateurs/', page: pages.bank },
      { who: ['Not sure who? The Central Bank’s observatory (OIF)', 'Vous ne savez pas à qui écrire ? L’Observatoire de la Banque centrale (OIF)', 'لا تعرف لمن تكتب؟ مرصد الاندماج المالي بالبنك المركزي'], how: ['It passes your complaint to the right place. It does not decide.', 'Il transmet votre réclamation au bon endroit. Il ne tranche pas.', 'يوجّه شكواك إلى الجهة المعنية ولا يبتّ فيها.'], email: 'oif@bct.gov.tn', online: 'https://oif.tn/reclamation-et-mediation/', page: pages.bank },
    ],
    bring: [['Your letter to the bank and its answer, if any', 'Votre lettre à la banque et sa réponse, s’il y en a une', 'رسالتك إلى البنك وجوابه إن وُجد'], ['The statement, with the line you dispute', 'Le relevé, avec la ligne contestée', 'كشف الحساب مع العملية محل الخلاف'], ['The contract or the fee list', 'Le contrat ou la liste des tarifs', 'العقد أو قائمة التعريفات']],
    limits: [{ rule: ['No good answer after 15 working days: you can go to the mediator', 'Pas de réponse satisfaisante après 15 jours ouvrables : vous pouvez saisir le médiateur', 'بعد 15 يوم عمل دون جواب مُرضٍ: يمكنك اللجوء إلى الموفّق'], page: pages.bank }],
    notes: ['The mediator stops once a court case has started. Going to court stays possible at any time. tunisia_bank_fees gives the published fees.'],
  },
  insurance: {
    title: ['An insurance company that does not pay', 'Une assurance qui ne paie pas', 'شركة تأمين لا تدفع'],
    steps: [
      { who: ['Your insurer, in writing', 'Votre assureur, par écrit', 'شركة التأمين، كتابيًا'], how: ['Ask for the reason for the refusal or the delay. Keep proof of the date.', 'Demandez le motif du refus ou du retard. Gardez la preuve de la date.', 'اطلب سبب الرفض أو التأخير. واحتفظ بما يثبت التاريخ.'] },
      { who: ['The insurance authority (CGA)', 'Le Comité Général des Assurances (CGA)', 'الهيئة العامة للتأمين'], how: ['It watches over insurers. Call to ask how to send your file.', 'Il contrôle les assureurs. Appelez pour savoir comment envoyer votre dossier.', 'تراقب شركات التأمين. اتصل لمعرفة كيفية إرسال ملفك.'], phones: ['71 903 605', '71 902 659'], page: pages.insurance },
    ],
    bring: [['The contract and the claim number', 'Le contrat et le numéro de sinistre', 'العقد ورقم الحادث'], ['The accident report and the expert’s report', 'Le constat et le rapport d’expertise', 'محضر المعاينة وتقرير الخبير'], messages],
    notes: ['No official time limit or insurance mediator was found for Tunisia: say so, do not guess.'],
  },
  rent: {
    title: ['A landlord or a tenant: deposit, rent, repairs', 'Propriétaire ou locataire : caution, loyer, travaux', 'مالك أو مكترٍ: الضمان أو الكراء أو الإصلاحات'],
    steps: [
      { who: ['The other person, in writing', 'L’autre partie, par écrit', 'الطرف الآخر، كتابيًا'], how: ['Say what you ask for and by which date. A letter served by a bailiff (huissier) is stronger proof.', 'Dites ce que vous demandez et pour quelle date. Une lettre remise par huissier est une preuve plus forte.', 'اذكر ما تطلبه والأجل. والتنبيه بواسطة عدل منفّذ حجة أقوى.'] },
      judge,
    ],
    bring: [['The lease, or anything that shows the agreement', 'Le bail, ou tout ce qui montre l’accord', 'عقد الكراء أو ما يثبت الاتفاق'], ['Rent receipts or transfers, and proof of the deposit', 'Quittances ou virements, et preuve de la caution', 'وصولات الكراء أو التحويلات وإثبات الضمان'], ['Photos of the place, coming in and going out', 'Photos du logement, à l’entrée et à la sortie', 'صور المحل عند الدخول والخروج'], messages],
    limits: [{ rule: ['For a lease that nobody disputes, the value of the case is one year of rent. Above 7,000 dinars it goes to the court of first instance, where a lawyer is required', 'Pour un bail non contesté, la valeur du litige est un an de loyer. Au-delà de 7 000 dinars, c’est le tribunal de première instance, avec avocat obligatoire', 'في كراء غير منازع فيه، تُقدّر قيمة النزاع بمعلوم الكراء السنوي. وما فوق 7000 دينار من اختصاص المحكمة الابتدائية حيث المحامي وجوبي'], page: pages.rent }],
    notes: ['No public office settles rent disputes, as far as we found: it is the judge. Old protected leases (law 76-35), shop leases and evictions have their own rules that are not covered here: tell the user to see a lawyer.'],
  },
  money_owed: {
    title: ['Someone owes you money', 'Quelqu’un vous doit de l’argent', 'شخص مدين لك بمال'],
    steps: [
      { who: ['The person, through a bailiff (huissier)', 'La personne, par huissier', 'المدين، بواسطة عدل منفّذ'], how: ['Above 150 dinars, the law asks for this notice before an order to pay. It gives 5 days.', 'Au-delà de 150 dinars, la loi exige cette sommation avant l’injonction de payer. Elle laisse 5 jours.', 'فوق 150 دينارًا يشترط القانون هذا التنبيه قبل الأمر بالدفع. ويمنح 5 أيام.'], page: pages.order },
      { who: ['The district judge, for an order to pay (injonction de payer)', 'Le juge cantonal, pour une injonction de payer', 'حاكم الناحية، لطلب أمر بالدفع'], how: ['For a fixed amount from a contract, a cheque or a bill of exchange, up to 7,000 dinars. Go to the court where the person lives.', 'Pour un montant fixe issu d’un contrat, d’un chèque ou d’une traite, jusqu’à 7 000 dinars. Au tribunal du domicile du débiteur.', 'لمبلغ محدد ناتج عن عقد أو شيك أو كمبيالة، إلى حد 7000 دينار. لدى محكمة مقر المدين.'], page: pages.order },
      judge,
    ],
    bring: [['The paper that shows the debt: contract, cheque, bill, signed note', 'Le titre de la dette : contrat, chèque, traite, reconnaissance signée', 'ما يثبت الدين: عقد أو شيك أو كمبيالة أو اعتراف ممضى'], ['The bailiff’s notice', 'La sommation de l’huissier', 'محضر التنبيه'], ['The person’s full name and address', 'Le nom complet et l’adresse de la personne', 'اسم المدين الكامل وعنوانه'], messages],
    notes: ['The amounts come from the code as published on jurisitetunisie.com. Say that the court office can confirm them. Above 7,000 dinars it is the court of first instance, with a lawyer.'],
  },
  administration: {
    title: ['A public office that refuses or does not answer', 'Une administration qui refuse ou ne répond pas', 'إدارة عمومية ترفض أو لا تجيب'],
    steps: [
      { who: ['The office itself, in writing', 'L’administration elle-même, par écrit', 'الإدارة نفسها، كتابيًا'], how: ['Ask it to change its decision, and keep the stamped copy or the postal receipt. Many offices have a citizen relations desk.', 'Demandez-lui de revoir sa décision, et gardez la copie tamponnée ou le reçu postal. Beaucoup ont un bureau des relations avec le citoyen.', 'اطلب مراجعة القرار واحتفظ بالنسخة المختومة أو وصل البريد. ولكثير من الإدارات مكتب للعلاقات مع المواطن.'], page: pages.court },
      portal,
      { who: ['The administrative court', 'Le tribunal administratif', 'المحكمة الإدارية'], how: ['To cancel a decision. You can file it without a lawyer, at the court office or by registered letter.', 'Pour annuler une décision. Sans avocat obligatoire, au greffe ou en recommandé.', 'لإلغاء قرار. دون وجوب محامٍ، لدى كتابة المحكمة أو برسالة مضمونة الوصول.'], page: pages.court },
    ],
    bring: [['The decision you dispute, with the day you got it', 'La décision contestée, avec la date de réception', 'القرار محل الاعتراض مع تاريخ تسلّمه'], ['Your request and the proof that you sent it', 'Votre demande et la preuve de son envoi', 'مطلبك وما يثبت إرساله'], ['The papers you gave the office', 'Les pièces remises à l’administration', 'الوثائق التي سلّمتها للإدارة']],
    limits: [
      { rule: ['Two months from the decision to go to the administrative court. A written request to the office in that time stops the clock (article 37)', 'Deux mois après la décision pour saisir le tribunal administratif. Un recours écrit à l’administration dans ce délai l’interrompt (article 37)', 'شهران من القرار للجوء إلى المحكمة الإدارية. والتظلم الكتابي لدى الإدارة خلال هذا الأجل يقطعه (الفصل 37)'], page: pages.court },
      { rule: ['Two months without an answer to that request count as a no. You then have two more months for the court', 'Deux mois sans réponse à ce recours valent refus. Vous avez alors deux mois de plus pour le tribunal', 'سكوت الإدارة شهرين عن التظلم يُعد رفضًا. ولك بعدها شهران للجوء إلى المحكمة'], page: pages.court },
    ],
    notes: ['This also covers a public hospital, a school or a town hall as an office. The portal is announced by the government, but it could not be opened from our server on the day we checked. The copy of the law read here includes changes up to 2011: tell the user to confirm the two months with the court office. Regulatory decrees need a lawyer.'],
  },
  corruption: {
    title: ['A bribe or corruption', 'Un pot-de-vin ou de la corruption', 'رشوة أو فساد'],
    steps: [
      police,
      portal,
    ],
    bring: [['What happened, with day, place and office', 'Les faits, avec le jour, le lieu et le service', 'الوقائع مع اليوم والمكان والمصلحة'], ['Papers and messages you have the right to hold', 'Les pièces et messages que vous avez le droit de détenir', 'الوثائق والرسائل التي يحق لك حيازتها'], ['Names of witnesses, if they agree', 'Les noms de témoins, s’ils acceptent', 'أسماء الشهود إن وافقوا']],
    notes: ['The anti-corruption authority (INLUCC) has been closed since 2021, says Webdo (https://www.webdo.tn/fr/actualite/national/corruption-vers-une-nouvelle-loi-pour-proteger-les-lanceurs-dalerte-en-tunisie/378027/): do not send anyone there or give its old number. A bill to protect people who report was being discussed; it was not checked whether it passed. Say that seeing a lawyer first is wise. Do not name or accuse a person in public.'],
  },
  violence_women: {
    title: ['Violence against a woman', 'Violence envers une femme', 'عنف ضد امرأة'],
    steps: [{ who: ['The 1899 line, free, day and night', 'Le 1899, gratuit, jour et nuit', 'الرقم الأخضر 1899، ليلًا ونهارًا'], how: ['It listens, explains the legal options and follows up. Online violence counts too. What you say stays confidential.', 'On vous écoute, explique les recours et assure un suivi. La violence en ligne compte aussi. C’est confidentiel.', 'إنصات وتوجيه وحلول قانونية ومتابعة، ويشمل العنف الرقمي. والمعطيات سرية.'], phones: ['1899'], page: pages.women }, police],
    bring: [['Nothing is needed to call', 'Rien n’est nécessaire pour appeler', 'لا يلزم شيء للاتصال'], ['Later, if it is safe: a medical certificate, photos, messages', 'Plus tard, si c’est sans danger : certificat médical, photos, messages', 'لاحقًا إن كان ذلك آمنًا: شهادة طبية وصور ورسائل']],
    urgent: { say: ['In danger now: police, or National Guard outside towns', 'En danger maintenant : police, ou garde nationale hors des villes', 'خطر الآن: الشرطة، أو الحرس الوطني خارج المدن'], ...police197 },
    notes: ['Give the numbers first, before anything else. Do not ask for proof or details, and do not judge. Someone may be reading the phone: ask if it is safe to write.'],
  },
  child: {
    title: ['A child in danger', 'Un enfant en danger', 'طفل في خطر'],
    steps: [{ who: ['The 1809 line, day and night', 'Le 1809, jour et nuit', 'الرقم الأخضر 1809، ليلًا ونهارًا'], how: ['For children and families. Reports of violence are passed to the child protection delegates.', 'Pour les enfants et les familles. Les signalements sont transmis aux délégués à la protection de l’enfance.', 'للأطفال والعائلات. تُحال الإشعارات إلى مندوبي حماية الطفولة.'], phones: ['1809'], page: pages.child }, police],
    bring: [['Nothing is needed to call', 'Rien n’est nécessaire pour appeler', 'لا يلزم شيء للاتصال'], ['Where the child is, if you know', 'L’endroit où se trouve l’enfant, si vous le savez', 'مكان الطفل إن كنت تعرفه']],
    urgent: { say: ['In danger now: police, or National Guard outside towns', 'En danger maintenant : police, ou garde nationale hors des villes', 'خطر الآن: الشرطة، أو الحرس الوطني خارج المدن'], ...police197 },
    notes: ['Give the numbers first. The user may be the child: use simple, calm words. The 1809 line does not give money aid; the ministry denied that rumour in May 2026.'],
  },
} satisfies Record<string, Route>;

export type Problem = keyof typeof routes;
export const problems = Object.keys(routes) as [Problem, ...Problem[]];
export const complaintNames = (language: Language) =>
  Object.fromEntries(problems.map((id) => [id, routes[id].title[languages.indexOf(language)]!])) as Record<Problem, string>;
/** The problems where the town changes the answer. */
export const byPlace = problems.filter((id) => (routes[id] as Route).steps.some((step) => step.regional));

export const input = z.strictObject({
  problem: z.enum(problems).describe(
    'work: pay, payslip, overtime, dismissal, no contract. price: too high, not shown, forced sale. product: faulty, guarantee refused, bad repair. online_order: a real seller, late, wrong or to return. scam: fake seller or page, stolen card, blackmail. ' +
    'power: STEG. water: SONEDE. telecom: Ooredoo, Orange, Tunisie Telecom, internet providers. rent: landlord, tenant, deposit. money_owed: a loan, a debt, an unpaid bill. administration: any public office, town hall, school or public hospital. corruption: a bribe asked for. violence_women, child: someone in danger.',
  ),
  place: z.string().trim().min(2).max(80).optional().describe('Town or governorate, in any spelling. Adds the phone of the regional trade office, for price, product and online_order'),
  language: z.enum(languages).default('en').describe('Language of the answer. Use ar for someone who writes in Derja or Arabizi'),
});
const output = z.object({
  title: z.string(),
  urgent: z.object({ say: z.string(), phones: z.array(z.string()), source_url: z.string() }).nullable().describe('Say this first. null when the problem is not about danger'),
  steps: z.array(z.object({
    who: z.string(), how: z.string(), phones: z.array(z.string()), email: z.string().nullable(), online: z.string().nullable(), source_name: z.string().nullable(), source_url: z.string().nullable(),
  })).describe('source_url null: our own advice, not an official rule. In this order: go to the next one when the one before did not solve it. No phone means that none was confirmed'),
  bring: z.array(z.string()).describe('What to bring or keep'),
  time_limits: z.array(z.object({ rule: z.string(), source_name: z.string(), source_url: z.string() })).describe('Empty: no official time limit was found, which does NOT mean there is none'),
  governorate: z.string().nullable().describe('Whose regional office is shown'),
  checked_on: z.string().describe('When we last read these pages'),
  ...provenance,
});
export type ComplaintAnswer = z.infer<typeof output>;

export function complain(problem: Problem, language: Language, place?: string): ComplaintAnswer {
  const route: Route = routes[problem];
  const say = (text: Text) => text[languages.indexOf(language)]!;
  const spot = place && byPlace.includes(problem) ? point(place).end : null;
  const governorate = spot?.governorate ?? null;
  const page = route.steps.find((step) => step.page)!.page!;
  return {
    title: say(route.title),
    urgent: route.urgent ? { say: say(route.urgent.say), phones: [...route.urgent.phones], source_url: route.urgent.page.url } : null,
    steps: route.steps.map((step) => ({
      who: say(step.who) + (step.regional && spot ? ` · ${language === 'ar' ? spot.governorate_ar : governorate}` : ''),
      how: say(step.how),
      phones: [...(step.regional && governorate ? tradeOffices[governorate]! : step.phones ?? [])],
      email: step.email ?? null,
      online: step.online ?? null,
      source_name: step.page?.name ?? null,
      source_url: step.page?.url ?? null,
    })),
    bring: route.bring.map(say),
    time_limits: (route.limits ?? []).map((limit) => ({ rule: say(limit.rule), source_name: limit.page.name, source_url: limit.page.url })),
    governorate,
    checked_on: checked,
    source: { name: page.name, url: page.url, licence: 'No reuse terms found; public information on procedures' },
    freshness: 'published',
    notes: [
      ...route.notes,
      'This is a guide to the right door, not legal advice. A step without a source, and most of the papers to bring, are our own advice. Phone numbers change: if one does not answer, say so and offer the next step. Never add an office, a number or a time limit from memory.',
      ...(byPlace.includes(problem) && !governorate ? ['Ask which town the user is in: the phone of the regional trade office depends on it.'] : []),
    ],
  };
}

export function registerComplaint(server: McpServer) {
  server.registerTool(
    'tunisia_complaint',
    {
      title: 'Who do I complain to in Tunisia?',
      description:
        'Which office to go to with a problem in Tunisia, in which order, with phone, what to bring and the time limit: pay and dismissal, shop prices, faulty products, online orders, scams, unsafe food, STEG, SONEDE, phone and internet, banks, insurance, rent, money owed, public offices, corruption, violence against women, a child in danger. ' +
        'For questions like "win nechki b mta3 el 7anout?", "المؤجر ما خلّصنيش، لشكون نشكي؟", "ma banque ne répond pas, que faire ?" or "my landlord keeps my deposit". ' +
        'For a problem that is not in the list, such as a private doctor, say that it is not covered; do not guess an office or a number.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ problem, place, language }) => {
      const structuredContent = complain(problem, language, place);
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
