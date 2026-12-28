import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance } from '../core.ts';

// Document lists are copied from the ministries' own pages. Fees come from the stamp duty code (article 117, 2026 edition),
// because those pages are old and disagree: 60 dinars for a passport in French, 80 in Arabic. The code says 80.
const checked = '2026-12-27';
const stampCode = 'https://jibaya.tn/wp-content/uploads/2026/04/%D9%85%D8%AC%D9%84%D8%A9-%D9%85%D8%B9%D8%A7%D9%84%D9%8A%D9%85-%D8%A7%D9%84%D8%AA%D8%B3%D8%AC%D9%8A%D9%84-%D9%88%D8%A7%D9%84%D8%B7%D8%A7%D8%A8%D8%B9-%D8%A7%D9%84%D8%AC%D8%A8%D8%A7%D8%A6%D9%8A-2026-1.pdf';

const feesUrl = 'https://jibaya.tn/wp-content/uploads/2026/06/RECUEIL-DES-TEXTES-RELATIFS-AUX-DROITS-ET-TAXES-NON-INCORPORES-DANS-LES-CODES-FISCAUX-2026.pdf';

export const languages = ['en', 'fr', 'ar'] as const;
type Language = (typeof languages)[number];
type Text = readonly [en: string, fr: string, ar: string];
interface Guide {
  title: Text;
  documents: Text[];
  /** Left out when no official figure was found. */
  fees?: [who: Text, dinars: number][];
  where: Text;
  time?: Text;
  abroad?: Text;
  online?: { how: Text; url: string };
  page: { name: string; url: (language: Language) => string };
  notes: string[];
  /** When it was read, if not on the common date. */
  checked?: string;
}

const interior = (page: string): Guide['page'] => ({
  name: 'Ministère de l’Intérieur',
  url: (language) => `https://services.interieur.gov.tn/wap/${language === 'ar' ? 'ar' : 'fr'}/docs/demarches/${page}.html`,
});
const old = 'The ministry’s list was last changed in 2016. An office can ask for more, so the user should check there before going.';
const biometric = 'Biometric ID cards and passports were announced for the end of 2026 or early 2027. No sign was found that they have started; once they do, this list can change.';
const stamps = `Fees are from the 2026 stamp duty code (${stampCode}). The 2027 finance law does not change them.`;

const form: Text = ['The official form, filled in and signed', 'L’imprimé administratif, rempli et signé', 'المطبوعة الإدارية معمّرة وممضاة'];
const cardPhotos: Text = ['3 ID photos, 3 × 4 cm, facing forward, on a white or light background', '3 photos d’identité de 3 × 4 cm, de face, sur fond blanc ou clair', '3 صور شمسية من حجم 3 × 4 صم، وجهًا، على خلفية بيضاء أو فاتحة'];
const passportPhotos: Text = ['4 ID photos, 3.5 × 4.5 cm, on a white background', '4 photos d’identité de 3,5 × 4,5 cm, sur fond blanc', '4 صور شمسية من حجم 3.5 × 4.5 صم، على خلفية بيضاء'];
const birth: Text = ['A birth certificate less than 3 months old', 'Un extrait de naissance de moins de 3 mois', 'مضمون ولادة لم يمض على إصداره أكثر من 3 أشهر'];
const stamp: Text = ['The receipt for the stamp duty', 'La quittance du droit de timbre', 'وصل خلاص معلوم الطابع الجبائي'];
const idCopy: Text = ['A copy of the ID card, with the original to show. For minors, a birth certificate', 'Une copie de la carte d’identité, avec l’original à présenter. Pour les mineurs, un extrait de naissance', 'نسخة من بطاقة التعريف الوطنية مع الاستظهار بالأصل. وللقصّر، مضمون ولادة'];
const guardian: Text = ['For minors: the guardian’s authorisation, with a copy of the guardian’s ID card', 'Pour les mineurs : l’autorisation du tuteur, avec une copie de sa carte d’identité', 'للقصّر: ترخيص الولي مع نسخة من بطاقة تعريفه'];
const studying: Text = ['For pupils and students: proof of schooling', 'Pour les élèves et les étudiants : un justificatif de scolarité', 'للتلاميذ والطلبة: ما يفيد الدراسة'];
const police: Text = ['The police or National Guard station for the place of residence', 'Le poste de police ou de garde nationale du lieu de résidence', 'مركز الأمن أو الحرس الوطني مرجع النظر لمقر الإقامة'];
const days15: Text = ['Within 15 days of applying', 'Dans les 15 jours après le dépôt', 'خلال 15 يومًا من تقديم المطلب'];
const inquiry: Text = ['After the police inquiry. No fixed time', 'Après l’enquête. Pas de délai fixe', 'بعد استكمال التحريات، دون أجل محدد'];
const everyone: Text = ['Everyone', 'Pour tous', 'للجميع'];
const reduced: Text = ['Pupils and students with proof, and children under 7', 'Élèves et étudiants avec justificatif, et enfants de moins de 7 ans', 'التلاميذ والطلبة بشهادة، والأطفال دون 7 سنوات'];
const others: Text = ['Everyone else', 'Les autres', 'البقية'];
const embassy: Text = ['Apply at the embassy or consulate, with proof of legal residence abroad. The fee is the same amount in foreign currency.', 'Dépôt à l’ambassade ou au consulat, avec un justificatif de résidence régulière à l’étranger. Le droit est le même, en devises.', 'يودع الملف بالسفارة أو القنصلية مع ما يثبت الإقامة القانونية بالخارج. المعلوم هو نفسه بالعملة الأجنبية.'];

