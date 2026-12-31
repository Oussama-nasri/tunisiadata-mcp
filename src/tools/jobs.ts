import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import data from '../data/jobs.json' with { type: 'json' };
import privatePay from '../data/private-pay.json' with { type: 'json' };
import marketPay from '../data/market-pay.json' with { type: 'json' };
import { distance, key } from '../text.ts';
import { familyDeduction, payslip, round } from './salary.ts';

// Rules, and where each one was read:
// - base pay and monthly allowances up to 2025: OpenFisca Tunisia, see src/data/LICENSE.md and scripts/build-jobs.py
// - raises of 2026, 2027 and 2028: table of decree n° 63 of 30 April 2026, article 2 (JORT n° 44),
//   https://ultratunisia.ultrasawt.com/ shows a picture of it
// - deductions of public staff: pension 9.2 % (law 2019-37), health 2.75 % (decree 2007-1406), death benefit 1 % (decree 93-308)
// - hours of teachers and supervisors: decree 73-126 with its changes, articles 2, 3, 12 bis and 18, and decree 2013-2225,
//   article 45, in the copies of https://bououniahmed.wordpress.com/
// - office hours: decree 2012-1710
// - averages: INS, "Évolution des effectifs et des rémunérations des agents de la fonction publique 2018-2025", table 12
// - private jobs: pay tables of the collective agreements in src/data/private-pay.json, each with its gazette
// - raise of 5 % on 1 January of 2026, 2027 and 2028 on these tables: decree n° 2026-68 of 30 April 2026, article 1, JORT n° 44, page 839;
//   article 4 leaves out firms that gave as much in the same year, so a table that starts in 2026 gets no second raise that year
// - minimum wage (SMIG): decree n° 2026-67 of 30 April 2026
// - averages and medians of private pay in 2022: INS, "Enquête emploi et salaires auprès des entreprises en 2022", tables 13 and 15
// - what candidates ask for, and guide ranges by experience: articles of Tanitjobs.com, copied by script into src/data/market-pay.json
type Category = 'A1' | 'A2' | 'A3' | 'B' | 'C' | 'D';
const raises: Record<Category, [number, number, number]> = { A1: [120, 120, 120], A2: [120, 120, 120], A3: [100, 105, 105], B: [100, 105, 105], C: [90, 90, 90], D: [90, 90, 90] };
const averages: Record<Category, number> = { A1: 3106.7, A2: 2387.5, A3: 2099.8, B: 2031.4, C: 1760.4, D: 1758.3 };
const publicRate = 0.092 + 0.0275 + 0.01;
export const solidarity: Record<number, number> = { 2026: 0.005, 2027: 0.01, 2028: 0.01 };
export const minimumWage: Record<number, { hours_48: number; hours_40: number }> = { 2026: { hours_48: 554.736, hours_40: 470.251 }, 2027: { hours_48: 582.4, hours_40: 493.304 }, 2028: { hours_48: 611.52, hours_40: 517.571 } };
export const jobYears = Object.keys(solidarity).map(Number);