const guides = {
  id_card_first: {
    title: ['First ID card', 'Première carte d’identité', 'بطاقة التعريف الوطنية لأول مرة'],
    documents: [
      form, birth,
      ['A certificate of Tunisian nationality', 'Un certificat de nationalité tunisienne', 'شهادة في الجنسية التونسية'],
      ['A residence certificate', 'Une attestation de résidence', 'شهادة إقامة'],
      ['A certificate of work, or of attendance at school or university', 'Une attestation de travail, ou de présence scolaire ou universitaire', 'شهادة عمل أو شهادة حضور مدرسي أو جامعي'],
      cardPhotos, stamp,
      ['Under 18: the legal guardian’s authorisation, with a certified signature and the reason (work, school or sport)', 'Avant 18 ans : l’autorisation du tuteur légal, avec signature légalisée et motif (travail, études ou sport)', 'دون 18 سنة: ترخيص من الولي الشرعي معرّف بالإمضاء ومعلّل (مهني أو تربوي أو رياضي)'],
      ['Optional: a blood group certificate', 'Facultatif : un certificat de groupe sanguin', 'اختياري: شهادة في الفصيلة الدموية'],
    ],
    fees: [[everyone, 3]], where: police, time: days15,
    abroad: ['Add two copies of the residence card and of the consular card.', 'Ajouter deux copies de la carte de résidence et de la carte consulaire.', 'تضاف نسختان من بطاقة الإقامة ومن بطاقة القنصلية.'],
    page: interior('01'), notes: [old, biometric, stamps],
  },
  id_card_renewal: {
    title: ['ID card renewal', 'Renouvellement de la carte d’identité', 'تجديد بطاقة التعريف الوطنية'],
    documents: [form, birth, cardPhotos, ['A copy of the old card. Bring the original, which is handed over', 'Une copie de l’ancienne carte. L’original est à présenter et à remettre', 'نسخة من البطاقة القديمة مع تقديم الأصل وتسليمه'], ['If something changed (civil status, address or job): the paper that proves it', 'En cas de changement (état civil, adresse ou profession) : la pièce qui le prouve', 'عند تغيير الحالة المدنية أو الإقامة أو المهنة: الوثيقة المثبتة لذلك'], stamp],
    fees: [[everyone, 3]], where: police, time: days15, page: interior('01'), notes: [old, biometric, stamps],
  },
  id_card_change: {
    title: ['Change of details on an ID card', 'Modification de la carte d’identité', 'تغيير بيانات بطاقة التعريف الوطنية'],
    documents: [
      form, ['The card to change', 'La carte à changer', 'البطاقة المراد تغييرها'],
      ['New family name: a birth certificate that shows it', 'Nouveau nom de famille : un extrait de naissance qui l’indique', 'تغيير الاسم العائلي: مضمون ولادة يبيّن الاسم الجديد'],
      ['Married woman: a birth certificate or a copy of the marriage certificate', 'Femme mariée : un extrait de naissance ou une copie de l’acte de mariage', 'المرأة المتزوجة: مضمون ولادة أو نسخة من عقد الزواج'],
      ['Divorced woman: a copy of the divorce judgment, or a birth certificate that shows it', 'Femme divorcée : une copie du jugement de divorce, ou un extrait de naissance qui l’indique', 'المرأة المطلّقة: نسخة من حكم الطلاق أو مضمون ولادة يبيّنه'],
      ['Widow: the husband’s death certificate', 'Veuve : le certificat ou l’extrait de décès de l’époux', 'الأرملة: شهادة أو مضمون وفاة الزوج'],
      ['New address: a residence certificate', 'Nouvelle adresse : une attestation de résidence', 'تغيير مقر الإقامة: شهادة إقامة'],
      ['New job: a work certificate that shows it', 'Nouvelle profession : une attestation de travail qui l’indique', 'تغيير المهنة: شهادة عمل تبيّن المهنة الجديدة'],
      cardPhotos, stamp,
    ],
    fees: [[everyone, 3]], where: police, time: days15, page: interior('01'), notes: ['Only the line that fits the change is needed, not every certificate in the list.', old, biometric, stamps],
  },
  id_card_lost: {
    title: ['Lost, stolen or damaged ID card', 'Carte d’identité perdue, volée ou abîmée', 'ضياع أو سرقة أو تلف بطاقة التعريف الوطنية'],
    documents: [form, ['A loss certificate', 'Une attestation de déclaration de perte', 'شهادة ضياع'], cardPhotos, stamp],
    fees: [[everyone, 25]], where: police, time: days15, page: interior('01'), notes: ['The loss certificate is a paper of its own, with its own fee: see loss_certificate.', old, biometric, stamps],
  },
  passport: {
    title: ['Passport, first or renewal', 'Passeport, première demande ou renouvellement', 'جواز السفر، أول مرة أو تجديد'],
    documents: [
      ['The passport form, filled in and signed inside the box', 'L’imprimé de demande de passeport, rempli et signé dans la case prévue', 'استمارة جواز السفر معمّرة وممضاة داخل الخانة'],
      idCopy, passportPhotos, studying, guardian, stamp,
      ['For a renewal: the old passport. To keep it, add a request on plain paper', 'Pour un renouvellement : l’ancien passeport. Pour le garder, joindre une demande sur papier ordinaire', 'عند التجديد: الجواز القديم. للاحتفاظ به، يضاف طلب على ورق عادي'],
    ],
    fees: [[reduced, 25], [others, 80]], where: police, time: days15, abroad: embassy, page: interior('02'), notes: [old, biometric, stamps],
  },
  passport_change: {
    title: ['Passport that is full, worn or has changed details', 'Passeport plein, usé ou à modifier', 'تغيير جواز سفر بالٍ أو ممتلئ أو تغيّرت بياناته'],
    documents: [
      ['The passport form, filled in and signed inside the box', 'L’imprimé de demande de passeport, rempli et signé dans la case prévue', 'استمارة جواز السفر معمّرة وممضاة داخل الخانة'],
      ['The passport to change', 'Le passeport à changer', 'الجواز المراد تعويضه'], idCopy, passportPhotos, studying, guardian, stamp,
    ],
    fees: [[['Worn or damaged passport', 'Passeport usé ou abîmé', 'جواز بالٍ أو مشوّه'], 150], [reduced, 25], [others, 80]],
    where: police, time: days15, abroad: embassy, page: interior('02'), notes: [old, biometric, stamps],
  },
  passport_lost: {
    title: ['Lost or stolen passport', 'Passeport perdu ou volé', 'ضياع أو سرقة جواز السفر'],
    documents: [
      ['The passport form, filled in and signed inside the box', 'L’imprimé de demande de passeport, rempli et signé dans la case prévue', 'استمارة جواز السفر معمّرة وممضاة داخل الخانة'],
      idCopy, passportPhotos, ['A loss certificate for the passport', 'Une attestation de déclaration de perte du passeport', 'شهادة ضياع جواز السفر'], studying, guardian, stamp,
      ['Any document that proves the new passport is needed', 'Tout document qui prouve le besoin du nouveau passeport', 'وثيقة تثبت تأكد الحاجة إلى الجواز'],
    ],
    fees: [[everyone, 150]], where: police, time: inquiry, abroad: embassy, page: interior('02'), notes: ['The loss certificate is a paper of its own, with its own fee: see loss_certificate.', old, biometric, stamps],
  },
  police_record: {
    title: ['Police record (bulletin no. 3, B3)', 'Bulletin n° 3 (B3)', 'بطاقة عدد 3'],
    documents: [form, idCopy, ['For foreigners who live in Tunisia: a residence certificate', 'Pour les étrangers résidents : une attestation de résidence', 'للأجانب المقيمين بتونس: شهادة إقامة'], stamp],
    fees: [[everyone, 3]], where: police, time: ['Within 8 days of applying', 'Dans les 8 jours après le dépôt', 'خلال 8 أيام من تقديم المطلب'],
    abroad: ['Apply at the consulate: within 15 days. While visiting Tunisia, apply at the Interior Ministry’s reception office or the district’s public relations office: within 3 days, with a certificate of residence abroad.', 'Dépôt au consulat : sous 15 jours. De passage en Tunisie : au bureau d’accueil du ministère de l’Intérieur ou au bureau des relations avec le citoyen du district, sous 3 jours, avec une attestation de résidence à l’étranger.', 'يودع المطلب بالقنصلية: خلال 15 يومًا. وعند التواجد بتونس، بمكتب الاستقبال بوزارة الداخلية أو بمكتب العلاقات مع المواطن بمنطقة الأمن: خلال 3 أيام، مع شهادة إقامة بالخارج.'],
    online: { how: ['Order and pay on the ministry’s site. Rapid-Poste delivers it to the person by hand. Delivery is added to the price.', 'Demande et paiement sur le site du ministère. Rapid-Poste le remet en mains propres. La livraison s’ajoute au prix.', 'يُطلب ويُدفع على موقع الوزارة، ويسلّمه البريد السريع يدًا بيد. تضاف كلفة التوصيل إلى السعر.'], url: 'https://b3.interieur.gov.tn/' },
    page: interior('03'), notes: ['Only the person named on it can request it. The online service only sends out records with nothing on them.', old, stamps],
  },
  residence_certificate: {
    title: ['Residence certificate', 'Attestation de résidence', 'شهادة إقامة'],
    documents: [
      ['One proof of address: ID card, rental contract, proof of ownership, electricity or water bill, or another document', 'Une preuve d’adresse : carte d’identité, contrat de location, attestation de propriété, facture STEG ou SONEDE, ou autre pièce', 'وثيقة واحدة تثبت الإقامة: بطاقة التعريف أو عقد كراء أو شهادة ملكية أو فاتورة كهرباء أو ماء أو غيرها'],
      ['For minors: a birth certificate and the guardian’s ID card', 'Pour les mineurs : un extrait de naissance et la carte d’identité du tuteur', 'للقصّر: مضمون ولادة وبطاقة تعريف الولي'],
      ['A tax stamp', 'Un timbre fiscal', 'طابع جبائي'],
    ],
    fees: [[everyone, 5]], where: police, time: ['On the spot', 'Immédiatement', 'في الإبان'], page: interior('05'), notes: [old, stamps],
  },
  loss_certificate: {
    title: ['Loss certificate', 'Attestation de déclaration de perte', 'شهادة الإعلان عن ضياع'],
    documents: [['Go in person, and say what was lost and where', 'Se présenter en personne et déclarer l’objet perdu et le lieu', 'الحضور شخصيًا والإعلان عن الشيء الضائع ومكان ضياعه'], ['A tax stamp', 'Un timbre fiscal', 'طابع جبائي']],
    fees: [[everyone, 5]], where: police,
    time: ['Within 48 hours, sometimes on the spot', 'Dans les 48 heures, parfois immédiatement', 'خلال 48 ساعة، وأحيانًا في الإبان'],
    page: interior('05'), notes: ['Lost cheques go to the judicial police instead: its sub-directorate in Greater Tunis, its regional unit elsewhere.', old, stamps],
  },
  driving_licence_renewal: {
    title: ['Driving licence renewal', 'Renouvellement du permis de conduire', 'تجديد رخصة السياقة'],
    documents: [
      ['The renewal form, from an ATTT regional office', 'L’imprimé de renouvellement, délivré par les services régionaux de l’ATTT', 'مطلب تجديد على مطبوعة تسلمها المصالح الجهوية للوكالة الفنية للنقل البري'],
      ['The original licence', 'L’original du permis', 'أصل رخصة السياقة'],
      ['A medical certificate less than 3 months old, on the official model, that says the person is fit to drive', 'Un certificat médical de moins de 3 mois, conforme au modèle, attestant l’aptitude à conduire', 'شهادة طبية لم يمض عليها 3 أشهر، مطابقة للأنموذج، تثبت القدرة على السياقة'],
      ['A copy of the ID card, or the equivalent for foreigners', 'Une copie de la carte d’identité, ou l’équivalent pour les étrangers', 'نسخة من بطاقة التعريف الوطنية أو وثيقة معادلة للأجانب'],
      ['2 recent ID photos', '2 photos d’identité récentes', 'صورتا تعريف حديثتان'],
      ['The receipt for the fee', 'La quittance des droits', 'وصل دفع المعاليم'],
    ],
    where: ['A regional office of the ATTT, the land transport agency', 'Un service régional de l’ATTT', 'المصالح الجهوية للوكالة الفنية للنقل البري'],
    page: { name: 'Ministère du Transport', url: () => 'https://www.transport.tn/ar/faq/17/2-m-hy-lwthy-q-lmtlwb-ltjdyd-rkhs-l' },
    notes: ['No official figure was found for the fee or the waiting time. Say so; do not guess them.', 'The ministry’s page has no date. The user should check with the ATTT before going.'],
  },
  used_car: {
    title: ['Putting a used car in your name (carte grise)', 'Carte grise d’une voiture d’occasion', 'إحالة ملكية سيارة مستعملة (البطاقة الرمادية)'],
    documents: [
      ['The registration request, on the form given by the ATTT', 'La demande d’immatriculation, sur l’imprimé délivré par l’ATTT', 'مطلب تسجيل عربة على مطبوعة تسلمها الوكالة الفنية للنقل البري'],
      ['The car’s current carte grise', 'La carte grise actuelle de la voiture', 'البطاقة الرمادية الحالية للسيارة'],
      ['The sale contract, or the paper that proves the car was legally passed on', 'Le contrat de vente, ou le document qui prouve la cession légale', 'عقد البيع، أو الوثيقة التي تثبت الإحالة بصفة قانونية'],
      ['An identification certificate less than 1 month old, from a technical inspection centre', 'Un certificat d’identification de moins d’un mois, délivré par un centre de visite technique', 'شهادة معاينة مسلمة من مركز الفحص الفني منذ أقل من شهر'],
      ['The receipt that shows you filed your income tax return', 'Le reçu du dépôt de la déclaration de l’impôt sur le revenu', 'وصل إيداع التصريح بالضريبة على الدخل'],
      ['The receipt for the vignette', 'Le reçu de la vignette', 'وصل خلاص معلوم الجولان'],
      ['The receipt for the fees below', 'Le reçu de paiement des droits ci-dessous', 'وصل دفع المعاليم المبينة أسفله'],
    ],
    fees: [
      [['Car up to 5 CV', 'Voiture jusqu’à 5 CV', 'سيارة إلى حد 5 خيول'], 145],
      [['Each CV above 5, added', 'Chaque CV au-delà de 5, en plus', 'كل حصان فوق 5، إضافة'], 15],
      [['Car 4 to 10 years old, added', 'Voiture de 4 à 10 ans, en plus', 'سيارة عمرها من 4 إلى 10 سنوات، إضافة'], 50],
      [['Car over 10 years old, added', 'Voiture de plus de 10 ans, en plus', 'سيارة عمرها أكثر من 10 سنوات، إضافة'], 100],
      [['7 to 9 CV and over 4 years old, added', '7 à 9 CV et plus de 4 ans, en plus', 'من 7 إلى 9 خيول وأكثر من 4 سنوات، إضافة'], 50],
      [['10 CV or more and over 4 years old, added', '10 CV ou plus et plus de 4 ans, en plus', '10 خيول فما فوق وأكثر من 4 سنوات، إضافة'], 100],
      [['The identification certificate', 'Le certificat d’identification', 'شهادة المعاينة'], 15],
    ],
    where: ['A regional office of the ATTT, the land transport agency', 'Une direction régionale de l’ATTT', 'الإدارات الجهوية للوكالة الفنية للنقل البري'],
    time: ['Apply within 15 days of the seller signing the contract. The new carte grise takes about 30 minutes', 'Dépôt dans les 15 jours après la signature du contrat par le vendeur. La nouvelle carte grise prend environ 30 minutes', 'يقدم المطلب خلال 15 يومًا من إمضاء البائع على العقد. وتُسلَّم البطاقة الجديدة في حوالي 30 دقيقة'],
    page: { name: 'Ministère du Transport', url: (language) => `https://www.transport.tn/${language === 'ar' ? 'ar' : 'fr'}/faq/20/5-quels-sont-les-pieces-demandees-pour-la-mutation-dun-voiture` },
    notes: [
      `The fees add up. tunisia_car_costs gives the total for one car from its CV and its first registration date. They are from the Ministry of Finance’s 2026 collection (${feesUrl}).`,
      'Motorcycle with a carte grise: 21 dinars up to 2 CV, then 5 for each extra CV. The tax on older vehicles is for private cars only.',
      'The vignette receipt is on the ATTT’s own list, not on the ministry’s. Goods vehicles over 2 tonnes bring the certificate of the taxe unique de compensation instead.',
      'Before paying the seller, the ATTT advises: check that the carte grise is in the seller’s name, have the car identified, and ask the ATTT for its administrative status (situation administrative), which shows a pledge or an objection (gage, opposition) that would block the transfer.',
      'People usually have the signatures on the contract certified at the town hall. We found no official text on this, nor its price. Say so; do not guess.',
      'Some sites say the contract must also be registered at the tax office. The list of contracts to register in the 2025 registration code (article 3) does not name car sales. The user should ask the ATTT.',
      'The ministry’s page is not dated. The user should check with the ATTT before going.',
    ],
    checked: '2026-12-28',
  },
  birth_certificate: {
    title: ['Birth certificate, online', 'Extrait de naissance, en ligne', 'مضمون ولادة عن بعد'],
    documents: [
      ['A digital identity (e-Houwiya)', 'Une identité numérique (e-Houwiya)', 'معرّف الهوية الرقمية (e-Houwiya)'],
      ['For a child who is a minor: the child must be registered on the platform', 'Pour un enfant mineur : il doit être inscrit sur la plateforme', 'للأبناء القصّر: يجب أن يكونوا مسجلين على المنصة'],
    ],
    where: ['Online. The request goes to the municipality where the birth was registered', 'En ligne. La demande est transmise à la commune où la naissance a été enregistrée', 'عن بعد. يحال المطلب إلى البلدية التي سُجّلت فيها الولادة'],
    online: { how: ['Sign in to e-Bawaba, send the request and follow it there. No visit to the town hall.', 'Se connecter à e-Bawaba, envoyer la demande et la suivre en ligne, sans aller à la commune.', 'الدخول إلى منصة e-Bawaba وتقديم المطلب ومتابعته هناك دون التنقل إلى البلدية.'], url: 'https://e-bawaba.tn/' },
    page: { name: 'Télévision tunisienne (announcement by the Interior Ministry, 31 August 2026)', url: () => 'https://www.tunisiatv.tn/ar/article/6a95858835f27da209a85cec/%D9%88%D8%B2%D8%A7%D8%B1%D8%A9-%D8%A7%D9%84%D8%AF%D8%A7%D8%AE%D9%84%D9%8A%D8%A9-%D8%AA%D8%B7%D9%84%D9%82-%D8%AE%D8%AF%D9%85%D8%A9-%D8%B1%D9%82%D9%85%D9%8A%D8%A9-%D8%AC%D8%AF%D9%8A%D8%AF%D8%A9-%D9%84%D8%A7%D8%B3%D8%AA%D8%AE%D8%B1%D8%A7%D8%AC-%D9%85%D8%B6%D9%85%D9%88%D9%86-%D8%A7%D9%84%D9%88%D9%84%D8%A7%D8%AF%D8%A9-%D8%B9%D9%86-%D8%A8%D8%B9%D8%AF' },
    notes: ['No recent official figure was found for the fee, and no official list for a request at the town hall. Say so; do not guess them.'],
  },
} satisfies Record<string, Guide>;

export type Procedure = keyof typeof guides;
export const procedures = Object.keys(guides) as [Procedure, ...Procedure[]];
export const procedureNames = (language: Language) =>
  Object.fromEntries(procedures.map((id) => [id, guides[id].title[languages.indexOf(language)]!])) as Record<Procedure, string>;

export const input = z.object({
  procedure: z.enum(procedures).describe(
    'passport covers a first passport and a renewal; passport_change is for a full or worn one, or changed details. police_record is the B3 (bulletin n° 3, "bita9a 3adad 3"). loss_certificate is the "chhedet dhaya3" that a lost ID card or passport needs first. used_car is the change of owner on the carte grise (mutation, "nbaddel el carte grise besmi").',
  ),
  language: z.enum(languages).default('en').describe('Language of the answer. Use ar for someone who writes in Derja or Arabizi'),
});
const output = z.object({
  title: z.string(),
  documents: z.array(z.string()).describe('What to bring'),
  fees: z.array(z.object({ who: z.string(), dinars: z.number() })).describe('Official fees. Empty when no official figure was found'),
  where: z.string(),
  time: z.string().nullable().describe('The official time limits. null when no official figure was found'),
  abroad: z.string().nullable().describe('What changes for Tunisians who live abroad. null when the official page does not say'),
  online: z.object({ how: z.string(), url: z.string() }).nullable(),
  checked_on: z.string().describe('When we last read the official pages'),
  ...provenance,
});