type Hours = { weekly: number; kind: 'teaching' | 'work'; after_20_years?: number; after_25_years?: number };
const office: Hours = { weekly: 40, kind: 'work' };
type SectorId = keyof typeof privatePay.sectors;
type Level = [fr: string, ar: string, group: string, first: number, last: number];
type Sector = { en: string; fr: string; ar: string; since: string; gazette: string; url: string; hourly: boolean; hours: number | null; allowances: Record<string, number> | null; levels: Level[] };
const sectors = privatePay.sectors as unknown as Record<SectorId, Sector>;
type SurveyId = keyof typeof privatePay.survey_2022;
/** `sectors`: the pay tables that cover this job, and which groups of levels. `survey`: the INS sector and level (0 managers, 1 intermediate, 2 employees, 3 workers). */
type Private = { sectors?: [SectorId, ...string[]][]; survey?: [SurveyId, 0 | 1 | 2 | 3][]; only?: true };
type Job = { en: string; fr: string; ar: string; also: string[]; hours?: Hours; categories?: Category[]; private?: Private };
const surveySectors: Record<SurveyId, [en: string, fr: string, ar: string]> = {
  industry: ['factories', 'industrie', 'الصناعة'], building: ['building', 'construction', 'البناء'], trade: ['shops and car repair', 'commerce et réparation auto', 'التجارة وإصلاح السيارات'], transport: ['transport', 'transports', 'النقل'],
  hotels: ['hotels and restaurants', 'hôtels et restaurants', 'النزل والمطاعم'], information: ['IT, telecoms and media', 'informatique, télécoms et médias', 'الإعلامية والاتصالات والإعلام'], finance: ['banks and insurance', 'banques et assurances', 'البنوك والتأمين'],
  technical: ['specialised and technical firms', 'activités spécialisées et techniques', 'الأنشطة المختصة والتقنية'], support: ['services to companies', 'services aux entreprises', 'الخدمات للمؤسسات'], education: ['private education', 'enseignement', 'التعليم'],
  health: ['private health', 'santé', 'الصحة'], services: ['personal services', 'services personnels', 'الخدمات الشخصية'], all: ['all sectors', 'tous secteurs', 'كل القطاعات'],
};
const surveyLevels: [en: string, fr: string, ar: string][] = [['Managers and engineers', 'Cadres', 'إطارات'], ['Technicians and mid-level jobs', 'Professions intermédiaires', 'مهن وسطى'], ['Office, sales and service staff', 'Employés', 'مستخدمون'], ['Workers', 'Ouvriers', 'عمال']];
/** Jobs with `categories` have no pay on record that we trust: only the average of those categories is given. */
const list = {
  primary_teacher: { en: 'Primary school teacher', fr: 'Professeur des écoles primaires', ar: 'أستاذ مدارس ابتدائية', also: ['primary teacher', 'primary', 'professeur primaire', 'enseignant primaire', 'instituteur', 'institutrice', 'ibtidai', 'ابتدائي', 'أستاذ ابتدائي', 'معلم ابتدائي', 'معلمة', 'معلم', 'mo3allem', 'mou3allem'], hours: { weekly: 18, kind: 'teaching' }, private: { sectors: [['schools', 'primary']], survey: [['education', 1]] } },
  instructor: { en: 'Primary school teacher, older ranks (maître)', fr: 'Maître d’application, maître principal', ar: 'معلم تطبيق، معلم أول', also: ['maitre d application', 'maitre principal', 'maitre', 'معلم تطبيق', 'معلم أول'] },
  secondary_teacher: { en: 'Secondary school teacher', fr: 'Professeur de collège et de lycée', ar: 'أستاذ تعليم ثانوي', also: ['secondary teacher', 'high school teacher', 'middle school teacher', 'secondary', 'lycee', 'college', 'professeur secondaire', 'prof lycee', 'prof college', 'enseignant secondaire', 'english teacher', 'computer teacher', 'أستاذ ثانوي', 'أستاذ إعدادي', 'ثانوي', 'إعدادي', 'thanawi', 'i3dedi'], hours: { weekly: 18, kind: 'teaching', after_20_years: 16, after_25_years: 15 }, private: { sectors: [['schools', 'secondary']], survey: [['education', 0]] } },
  agrege: { en: 'Agrégé teacher', fr: 'Professeur agrégé', ar: 'أستاذ مبرز', also: ['agrege', 'agregation', 'مبرز'], hours: { weekly: 15, kind: 'teaching' }, categories: ['A1'] },
  pe_teacher: { en: 'Physical education teacher', fr: 'Professeur d’éducation physique', ar: 'أستاذ تربية بدنية', also: ['pe teacher', 'sports teacher', 'gym teacher', 'prof de sport', 'prof sport', 'professeur sport', 'education physique', 'eps', 'تربية بدنية', 'أستاذ رياضة'], categories: ['A2', 'A1'] },
  university_teacher: { en: 'University teacher', fr: 'Enseignant universitaire', ar: 'أستاذ جامعي', also: ['university professor', 'university lecturer', 'university', 'professeur universitaire', 'universitaire', 'prof universite', 'prof fac', 'maitre assistant', 'maitre de conferences', 'enseignant chercheur', 'جامعي', 'أستاذ محاضر', 'أستاذ مساعد', 'jami3i'] },
  technologist: { en: 'ISET teacher (technologue)', fr: 'Enseignant technologue (ISET)', ar: 'مدرس تكنولوجي', also: ['technologue', 'technologist', 'iset', 'iset teacher', 'تكنولوجي'] },
  supervisor: { en: 'School supervisor', fr: 'Surveillant', ar: 'قيم', also: ['surveillant', 'surveillante', 'قيمة', '9ayem', 'kayem'], hours: { weekly: 40, kind: 'work' }, private: { sectors: [['schools', 'supervisor']] } },
  head_supervisor: { en: 'Head school supervisor', fr: 'Surveillant général', ar: 'قيم عام', also: ['surveillant general', 'surveillante generale', 'قيم عام'], private: { sectors: [['schools', 'head']] } },
  school_inspector: { en: 'School inspector', fr: 'Inspecteur de l’enseignement', ar: 'متفقد تعليم', also: ['inspecteur scolaire', 'inspecteur ecole', 'inspecteur pedagogique', 'inspecteur education', 'متفقد مدارس', 'متفقد'] },
  guidance_counsellor: { en: 'School guidance counsellor', fr: 'Conseiller d’orientation', ar: 'مستشار توجيه', also: ['guidance counselor', 'conseiller orientation', 'conseiller en orientation', 'مستشار في التوجيه', 'مستشار في الإعلام والتوجيه'] },
  doctor: { en: 'General doctor in public health', fr: 'Médecin généraliste de la santé publique', ar: 'طبيب عام للصحة العمومية', also: ['doctor', 'general practitioner', 'gp', 'medecin', 'medecin generaliste', 'generaliste', 'طبيب', 'طبيب عام', 'tbib', 'tabib', 'toubib'] },
  specialist_doctor: { en: 'Specialist doctor in public health', fr: 'Médecin spécialiste de la santé publique', ar: 'طبيب مختص للصحة العمومية', also: ['specialist', 'specialist doctor', 'surgeon', 'medecin specialiste', 'specialiste', 'chirurgien', 'طبيب مختص', 'طبيب اختصاص', 'جراح'] },
  university_doctor: { en: 'University hospital doctor', fr: 'Médecin hospitalo-universitaire', ar: 'طبيب استشفائي جامعي', also: ['professor of medicine', 'professeur en medecine', 'medecin universitaire', 'assistant hospitalo universitaire', 'medecin chu', 'chu', 'استشفائي جامعي'] },
  dentist: { en: 'Dentist in public health', fr: 'Dentiste de la santé publique', ar: 'طبيب أسنان للصحة العمومية', also: ['dentist', 'dentiste', 'medecin dentiste', 'طبيب أسنان'] },
  pharmacist: { en: 'Pharmacist in public health', fr: 'Pharmacien de la santé publique', ar: 'صيدلي للصحة العمومية', also: ['pharmacist', 'pharmacien', 'pharmacienne', 'biologiste', 'صيدلي', 'صيدلانية'] },
  nurse: { en: 'Nurse', fr: 'Infirmier', ar: 'ممرض', also: ['infirmiere', 'ممرضة', 'fermli', 'farmli'], private: { sectors: [['clinics', 'w', 's']], survey: [['health', 1]] } },
  health_assistant: { en: 'Health assistant', fr: 'Auxiliaire de la santé publique', ar: 'مساعد صحة عمومية', also: ['nursing assistant', 'care assistant', 'aide soignant', 'aide soignante', 'auxiliaire de sante', 'مساعد صحي', 'مساعدة صحية'], private: { sectors: [['clinics', 'w']], survey: [['health', 2]] } },
  health_technician: { en: 'Health technician (lab, X-ray, midwife, physiotherapy…)', fr: 'Technicien supérieur de la santé (labo, radio, sage-femme, kiné…)', ar: 'تقني سام للصحة (مخبر، أشعة، قابلة، علاج طبيعي…)', also: ['health technician', 'midwife', 'sage femme', 'technicien superieur de la sante', 'technicien sante', 'technicien labo', 'technicien radio', 'kine', 'kinesitherapeute', 'physiotherapist', 'radiographer', 'anesthesiste technicien', 'قابلة', 'تقني سام', 'تقني سامي', '9abla'], private: { sectors: [['clinics', 's']], survey: [['health', 1]] } },
  psychologist: { en: 'Psychologist', fr: 'Psychologue', ar: 'أخصائي نفساني', also: ['نفساني', 'أخصائية نفسانية'], hours: office },
  social_worker: { en: 'Social worker', fr: 'Travailleur social', ar: 'أخصائي اجتماعي', also: ['assistante sociale', 'assistant social', 'travailleuse sociale', 'أخصائية اجتماعية', 'مرشدة اجتماعية'], hours: office },
  child_protection: { en: 'Child protection delegate', fr: 'Délégué à la protection de l’enfance', ar: 'مندوب حماية الطفولة', also: ['protection de l enfance', 'delegue enfance', 'حماية الطفولة'], hours: office },
  engineer: { en: 'Engineer', fr: 'Ingénieur', ar: 'مهندس', also: ['state engineer', 'ingenieur de l administration', 'مهندس بالإدارة', 'engineer', 'ingenieur', 'ingenieure', 'مهندس', 'مهندسة', 'mohandes', 'mouhandes'], hours: office, private: { survey: [['all', 0], ['technical', 0]] } },
  architect: { en: 'Architect', fr: 'Architecte', ar: 'مهندس معماري', also: ['state architect', 'architecte de l administration', 'مهندس معماري بالإدارة', 'interior architect', 'architecte d interieur', 'architect', 'architecte', 'مهندس معماري', 'معماري'], hours: office },
  technician: { en: 'Technician', fr: 'Technicien', ar: 'تقني', also: ['state technician', 'technicien de l administration', 'تقني بالإدارة', 'technician', 'technicien', 'agent technique', 'adjoint technique', 'تقني'], hours: office, private: { survey: [['all', 1], ['technical', 1]] } },
  it: { en: 'IT analyst or programmer in the administration', fr: 'Analyste ou programmeur de l’administration', ar: 'محلل أو مبرمج بالإدارة', also: ['analyst', 'it analyst', 'analyste', 'محلل'], hours: office },
  court_clerk: { en: 'Court clerk', fr: 'Greffier', ar: 'كاتب محكمة', also: ['clerk of court', 'greffiere', 'greffe', 'huissier de tribunal', 'كاتبة محكمة'], hours: office },
  labour_inspector: { en: 'Labour inspector', fr: 'Inspecteur du travail', ar: 'متفقد شغل', also: ['labor inspector', 'inspecteur travail', 'inspection du travail', 'متفقد الشغل', 'تفقدية الشغل'], hours: office },
  treasury_bailiff: { en: 'Treasury bailiff', fr: 'Huissier du trésor', ar: 'عدل خزينة', also: ['huissier tresor', 'huissier du tresor', 'عدل الخزينة'], hours: office },
  librarian: { en: 'Librarian', fr: 'Bibliothécaire', ar: 'مكتبي', also: ['documentaliste', 'bibliotheque', 'conservateur bibliotheque', 'أمين مكتبة'], hours: office },
  preacher: { en: 'Preacher (Ministry of Religious Affairs)', fr: 'Prédicateur (ministère des Affaires religieuses)', ar: 'واعظ', also: ['preacher', 'predicateur', 'predicatrice', 'مرشد ديني', 'واعظة', 'wa3edh'] },
  admin_officer: { en: 'Administrative officer (ministry, town hall…)', fr: 'Agent administratif (ministère, municipalité…)', ar: 'موظف إداري (وزارة، بلدية…)', also: ['administrative officer', 'civil servant', 'office worker', 'town hall', 'administrateur', 'attache d administration', 'secretaire d administration', 'commis', 'fonctionnaire', 'municipalite', 'متصرف', 'ملحق إدارة', 'كاتب تصرف', 'موظف', 'إداري', 'موظف بلدية', 'mouwadhaf'], hours: office, categories: ['A1', 'A2', 'A3', 'B', 'C', 'D'] },
  tax_officer: { en: 'Tax or finance officer', fr: 'Agent du ministère des Finances', ar: 'عون بوزارة المالية', also: ['tax officer', 'tax inspector', 'inspecteur des impots', 'inspecteur des finances', 'agent des finances', 'controleur des impots', 'recette des finances', 'impots', 'قباضة', 'مالية', 'متفقد مالية'], hours: office, categories: ['A1', 'A2', 'A3', 'B', 'C', 'D'] },
  state_worker: { en: 'State or town hall worker', fr: 'Ouvrier de l’État ou d’une municipalité', ar: 'عامل دولة أو بلدية', also: ['state worker', 'school guard', 'gardien ecole', 'ouvrier', 'ouvriere', 'ouvrier municipal', 'عامل', 'عاملة', 'عامل بلدية', 'عملة الدولة', '3amel'], categories: [] },
  police: { en: 'Police officer or national guard', fr: 'Policier ou garde national', ar: 'عون أمن أو حرس وطني', also: ['police', 'policeman', 'policewoman', 'policier', 'policiere', 'garde nationale', 'gendarme', 'protection civile', 'firefighter', 'pompier', 'شرطي', 'شرطة', 'أمن', 'حرس وطني', 'حماية مدنية', 'hakem', '7akem'], categories: [] },
  soldier: { en: 'Soldier', fr: 'Militaire', ar: 'عسكري', also: ['army', 'army officer', 'armee', 'soldat', 'جيش', 'جندي', '3askri'], categories: [] },
  customs_officer: { en: 'Customs officer', fr: 'Douanier', ar: 'ديواني', also: ['customs', 'douane', 'agent des douanes', 'ديوانة', 'diwana', 'diweni'], categories: [] },
  judge: { en: 'Judge', fr: 'Magistrat', ar: 'قاض', also: ['magistrate', 'prosecutor', 'juge', 'procureur', 'قاضي', 'قضاة', '9adhi'], categories: [] },
  diplomat: { en: 'Diplomat', fr: 'Diplomate', ar: 'دبلوماسي', also: ['ambassador', 'consul', 'ambassadeur', 'سفير', 'قنصل'], categories: [] },
  resident: { en: 'Medical intern or resident', fr: 'Interne ou résident en médecine', ar: 'طبيب داخلي أو مقيم', also: ['medical resident', 'medical intern', 'interne', 'resident', 'jeune medecin', 'طبيب مقيم', 'طبيب داخلي'], categories: [] },
  // Private jobs. The level of a job inside a table is given only where the table names the job.
  waiter: { en: 'Waiter', fr: 'Serveur', ar: 'نادل', also: ['waitress', 'barman', 'serveuse', 'garcon de cafe', 'نادلة', 'قرسون', 'garsoun', 'serveur'], private: { only: true, sectors: [['hotels', 'w']], survey: [['hotels', 2]] } },
  cook: { en: 'Cook', fr: 'Cuisinier', ar: 'طباخ', also: ['chef de cuisine', 'cuisiniere', 'kitchen', 'commis de cuisine', 'طباخة', 'tabbekh', 'pizzaiolo'], private: { only: true, sectors: [['hotels', 'w', 's']], survey: [['hotels', 2]] } },
  receptionist: { en: 'Hotel receptionist', fr: 'Réceptionniste d’hôtel', ar: 'موظف استقبال في نزل', also: ['receptionist', 'receptionniste', 'reception', 'موظف استقبال', 'موظفة استقبال', 'استقبال'], private: { only: true, sectors: [['hotels', 'w', 's']], survey: [['hotels', 2]] } },
  seller: { en: 'Shop assistant or cashier', fr: 'Vendeur ou caissier', ar: 'بائع أو قابض', also: ['shop assistant', 'cashier', 'seller', 'salesperson', 'vendeur', 'vendeuse', 'caissier', 'caissiere', 'بائع', 'بائعة', 'قابض', 'قابضة', 'كاسيي', 'supermarket', 'supermarche', 'bayye3'], private: { only: true, sectors: [['trade', 'w']], survey: [['trade', 2]] } },
  shop_manager: { en: 'Shop or department manager', fr: 'Gérant de magasin ou chef de rayon', ar: 'متصرف مغازة أو رئيس جناح', also: ['shop manager', 'store manager', 'department manager', 'chef de rayon', 'gerant de magasin', 'responsable magasin', 'متصرف مغازة', 'رئيس جناح'], private: { only: true, sectors: [['trade', 'shop']], survey: [['trade', 0]] } },
  guard: { en: 'Security guard', fr: 'Agent de sécurité ou gardien', ar: 'عون حراسة', also: ['guard', 'night guard', 'watchman', 'gardien', 'gardienne', 'gardiennage', 'agent de securite', 'agent de gardiennage', 'vigile', 'حارس', 'عساس', '3assas', 'حراسة'], private: { only: true, sectors: [['security', 'w']] } },
  cleaner: { en: 'Cleaner', fr: 'Agent de nettoyage', ar: 'عون تنظيف', also: ['cleaner', 'cleaning lady', 'femme de menage', 'agent d entretien', 'nettoyage', 'عاملة نظافة', 'تنظيف', 'نظافة', 'منظفة'], private: { only: true, survey: [['support', 3]] } },
  baker: { en: 'Baker', fr: 'Boulanger', ar: 'خباز', also: ['boulangere', 'boulangerie', 'bakery', 'مخبزة', 'خبازة', 'khabbez', 'petrisseur', 'عجان'], private: { only: true, sectors: [['bakeries', 'w']], survey: [['industry', 3]] } },
  bank_clerk: { en: 'Bank employee', fr: 'Employé de banque', ar: 'موظف بنك', also: ['bank teller', 'bank clerk', 'banker', 'bank', 'banquier', 'banquiere', 'guichetier', 'banque', 'agent de banque', 'employee de banque', 'chef d agence bancaire', 'bank manager', 'بنك', 'موظفة بنك', 'banka'], private: { only: true, sectors: [['banks', 'w', 's', 'm']], survey: [['finance', 2], ['finance', 1], ['finance', 0]] } },
  insurance_clerk: { en: 'Insurance company employee', fr: 'Employé d’assurance', ar: 'موظف تأمين', also: ['insurance', 'insurance clerk', 'assurance', 'employe assurance', 'agent d assurance', 'تأمين'], private: { only: true, sectors: [['insurance', 'w', 's', 'm']], survey: [['finance', 2], ['finance', 1], ['finance', 0]] } },
  mechanic: { en: 'Car mechanic', fr: 'Mécanicien auto', ar: 'ميكانيكي سيارات', also: ['mechanic', 'mecanicien', 'garagiste', 'tolier', 'electricien auto', 'ميكانيكي', 'ميكانيسيان', 'mikanisyan'], private: { only: true, sectors: [['garages', 'w', 's']], survey: [['trade', 3]] } },
  pump_attendant: { en: 'Petrol station attendant', fr: 'Pompiste', ar: 'عامل محطة وقود', also: ['petrol station', 'gas station', 'pump attendant', 'station service', 'محطة وقود', 'محطة بنزين', 'كيوسك'], private: { only: true, sectors: [['garages', 'w']], survey: [['trade', 2]] } },
  garment_worker: { en: 'Clothing factory worker', fr: 'Ouvrier de la confection', ar: 'عامل في صناعة الملابس', also: ['seamstress', 'sewing', 'garment', 'garment worker', 'textile worker', 'couturiere', 'couture', 'ouvriere confection', 'confection', 'piqueuse', 'خياطة', 'خياط', 'معمل خياطة', 'khayyata'], private: { only: true, sectors: [['clothing', 'w']], survey: [['industry', 3]] } },
  metal_worker: { en: 'Metalworker or welder', fr: 'Ouvrier de la métallurgie, soudeur', ar: 'عامل تعدين أو لحام', also: ['welder', 'metal worker', 'metalworker', 'soudeur', 'tourneur', 'fraiseur', 'chaudronnier', 'metallurgie', 'لحام', 'سودور', 'soudour'], private: { only: true, sectors: [['metal', 'w', 's']], survey: [['industry', 3]] } },
  builder: { en: 'Builder (mason, plumber, painter…)', fr: 'Ouvrier du bâtiment (maçon, plombier, peintre…)', ar: 'عامل بناء (بناء، سباك، دهان…)', also: ['builder', 'mason', 'bricklayer', 'plumber', 'house painter', 'electrician', 'tiler', 'construction worker', 'building worker', 'macon', 'plombier', 'peintre', 'peintre en batiment', 'electricien', 'carreleur', 'ferrailleur', 'manoeuvre', 'ouvrier batiment', 'chef de chantier', 'chantier', 'بناء', 'سباك', 'دهان', 'كهربائي', 'عامل بناء', 'حضيرة', 'مرمة', 'bannay', 'bannay marma', 'plombi'], private: { only: true, sectors: [['building', 'w', 's']], survey: [['building', 3]] } },
  lorry_driver: { en: 'Lorry or delivery driver', fr: 'Chauffeur de camion ou livreur', ar: 'سائق شاحنة أو توصيل', also: ['lorry driver', 'truck driver', 'delivery driver', 'courier', 'chauffeur poids lourd', 'chauffeur camion', 'chauffeur livreur', 'livreur', 'routier', 'سائق شاحنة', 'عامل توصيل', 'chauffeur kamyoun'], private: { only: true, sectors: [['goods_transport', 'w', 's']], survey: [['transport', 3]] } },
  pharmacy_assistant: { en: 'Pharmacy assistant', fr: 'Préparateur en pharmacie', ar: 'مساعد صيدلي', also: ['pharmacy employee', 'pharmacist assistant', 'preparateur pharmacie', 'preparatrice en pharmacie', 'vendeur en pharmacie', 'vendeuse en pharmacie', 'employe de pharmacie', 'محضر أدوية', 'عامل صيدلية', 'مستخدم صيدلية', 'مساعدة صيدلي'], private: { only: true, sectors: [['pharmacies', 'w']], survey: [['trade', 2]] } },
  travel_agent: { en: 'Travel agency employee', fr: 'Employé d’agence de voyages', ar: 'موظف وكالة أسفار', also: ['travel agent', 'travel agency', 'agent de voyage', 'agence de voyage', 'وكالة أسفار'], private: { only: true, sectors: [['travel', 'w', 's']], survey: [['support', 1]] } },
  journalist: { en: 'Newspaper or news site staff, journalist', fr: 'Journaliste, personnel de la presse écrite', ar: 'صحفي أو عون بالصحافة المكتوبة', also: ['journalist', 'reporter', 'journaliste', 'صحفي', 'صحفية', 'صحافي', 'sahafi'], private: { only: true, sectors: [['press', 'w', 's', 'm']] } },
  developer: { en: 'Software developer or engineer', fr: 'Développeur ou ingénieur logiciel', ar: 'مطور أو مهندس برمجيات', also: ['developer', 'programmer', 'software engineer', 'computer scientist', 'developpeur', 'developpeuse', 'programmeur', 'ingenieur logiciel', 'ingenieur informatique', 'informaticien', 'informaticienne', 'software developer', 'developpeur informatique', 'developpeur web', 'web developer', 'full stack', 'mobile developer', 'مطور برمجيات', 'مهندس برمجيات', 'مهندس برمجيات وتطبيقات', 'مبرمج', 'مبرمجة', 'مطور', 'مهندس إعلامية', 'إعلامية', 'dev'], private: { only: true, survey: [['information', 0], ['information', 1]] } },
  call_centre: { en: 'Call centre agent', fr: 'Téléconseiller (centre d’appels)', ar: 'عون مركز نداء', also: ['call center', 'call centre', 'call center agent', 'teleconseiller', 'teleoperateur', 'teleoperatrice', 'centre d appel', 'centre appel', 'مركز نداء', 'مركز اتصال'], private: { only: true, survey: [['support', 2]] } },
  accountant: { en: 'Accountant', fr: 'Comptable', ar: 'محاسب', also: ['accounting', 'bookkeeper', 'comptabilite', 'aide comptable', 'محاسبة', 'mo7aseb', 'mouhaseb'], private: { only: true, survey: [['all', 1], ['all', 2]] } },
  secretary: { en: 'Secretary or office assistant', fr: 'Secrétaire ou assistant administratif', ar: 'سكرتير أو مساعد إداري', also: ['secretary', 'office assistant', 'secretaire', 'assistante de direction', 'assistant administratif', 'assistante administrative', 'سكرتير', 'سكرتيرة', 'كاتبة'], private: { only: true, survey: [['all', 2]] } },
  hairdresser: { en: 'Hairdresser', fr: 'Coiffeur', ar: 'حلاق', also: ['barber', 'coiffeuse', 'coiffure', 'estheticienne', 'حلاقة', 'حجام', '7ajjem', 'hajjem'], private: { only: true, survey: [['services', 2]] } },
  // Private jobs with market figures only.
  ai_engineer: { en: 'AI engineer', fr: 'Ingénieur en intelligence artificielle', ar: 'مهندس ذكاء اصطناعي', also: ['ai', 'artificial intelligence', 'artificial intelligence engineer', 'machine learning', 'machine learning engineer', 'ml engineer', 'mlops', 'llm engineer', 'ai developer', 'ingenieur ia', 'ingenieur intelligence artificielle', 'intelligence artificielle', 'developpeur ia', 'ذكاء اصطناعي', 'الذكاء الاصطناعي'], private: { only: true } },
  data_scientist: { en: 'Data scientist, engineer or analyst', fr: 'Data scientist, engineer ou analyst', ar: 'عالم أو مهندس أو محلل بيانات', also: ['data scientist', 'data engineer', 'data analyst', 'data', 'business intelligence', 'power bi', 'analyste de donnees', 'ingenieur data', 'عالم بيانات', 'مهندس بيانات', 'محلل بيانات'], private: { only: true } },
  devops_engineer: { en: 'DevOps or cloud engineer', fr: 'Ingénieur DevOps ou cloud', ar: 'مهندس ديف أوبس أو سحابة', also: ['devops', 'devops engineer', 'cloud engineer', 'cloud', 'sre', 'ingenieur cloud', 'ingenieur devops', 'ديف أوبس'], private: { only: true } },
  cybersecurity_engineer: { en: 'Cybersecurity engineer', fr: 'Ingénieur en cybersécurité', ar: 'مهندس أمن سيبراني', also: ['cybersecurity', 'cyber security', 'security engineer', 'pentester', 'cybersecurite', 'securite informatique', 'أمن سيبراني', 'الأمن السيبراني', 'أمن معلومات'], private: { only: true } },
  software_architect: { en: 'Software architect', fr: 'Architecte logiciel', ar: 'معماري برمجيات', also: ['cloud architect', 'architecte cloud', 'architecte informatique', 'solutions architect', 'tech lead'], private: { only: true } },
  software_tester: { en: 'Software tester', fr: 'Testeur logiciel', ar: 'مختبر برمجيات', also: ['tester', 'qa engineer', 'qa', 'testeur', 'ingenieur qa', 'ingenieur test'], private: { only: true } },
  it_support: { en: 'IT support technician', fr: 'Technicien support informatique', ar: 'تقني دعم إعلامي', also: ['it support', 'helpdesk', 'help desk', 'it technician', 'technicien informatique', 'support informatique', 'تقني إعلامية'], private: { only: true } },
  it_project_manager: { en: 'IT project manager', fr: 'Chef de projet informatique', ar: 'رئيس مشروع إعلامي', also: ['scrum master', 'product owner', 'chef de projet it'], private: { only: true } },
  chemical_engineer: { en: 'Chemical engineer', fr: 'Ingénieur chimiste', ar: 'مهندس كيميائي', also: ['process engineer', 'chemist', 'ingenieur chimie', 'ingenieur genie chimique', 'genie chimique', 'genie des procedes', 'ingenieur procedes', 'chimiste', 'مهندس كيمياء', 'كيميائي', 'هندسة كيميائية'], private: { only: true } },
  civil_engineer: { en: 'Civil engineer', fr: 'Ingénieur en génie civil', ar: 'مهندس مدني', also: ['structural engineer', 'building engineer', 'site manager', 'ingenieur civil', 'genie civil', 'ingenieur btp', 'ingenieur batiment', 'ingenieur structure', 'conducteur de travaux', 'هندسة مدنية', 'مهندس بناء', 'مهندس مدنية'], private: { only: true } },
  mechanical_engineer: { en: 'Mechanical engineer', fr: 'Ingénieur mécanique', ar: 'مهندس ميكانيك', also: ['maintenance engineer', 'mechatronics engineer', 'design engineer', 'ingenieur mecanicien', 'genie mecanique', 'ingenieur maintenance', 'ingenieur mecatronique', 'mecatronique', 'مهندس ميكانيكي', 'هندسة ميكانيكية', 'مهندس صيانة'], private: { only: true } },
  electrical_engineer: { en: 'Electrical engineer', fr: 'Ingénieur électrique', ar: 'مهندس كهرباء', also: ['automation engineer', 'ingenieur electricite', 'ingenieur electricien', 'ingenieur electromecanique', 'genie electrique', 'ingenieur automatisme', 'automaticien', 'مهندس كهربائي', 'هندسة كهربائية', 'مهندس آلية'], private: { only: true } },
  electronics_engineer: { en: 'Embedded systems or robotics engineer', fr: 'Ingénieur en systèmes embarqués ou robotique', ar: 'مهندس أنظمة مدمجة أو روبوتيك', also: ['embedded engineer', 'embedded systems engineer', 'embedded systems', 'electronics engineer', 'electronic engineer', 'robotics engineer', 'robotics', 'iot engineer', 'ingenieur electronique', 'ingenieur embarque', 'systemes embarques', 'ingenieur robotique', 'robotique', 'مهندس إلكترونيك', 'مهندس روبوتيك', 'أنظمة مدمجة'], private: { only: true } },
  industrial_engineer: { en: 'Industrial or production engineer', fr: 'Ingénieur industriel ou de production', ar: 'مهندس صناعي أو إنتاج', also: ['industrial engineer', 'production engineer', 'methods engineer', 'manufacturing engineer', 'ingenieur industriel', 'ingenieur production', 'ingenieur methodes', 'genie industriel', 'مهندس صناعي', 'مهندس إنتاج'], private: { only: true } },
  quality_engineer: { en: 'Quality or safety engineer', fr: 'Ingénieur qualité ou sécurité (HSE)', ar: 'مهندس جودة أو سلامة', also: ['quality engineer', 'hse engineer', 'hse', 'qhse', 'safety engineer', 'quality manager', 'ingenieur qualite', 'ingenieur hse', 'responsable qualite', 'مهندس جودة', 'مهندس سلامة'], private: { only: true } },
  energy_engineer: { en: 'Energy engineer (solar, wind)', fr: 'Ingénieur en énergie (solaire, éolien)', ar: 'مهندس طاقة (شمسية، رياح)', also: ['energy engineer', 'solar engineer', 'wind engineer', 'renewable energy', 'renewable energy engineer', 'ingenieur energie', 'ingenieur energetique', 'ingenieur solaire', 'ingenieur photovoltaique', 'energie renouvelable', 'مهندس طاقة', 'مهندس طاقات متجددة', 'طاقة شمسية'], private: { only: true } },
  aeronautical_engineer: { en: 'Aeronautical engineer', fr: 'Ingénieur aéronautique', ar: 'مهندس طيران', also: ['aerospace engineer', 'aircraft engineer', 'aeronautics', 'aeronautique', 'هندسة طيران'], private: { only: true } },
  petroleum_engineer: { en: 'Petroleum engineer', fr: 'Ingénieur pétrolier', ar: 'مهندس نفط', also: ['oil engineer', 'drilling engineer', 'reservoir engineer', 'ingenieur petrole', 'ingenieur forage', 'ingenieur reservoir', 'مهندس بترول', 'هندسة نفط'], private: { only: true } },
  geologist: { en: 'Geologist', fr: 'Géologue', ar: 'جيولوجي', also: ['geophysicist', 'geophysicien', 'ingenieur geologue', 'جيولوجية'], private: { only: true } },
  mining_engineer: { en: 'Mining or cement engineer', fr: 'Ingénieur mines ou ciment', ar: 'مهندس مناجم أو إسمنت', also: ['mining engineer', 'ingenieur mines', 'ingenieur minier', 'مهندس مناجم'], private: { only: true } },
  food_engineer: { en: 'Food industry engineer', fr: 'Ingénieur agroalimentaire', ar: 'مهندس صناعات غذائية', also: ['food engineer', 'ingenieur agro alimentaire', 'agroalimentaire', 'مهندس صناعة غذائية'], private: { only: true } },
  agronomist: { en: 'Agronomist', fr: 'Ingénieur agronome', ar: 'مهندس فلاحي', also: ['agricultural engineer', 'agronome', 'ingenieur agricole', 'مهندس زراعي', 'مهندس فلاحة'], private: { only: true } },
  environmental_engineer: { en: 'Environmental or water engineer', fr: 'Ingénieur environnement ou hydraulique', ar: 'مهندس بيئة أو مياه', also: ['environmental engineer', 'environment engineer', 'water engineer', 'ingenieur environnement', 'ingenieur hydraulique', 'مهندس بيئة', 'مهندس مياه'], private: { only: true } },
  textile_engineer: { en: 'Textile engineer', fr: 'Ingénieur textile', ar: 'مهندس نسيج', also: ['هندسة نسيج'], private: { only: true } },
  lawyer: { en: 'Lawyer or legal officer', fr: 'Avocat ou juriste', ar: 'محام أو مستشار قانوني', also: ['lawyer', 'legal officer', 'legal adviser', 'attorney', 'avocat', 'avocate', 'juriste', 'محامي', 'محامية', 'محام', 'مستشار قانوني', 'mou7ami', 'mohami'], private: { only: true } },
  financial_analyst: { en: 'Financial analyst, auditor or controller', fr: 'Analyste financier, auditeur ou contrôleur de gestion', ar: 'محلل مالي أو مدقق أو مراقب تصرف', also: ['financial analyst', 'finance', 'auditor', 'management controller', 'analyste financier', 'auditeur', 'auditrice', 'controleur de gestion', 'controle de gestion', 'محلل مالي', 'مدقق حسابات', 'مدقق', 'مراقب تصرف'], private: { only: true } },
  hr_officer: { en: 'Human resources officer', fr: 'Chargé de ressources humaines', ar: 'مكلف بالموارد البشرية', also: ['hr', 'human resources', 'hr manager', 'recruiter', 'payroll officer', 'rh', 'ressources humaines', 'responsable rh', 'drh', 'recruteur', 'gestionnaire de paie', 'charge de recrutement', 'موارد بشرية', 'الموارد البشرية'], private: { only: true } },
  marketing_officer: { en: 'Marketing officer or community manager', fr: 'Chargé de marketing ou community manager', ar: 'مكلف بالتسويق أو مدير صفحات', also: ['marketing', 'community manager', 'digital marketing', 'social media manager', 'marketeur', 'marketing digital', 'تسويق', 'التسويق'], private: { only: true } },
  graphic_designer: { en: 'Graphic or web designer', fr: 'Graphiste ou designer', ar: 'مصمم غرافيك', also: ['graphic designer', 'designer', 'ui designer', 'ux designer', 'web designer', 'graphiste', 'webdesigner', 'infographiste', 'مصمم', 'مصممة'], private: { only: true } },
  logistics_officer: { en: 'Logistics, transit or purchasing officer', fr: 'Responsable logistique, transit ou achats', ar: 'مسؤول لوجستيك أو عبور أو شراءات', also: ['logistics', 'logistics manager', 'supply chain', 'supply chain manager', 'buyer', 'purchasing', 'logistique', 'logisticien', 'transitaire', 'acheteur', 'لوجستيك'], private: { only: true } },
  project_manager: { en: 'Project manager', fr: 'Chef de projet', ar: 'رئيس مشروع', also: ['cheffe de projet', 'مدير مشروع'], private: { only: true } },
  warehouse_worker: { en: 'Warehouse worker', fr: 'Magasinier', ar: 'أمين مخزن', also: ['storekeeper', 'warehouse', 'forklift driver', 'order picker', 'magasiniere', 'cariste', 'preparateur de commandes', 'عامل مخزن', 'مخزن', 'magazinier'], private: { only: true } },
  factory_worker: { en: 'Factory worker', fr: 'Opérateur de production', ar: 'عامل مصنع', also: ['factory', 'production operator', 'operator in a factory', 'ouvrier d usine', 'ouvriere d usine', 'ouvrier usine', 'operatrice de production', 'عاملة مصنع', 'عون إنتاج', 'مصنع'], private: { only: true } },
} satisfies Record<string, Job>;
export type JobId = keyof typeof list;
const jobs: Record<JobId, Job> = list;
export const jobIds = Object.keys(jobs) as JobId[];
type Paid = keyof typeof data.jobs;
const paid = data.jobs as Record<Paid, { extra: number; ranks: { fr: string; ar: string; category: string; base: number[]; allowance: number }[] }>;
const isPaid = (id: JobId): id is JobId & Paid => id in paid;
type Pay = 'gross' | 'net' | 'unknown';
type Span = [low: number, high: number | null];
type Asked = { en: string; fr: string; ar: string; quarter: number; median: number; three_quarters: number; by_experience: number[] | null; source: string };
type Ranges = { en: string; fr: string; ar: string; levels: [Span | null, Span, Span]; source: string }[];
const market = marketPay as unknown as { sources: Record<string, { url: string; updated: string; pay: Pay }>; asked: Record<string, Asked>; jobs: Partial<Record<JobId, { asked: string | null; ranges: Ranges }>> };
function marketOf(id: JobId) {
  const found = market.jobs[id];
  if (!found) return null;
  const asked = found.asked === null ? null : market.asked[found.asked]!;
  const numbers = found.ranges.flatMap(({ levels }) => levels.flatMap((span) => span ?? []).filter((one) => one !== null));
  const span = (one: Span | null) => one && { low: one[0], high: one[1] };
  return {
    lowest: numbers.length ? Math.min(...numbers) : null,
    experienced: found.ranges.length ? { low: Math.min(...found.ranges.map(({ levels }) => levels[1][0])), high: Math.max(...found.ranges.map(({ levels }) => levels[1][1] ?? levels[1][0])) } : null,
    median_asked: asked?.median ?? null,
    highest: numbers.length ? Math.max(...numbers) : null,
    pay: found.ranges.length ? market.sources[found.ranges[0]!.source]!.pay : ('unknown' as const),
    asked: asked && {
      who: asked.en, who_fr: asked.fr, who_ar: asked.ar, quarter: asked.quarter, median: asked.median, three_quarters: asked.three_quarters,
      by_experience: asked.by_experience && { under_1_year: asked.by_experience[0]!, from_1_to_5: asked.by_experience[1]!, over_5: asked.by_experience[2]! },
      url: market.sources[asked.source]!.url,
    },
    ranges: found.ranges.map(({ en, fr, ar, levels: [starting, experienced, senior], source }) => ({ role: en, role_fr: fr, role_ar: ar, starting: span(starting), experienced: span(experienced)!, senior: span(senior)!, url: market.sources[source]!.url, updated: market.sources[source]!.updated })),
  };
}
const surveyUrl = 'https://www.ins.tn/sites/default/files-ftp3/files/publication/pdf/enqu%C3%AAte%20empl%20salair-2022_0.pdf';
export const jobNames = (language: 'en' | 'fr' | 'ar') => jobIds.map((id) => ({ id, name: jobs[id][language], paid: isPaid(id), sector: jobs[id].private?.only ? ('private' as const) : ('public' as const) }));

/** The pay tables that cover this job in private firms, with the levels it can have. */
export const tablesOf = (id: JobId) => (jobs[id].private?.sectors ?? []).map(([key, ...groups]) => ({ ...sectors[key], levels: sectors[key].levels.filter(([, , group]) => groups.includes(group)) }));
export { sectors as payTables };
/** Whether this is a job of the state only, with no private firm. */
export const isPublicOnly = (id: JobId) => !jobs[id].private;
/** An amount of a table with the 5 % of decree 68 for each 1 January since the table. */
export function withRaises(value: number, since: string, year: number) {
  for (let i = Math.max(2025, Number(since.slice(0, 4))); i < year; i++) value = round(value * 1.05);
  return value;
}

export const input = z.object({
  job: z.string().trim().min(2).max(100).optional().describe('One job, public or private, in any language: teacher in a lycée, infirmier, طبيب, caissière, macon, bank teller. Say which school level for a teacher. Leave out to list them all.'),
  year: z.number().int().optional().describe('2026, 2027 or 2028: the raises of these three years are already fixed. Leave out for the current year.'),
  head_of_family: z.boolean().default(false).describe('For the net pay: whether this person is the head of the family for tax. Ask if unclear.'),
  children: z.number().int().min(0).max(20).default(0).describe('For the net pay of a head of the family: dependent children under 20'),
});
const money = z.number().describe('Dinars a month');
const range = z.object({ first_step: money, last_step: money }).describe('From the first to the last step of the rank. People climb with years of service');
const guide = z.object({ low: money, high: money.nullable().describe('Null: "and more"') });
const output = z.object({
  year: z.number().int(),
  job: z.object({ id: z.string(), name: z.string(), name_fr: z.string(), name_ar: z.string() }).nullable().describe('Null: every job is in `jobs`'),
  hours: z.object({ weekly: z.number(), kind: z.enum(['teaching', 'work']).describe('teaching: hours in class only, without preparing and marking'), after_20_years: z.number().optional(), after_25_years: z.number().optional() }).nullable().describe('Legal hours a week. Null: not on record, or one job was not asked for'),
  ranks: z.array(z.object({ rank: z.string(), rank_ar: z.string(), category: z.string(), gross: range, net: range, raise: z.number().describe('Dinars gross added on 1 January of this year. Already in the figures') })).describe('Lowest rank first. Empty: no pay on record that we trust'),
  averages_2025: z.array(z.object({ category: z.string(), gross: money })).describe('Official average gross of all civil servants of this category in 2025, every allowance included. Not the average of this job'),
  private: z
    .array(
      z.object({
        sector: z.string(), sector_fr: z.string(), sector_ar: z.string(),
        table_since: z.string().describe('Date of the pay table used. An old date means that a newer table may exist, with more'),
        gazette: z.string(), url: z.string().describe('Copy of the gazette pages'),
        weekly_hours: z.number().nullable().describe('Null: not on record here'),
        levels: z.array(z.object({ level: z.string(), level_ar: z.string(), base: range, allowances: money.nullable().describe('Transport and presence, a month, on top of the base. Null: not on record'), net: range, minimum_wage_applies: z.boolean().describe('True: the first step of the table is under the minimum wage, which replaces it') })),
      }),
    )
    .describe('The legal minimum in private firms, by sector: base pay for a full month, with the raises of decree 68 of 2026. Not what firms really pay. Empty: no table on record'),
  survey_2022: z.array(z.object({ group: z.string(), group_fr: z.string(), group_ar: z.string(), average: money, median: money })).describe('What firms of 6 people or more really paid in 2022 (INS): gross base pay of permanent staff in this sector and level, many jobs together'),
  market: z
    .object({
      lowest: money.nullable().describe('Bottom of the ranges for a beginner. Null: no ranges on record'),
      experienced: guide.nullable().describe('Usual range of someone with experience: the middle to quote between `lowest` and `highest`'),
      median_asked: money.nullable().describe('What the middle candidate asks for: see `asked` for who is counted. Not a pay received'),
      highest: money.nullable().describe('Top of the ranges for a senior. A few people reach it'),
      pay: z.enum(['gross', 'net', 'unknown']).describe('Whether `lowest`, `highest` and `ranges` are gross or net a month'),
      asked: z.object({ who: z.string().describe('The candidates counted. It can be a wider group than the job'), who_fr: z.string(), who_ar: z.string(), quarter: money.describe('A quarter of them ask for less'), median: money, three_quarters: money.describe('A quarter of them ask for more'), by_experience: z.object({ under_1_year: money, from_1_to_5: money, over_5: money }).nullable().describe('Median by years of experience'), url: z.string() }).nullable().describe('What candidates ask for in their CV on Tanitjobs.com, all levels, gross or net not said'),
      ranges: z.array(z.object({ role: z.string(), role_fr: z.string(), role_ar: z.string(), starting: guide.nullable().describe('Null: rarely open to beginners'), experienced: guide, senior: guide, url: z.string(), updated: z.string() })).describe('Guide ranges given by Tanitjobs.com, by experience'),
    })
    .nullable()
    .describe('Examples of what the private market pays for this job, from a job site. Not official and not a legal minimum. Null: none on record'),
  minimum_wage: z.object({ hours_48: money, hours_40: money }).describe('Gross monthly SMIG of this year'),
  jobs: z.array(z.object({ id: z.string(), name: z.string(), name_ar: z.string(), sector: z.enum(['public', 'private']), market: z.object({ lowest: money.nullable(), experienced: guide.nullable(), median_asked: money.nullable(), highest: money.nullable(), pay: z.enum(['gross', 'net', 'unknown']) }).nullable().describe('Private market examples, see `market`'), private_minimum: z.object({ gross: z.object({ start: money, top: money }), net: z.object({ start: money, top: money }) }).nullable().describe('Legal minimum in private firms, allowances included'), gross: z.object({ start: money, top: money }).nullable(), net: z.object({ start: money, top: money }).nullable() })).describe('Every job, when none was asked for: first step of the lowest rank, last step of the highest one. Null: no pay on record that we trust'),
  ...provenance,
});