export function guide(procedure: Procedure, language: Language): z.infer<typeof output> {
  const { title, documents, fees = [], where, time, abroad, online, page, notes, checked: read = checked }: Guide = guides[procedure];
  const say = (text: Text) => text[languages.indexOf(language)]!;
  return {
    title: say(title),
    documents: documents.map(say),
    fees: fees.map(([who, dinars]) => ({ who: say(who), dinars })),
    where: say(where),
    time: time ? say(time) : null,
    abroad: abroad ? say(abroad) : null,
    online: online ? { how: say(online.how), url: online.url } : null,
    checked_on: read,
    source: { name: page.name, url: page.url(language), licence: 'No reuse terms found; public information on procedures' },
    freshness: 'published',
    notes,
  };
}

export function registerPaperwork(server: McpServer) {
  server.registerTool(
    'tunisia_paperwork',
    {
      title: 'Paperwork in Tunisia',
      description:
        'What to bring, what it costs, where to go and how long it takes, for common official papers in Tunisia: ID card, passport, B3 police record, residence and loss certificates, driving licence renewal, birth certificate, putting a used car in your name (carte grise). ' +
        'For questions like "chnowa lazemni bech njadded el passeport?", "شنوة الأوراق متاع بطاقة عدد 3؟" or "j’ai perdu ma CIN, que faire ?". ' +
        'For any other paper, say that it is not covered; do not guess.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ procedure, language }) => {
      const structuredContent = guide(procedure, language);
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