const words = (text: string) => key(text).split(' ').filter((word) => !['de', 'du', 'des', 'd', 'l', 'la', 'le', 'en', 'a', 'of', 'in', 'the', 'an'].includes(word)).map((word) => (/^[a-z]{4,}s$/.test(word) ? word.slice(0, -1) : word));
const known = jobIds.flatMap((id) => [id, jobs[id].en, jobs[id].fr, jobs[id].ar, ...jobs[id].also].map((name) => ({ id, words: words(name) })));
// "Teacher" alone can be three jobs, with 2,000 dinars between them.
const vague = ['teacher', 'prof', 'profeseur', 'professeur', 'profesor', 'professor', 'enseignant', 'enseignante', 'أستاذ', 'أستاذة', 'ostedh', 'inspecteur', 'inspector'].map((word) => words(word).join(' '));

export function findJob(asked: string): JobId {
  const wanted = words(asked);
  if (vague.includes(wanted.join(' '))) throw new ToolError(`"${asked}" can be several jobs with very different pay. Ask which one: a primary school, secondary school or university teacher, or a school or labour inspector.`);
  // The longest name whose words are all in the question: "specialist doctor" wins over "doctor".
  const inside = known.filter((name) => name.words.length && name.words.every((word) => wanted.includes(word)));
  const longest = Math.max(0, ...inside.map((name) => name.words.length));
  const best = new Set(inside.filter((name) => name.words.length === longest).map((name) => name.id));
  if (best.size === 1) return [...best][0]!;
  if (best.size > 1) throw new ToolError(`"${asked}" can be ${[...best].map((id) => jobs[id].en).join(' or ')}. Ask which one.`);
  const whole = wanted.join(' ');
  const near = new Set(whole.length >= 6 ? known.filter((name) => distance(name.words.join(' '), whole) === 1).map((name) => name.id) : []);
  if (near.size === 1) return [...near][0]!;
  if (wanted.some((word) => vague.includes(word))) return findJob('teacher');
  throw new ToolError(`No pay on record for "${asked}". Say so, and do not guess a salary. The legal minimum wage is in tunisia_net_salary. Covered: ${jobIds.map((id) => jobs[id].en).join(', ')}.`);
}

export function registerJobs(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_job_salary',
    {
      title: 'Pay and hours of public and private jobs in Tunisia',
      description:
        'What a job pays in Tunisia. Public jobs: teachers, doctors, nurses, engineers, clerks and more, gross and net, rank by rank, with their legal hours. Private jobs: the legal minimum of the sector pay table (hotels, shops, banks, building, garages, clothing, clinics, private schools, security and more) what firms really paid in the 2022 INS survey, and market examples (lowest, median, highest) for about 50 jobs: software, AI, data, chemical, civil, mechanical and other engineers, lawyers, accountants, marketing and more. With the raises already fixed for 2026, 2027 and 2028. ' +
        'For questions like "9addech ychid ostedh thanawi?", "كم راتب ممرض في تونس؟", "salaire d’une caissière ?" "chhal ychid ingénieur informatique?" or "what does an AI engineer earn in Tunisia?". To compare one person’s pay with the legal minimum, use tunisia_pay_check.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ job, year = Number(tunisNow(deps.now()).date.slice(0, 4)), head_of_family, children }) => {
      const css = solidarity[year];
      if (css === undefined) throw new ToolError(`This tool has the pay of ${jobYears.join(', ')}, not of ${year}. Say so; do not guess it.`);
      const family = head_of_family ? familyDeduction({ children, students: 0, disabled_children: 0 }) : 0;
      const net = (gross: number) => round(payslip(gross, 12, family, css, publicRate).net / 12);
      const ranksOf = (id: Paid) =>
        paid[id].ranks.map((rank) => {
          const steps = raises[rank.category as Category];
          const more = rank.allowance + paid[id].extra + steps.slice(0, year - 2025).reduce((sum, one) => sum + one, 0);
          const [first, last] = [rank.base[0]! + more, rank.base[1]! + more];
          return { rank: rank.fr, rank_ar: rank.ar, category: rank.category, gross: { first_step: first, last_step: last }, net: { first_step: net(first), last_step: net(last) }, raise: steps[year - 2026]! };
        });

      const smig = minimumWage[year]!;
      const privateOf = (one: JobId) =>
        tablesOf(one).map((sector) => {
          // 48 hours a week are 208 hours a month
          const monthly = (value: number) => { const raised = withRaises(value, sector.since, year); return Math.max(smig.hours_48, round(sector.hourly ? raised * 208 : raised)); };
          return {
            sector: sector.en, sector_fr: sector.fr, sector_ar: sector.ar, table_since: sector.since, gazette: sector.gazette, url: sector.url, weekly_hours: sector.hours,
            levels: sector.levels.map(([level, level_ar, group, first, last]) => {
              const base = { first_step: monthly(first), last_step: monthly(last) };
              const extra = sector.allowances?.[group];
              const allowances = extra === undefined ? null : withRaises(extra, sector.since, year);
              const take = (value: number) => round(payslip(value + (allowances ?? 0), 12, family, css).net / 12);
              return { level, level_ar, base, allowances, net: { first_step: take(base.first_step), last_step: take(base.last_step) }, minimum_wage_applies: base.first_step === smig.hours_48 };
            }),
          };
        });

      const id = job === undefined ? null : findJob(job);
      const ranks = id && isPaid(id) ? ranksOf(id) : [];
      const categories = id ? (jobs[id].categories ?? [...new Set(ranks.map((rank) => rank.category as Category))]) : [];

      const inPrivate = id ? privateOf(id) : [];
      const survey = (id && jobs[id].private?.survey) || [];
      const only = id ? jobs[id].private?.only : undefined;
      const examples = id && marketOf(id);
      const notes: string[] = [];
      if (!id || ranks.length) {
        notes.push('Public jobs: the gross is the base pay of the rank plus its main monthly allowance. Transport, bonuses, night and duty shifts, extra hours, a post as head and family benefits are left out, so a real payslip is often higher. Say "at least" or "about".');
        notes.push('Calculated from the decrees as collected by OpenFisca Tunisia. Its authors mark the way several raises add up as probable, not certain, and this project could not open the original gazettes.');
        notes.push(`The net is an estimate for ${head_of_family ? `a head of the family with ${children} children` : 'a single person'}, after 12.95 % of contributions (CNRPS), income tax and the solidarity contribution.`);
        if (year === 2028) notes.push('The raise of 2028 is in the decree. The taxes of 2028 are not voted yet: this uses those of 2027.');
      }
      if (id === 'secondary_teacher') notes.push('150 dinars of the monthly allowance (decree 2015-1162) were read in other decrees that quote it, not in its own text. Checked against the 1,724 net a month that the press gave for a secondary teacher in April 2026: it is inside this range for 2025.');
      if (id && !ranks.length && !only) notes.push('There is no public pay on record for this job that we trust: some allowances are missing or were never published. Say so, and do not guess. An average of a category is not the pay of this job.');
      if (id === 'agrege' || id === 'pe_teacher') notes.push('The figures we found are below those of an ordinary teacher, so a part must be missing. They are left out.');
      if (id === 'judge') notes.push('One thing is known: judges get 120 dinars gross more a month on 1 January of 2026, 2027 and 2028 (decree 65 of 2026).');
      if (id === 'state_worker') notes.push('INS average gross of state workers in 2025: 1,383.6 dinars for unit 1, 1,461.2 for unit 2 and 1,672.5 for unit 3.');
      if (id === 'nurse') notes.push('The rank between Infirmier and Infirmier major is left out: its figure counts about 300 dinars twice.');
      const hours = id ? jobs[id].hours : undefined;
      if (hours?.kind === 'teaching') notes.push('The hours are hours in class, from an unofficial copy of the decrees (73-126 and later ones).' + (id === 'primary_teacher' ? ' Primary teachers have the same hours as secondary ones since September 2015 (decree 2013-2225, article 45).' : ''));
      if (hours === office) notes.push('40 hours are the winter timetable. Offices work less in summer and in Ramadan.');
      if (id && !hours && !only) notes.push('The legal hours of this job are not on record here. Say so, and do not guess them.');

      if (!id || inPrivate.length) {
        notes.push('Private jobs: these are the least that the pay table of the sector allows for a full month (48 hours a week where the table is by the hour), with 5 % more on 1 January of 2026, 2027 and 2028 (decree 68 of 2026) and never under the minimum wage. Firms may pay more. Say "at least", never "the salary is".');
        notes.push('The level inside the table is written on the contract or the payslip. Do not guess it for a person. A firm that gave the same raise or more in the same year does not owe the 5 % again.');
      }
      const old = inPrivate.filter((one) => one.table_since < '2021');
      if (old.length) notes.push(`The table of ${old.map((one) => `${one.sector.toLowerCase()} dates from ${one.table_since.slice(0, 4)}`).join(', ')}. No newer one was found. If one exists, the minimum is higher.`);
      if (inPrivate.some((one) => one.levels.some((level) => level.minimum_wage_applies))) notes.push('Where the table is under the minimum wage, the minimum wage for 48 hours a week is shown instead. For 40 hours it is lower.');
      if (only && !inPrivate.length) notes.push('No pay table on record for this job, so the only legal floor given here is the minimum wage.' + (survey.length ? ' The figures of the survey are for many jobs together: say so, and do not turn them into the pay of this job.' : ''));
      if (!id || examples) {
        notes.push('Market examples: they come from one job site, Tanitjobs.com, and are not official. Give the lowest, the range of an experienced person and the highest together, say "about", and say where they come from. The median asked is a separate figure. Real pay depends on the firm, the town, languages and experience.');
        if (!id || examples?.asked) notes.push('The median is what candidates ask for, not what they are paid. It counts everyone, many of them beginners, so it can sit near or even under the bottom of the ranges.');
        if (!id || examples?.ranges.length) notes.push('The ranges are estimates by the job site, which does not say how it made them. Other pages of the same site give other figures for some IT jobs. Bonuses are left out.');
      }
      if (examples?.asked && id !== 'engineer' && id !== 'data_scientist' && ['data', 'engineer', 'it', 'legal', 'bank', 'insurance', 'cashier', 'finance'].includes(market.jobs[id!]!.asked!)) notes.push(`The median here is for ${examples.asked.who}, not for this job alone. Say so.`);
      if (survey.length) notes.push('The INS survey is from 2022, when the minimum wage was near 460 dinars. Pay has gone up since. It has no figure for one job alone, none for firms under 6 people, and it counts public companies too.');
      if (only && !inPrivate.some((one) => one.weekly_hours)) notes.push('The Labour Code sets 48 hours a week at most, and an agreement can lower it to 40. The hours of this job are not on record here.');
      if (id === 'waiter' || id === 'cook') notes.push('This is the table of tourist hotels; 5-star hotels must add 10 %. Cafés and restaurants outside hotels have their own agreement: the tables we could read are all under the minimum wage, so there the minimum wage applies. Tips are not counted.');
      if (id === 'guard') notes.push('60 hours a week is the figure for guards on site. It is 48 for video surveillance.');
      if (id === 'bank_clerk' || id === 'insurance_clerk') notes.push('Bonuses, extra monthly payments and allowances are not counted. They can be large in this sector.');
      if (id === 'builder') notes.push('For people employed by a building firm. A self-employed plumber or painter sets their own price.');

      const structuredContent = {
        year,
        job: id && { id, name: jobs[id].en, name_fr: jobs[id].fr, name_ar: jobs[id].ar },
        hours: hours ?? null,
        ranks,
        averages_2025: categories.map((category) => ({ category, gross: averages[category] })),
        private: inPrivate,
        survey_2022: survey.map(([sector, level]) => {
          const [group, group_fr, group_ar] = [0, 1, 2].map((i) => `${surveyLevels[level]![i]} · ${surveySectors[sector][i]}`) as [string, string, string];
          const [average, median] = privatePay.survey_2022[sector][level]! as [number, number];
          return { group, group_fr, group_ar, average, median };
        }),
        market: examples,
        minimum_wage: smig,
        jobs: id
          ? []
          : jobIds
              .map((one) => {
                const all = isPaid(one) ? ranksOf(one) : [];
                const span = (what: 'gross' | 'net') => (all.length ? { start: all[0]![what].first_step, top: Math.max(...all.map((rank) => rank[what].last_step)) } : null);
                const levels = privateOf(one).flatMap((table) => table.levels);
                const whole = levels.map(({ base, allowances }) => ({ first_step: round(base.first_step + (allowances ?? 0)), last_step: round(base.last_step + (allowances ?? 0)) }));
                const ends = (rows: { first_step: number; last_step: number }[]) => ({ start: Math.min(...rows.map((row) => row.first_step)), top: Math.max(...rows.map((row) => row.last_step)) });
                return { id: one, name: jobs[one].en, name_ar: jobs[one].ar, sector: jobs[one].private?.only ? ('private' as const) : ('public' as const), market: ((found) => found && { lowest: found.lowest, experienced: found.experienced, median_asked: found.median_asked, highest: found.highest, pay: found.pay })(marketOf(one)), private_minimum: levels.length ? { gross: ends(whole), net: ends(levels.map((level) => level.net)) } : null, gross: span('gross'), net: span('net') };
              })
              .sort((a, b) => (b.gross?.start ?? 0) - (a.gross?.start ?? 0) || (b.private_minimum?.gross.start ?? 0) - (a.private_minimum?.gross.start ?? 0)),
        source: { name: only ? 'Collective agreements in the official gazette (JORT), decrees 67 and 68 of 30 April 2026, INS survey of firms 2022, and Tanitjobs.com for the market examples' : 'Decrees on public pay, collected by OpenFisca Tunisia; decree 63 of 30 April 2026; INS averages for 2025; for private firms, collective agreements in the official gazette (JORT) and market examples of Tanitjobs.com', url: only ? (inPrivate[0]?.url ?? (survey.length ? surveyUrl : (examples?.ranges[0]?.url ?? surveyUrl))) : 'https://github.com/openfisca/openfisca-tunisia', licence: 'Public legal texts, INS and Tanitjobs.com. Only the figures are reused' },
        freshness: 'calculated' as const,
        notes,
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
