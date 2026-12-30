import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import data from '../data/jobs.json' with { type: 'json' };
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
type Category = 'A1' | 'A2' | 'A3' | 'B' | 'C' | 'D';
const raises: Record<Category, [number, number, number]> = { A1: [120, 120, 120], A2: [120, 120, 120], A3: [100, 105, 105], B: [100, 105, 105], C: [90, 90, 90], D: [90, 90, 90] };
const averages: Record<Category, number> = { A1: 3106.7, A2: 2387.5, A3: 2099.8, B: 2031.4, C: 1760.4, D: 1758.3 };
const publicRate = 0.092 + 0.0275 + 0.01;
const solidarity: Record<number, number> = { 2026: 0.005, 2027: 0.01, 2028: 0.01 };
export const jobYears = Object.keys(solidarity).map(Number);

type Hours = { weekly: number; kind: 'teaching' | 'work'; after_20_years?: number; after_25_years?: number };
const office: Hours = { weekly: 40, kind: 'work' };
type Job = { en: string; fr: string; ar: string; also: string[]; hours?: Hours; categories?: Category[] };
/** Jobs with `categories` have no pay on record that we trust: only the average of those categories is given. */
const list = {
  primary_teacher: { en: 'Primary school teacher', fr: 'Professeur des écoles primaires', ar: 'أستاذ مدارس ابتدائية', also: ['primary teacher', 'primary', 'professeur primaire', 'enseignant primaire', 'instituteur', 'institutrice', 'ibtidai', 'ابتدائي', 'أستاذ ابتدائي', 'معلم ابتدائي', 'معلمة', 'معلم', 'mo3allem', 'mou3allem'], hours: { weekly: 18, kind: 'teaching' } },
  instructor: { en: 'Primary school teacher, older ranks (maître)', fr: 'Maître d’application, maître principal', ar: 'معلم تطبيق، معلم أول', also: ['maitre d application', 'maitre principal', 'maitre', 'معلم تطبيق', 'معلم أول'] },
  secondary_teacher: { en: 'Secondary school teacher', fr: 'Professeur de collège et de lycée', ar: 'أستاذ تعليم ثانوي', also: ['secondary teacher', 'high school teacher', 'middle school teacher', 'secondary', 'lycee', 'college', 'professeur secondaire', 'prof lycee', 'prof college', 'enseignant secondaire', 'english teacher', 'computer teacher', 'أستاذ ثانوي', 'أستاذ إعدادي', 'ثانوي', 'إعدادي', 'thanawi', 'i3dedi'], hours: { weekly: 18, kind: 'teaching', after_20_years: 16, after_25_years: 15 } },
  agrege: { en: 'Agrégé teacher', fr: 'Professeur agrégé', ar: 'أستاذ مبرز', also: ['agrege', 'agregation', 'مبرز'], hours: { weekly: 15, kind: 'teaching' }, categories: ['A1'] },
  pe_teacher: { en: 'Physical education teacher', fr: 'Professeur d’éducation physique', ar: 'أستاذ تربية بدنية', also: ['pe teacher', 'sports teacher', 'gym teacher', 'prof de sport', 'prof sport', 'professeur sport', 'education physique', 'eps', 'تربية بدنية', 'أستاذ رياضة'], categories: ['A2', 'A1'] },
  university_teacher: { en: 'University teacher', fr: 'Enseignant universitaire', ar: 'أستاذ جامعي', also: ['university professor', 'university lecturer', 'university', 'professeur universitaire', 'universitaire', 'prof universite', 'prof fac', 'maitre assistant', 'maitre de conferences', 'enseignant chercheur', 'جامعي', 'أستاذ محاضر', 'أستاذ مساعد', 'jami3i'] },
  technologist: { en: 'ISET teacher (technologue)', fr: 'Enseignant technologue (ISET)', ar: 'مدرس تكنولوجي', also: ['technologue', 'technologist', 'iset', 'iset teacher', 'تكنولوجي'] },
  supervisor: { en: 'School supervisor', fr: 'Surveillant', ar: 'قيم', also: ['surveillant', 'surveillante', 'قيمة', '9ayem', 'kayem'], hours: { weekly: 40, kind: 'work' } },
  head_supervisor: { en: 'Head school supervisor', fr: 'Surveillant général', ar: 'قيم عام', also: ['surveillant general', 'surveillante generale', 'قيم عام'] },
  school_inspector: { en: 'School inspector', fr: 'Inspecteur de l’enseignement', ar: 'متفقد تعليم', also: ['inspecteur scolaire', 'inspecteur ecole', 'inspecteur pedagogique', 'inspecteur education', 'متفقد مدارس', 'متفقد'] },
  guidance_counsellor: { en: 'School guidance counsellor', fr: 'Conseiller d’orientation', ar: 'مستشار توجيه', also: ['guidance counselor', 'conseiller orientation', 'conseiller en orientation', 'مستشار في التوجيه', 'مستشار في الإعلام والتوجيه'] },
  doctor: { en: 'General doctor in public health', fr: 'Médecin généraliste de la santé publique', ar: 'طبيب عام للصحة العمومية', also: ['doctor', 'general practitioner', 'gp', 'medecin', 'medecin generaliste', 'generaliste', 'طبيب', 'طبيب عام', 'tbib', 'tabib', 'toubib'] },
  specialist_doctor: { en: 'Specialist doctor in public health', fr: 'Médecin spécialiste de la santé publique', ar: 'طبيب مختص للصحة العمومية', also: ['specialist', 'specialist doctor', 'surgeon', 'medecin specialiste', 'specialiste', 'chirurgien', 'طبيب مختص', 'طبيب اختصاص', 'جراح'] },
  university_doctor: { en: 'University hospital doctor', fr: 'Médecin hospitalo-universitaire', ar: 'طبيب استشفائي جامعي', also: ['professor of medicine', 'professeur en medecine', 'medecin universitaire', 'assistant hospitalo universitaire', 'medecin chu', 'chu', 'استشفائي جامعي'] },
  dentist: { en: 'Dentist in public health', fr: 'Dentiste de la santé publique', ar: 'طبيب أسنان للصحة العمومية', also: ['dentist', 'dentiste', 'medecin dentiste', 'طبيب أسنان'] },
  pharmacist: { en: 'Pharmacist in public health', fr: 'Pharmacien de la santé publique', ar: 'صيدلي للصحة العمومية', also: ['pharmacist', 'pharmacien', 'pharmacienne', 'biologiste', 'صيدلي', 'صيدلانية'] },
  nurse: { en: 'Nurse', fr: 'Infirmier', ar: 'ممرض', also: ['infirmiere', 'ممرضة', 'fermli', 'farmli'] },
  health_assistant: { en: 'Health assistant', fr: 'Auxiliaire de la santé publique', ar: 'مساعد صحة عمومية', also: ['nursing assistant', 'care assistant', 'aide soignant', 'aide soignante', 'auxiliaire de sante', 'مساعد صحي', 'مساعدة صحية'] },
  health_technician: { en: 'Health technician (lab, X-ray, midwife, physiotherapy…)', fr: 'Technicien supérieur de la santé (labo, radio, sage-femme, kiné…)', ar: 'تقني سام للصحة (مخبر، أشعة، قابلة، علاج طبيعي…)', also: ['health technician', 'midwife', 'sage femme', 'technicien superieur de la sante', 'technicien sante', 'technicien labo', 'technicien radio', 'kine', 'kinesitherapeute', 'physiotherapist', 'radiographer', 'anesthesiste technicien', 'قابلة', 'تقني سام', 'تقني سامي', '9abla'] },
  psychologist: { en: 'Psychologist', fr: 'Psychologue', ar: 'أخصائي نفساني', also: ['نفساني', 'أخصائية نفسانية'], hours: office },
  social_worker: { en: 'Social worker', fr: 'Travailleur social', ar: 'أخصائي اجتماعي', also: ['assistante sociale', 'assistant social', 'travailleuse sociale', 'أخصائية اجتماعية', 'مرشدة اجتماعية'], hours: office },
  child_protection: { en: 'Child protection delegate', fr: 'Délégué à la protection de l’enfance', ar: 'مندوب حماية الطفولة', also: ['protection de l enfance', 'delegue enfance', 'حماية الطفولة'], hours: office },
  engineer: { en: 'State engineer', fr: 'Ingénieur de l’administration', ar: 'مهندس بالإدارة', also: ['engineer', 'ingenieur', 'ingenieure', 'مهندس', 'مهندسة', 'mohandes', 'mouhandes'], hours: office },
  architect: { en: 'State architect', fr: 'Architecte de l’administration', ar: 'مهندس معماري بالإدارة', also: ['architect', 'architecte', 'مهندس معماري', 'معماري'], hours: office },
  technician: { en: 'State technician', fr: 'Technicien de l’administration', ar: 'تقني بالإدارة', also: ['technician', 'technicien', 'agent technique', 'adjoint technique', 'تقني'], hours: office },
  it: { en: 'IT analyst or programmer in the administration', fr: 'Analyste ou programmeur de l’administration', ar: 'محلل أو مبرمج بالإدارة', also: ['programmer', 'developer', 'analyst', 'it analyst', 'computer scientist', 'programmeur', 'developpeur', 'analyste', 'informaticien', 'محلل', 'مبرمج', 'إعلامية'], hours: office },
  court_clerk: { en: 'Court clerk', fr: 'Greffier', ar: 'كاتب محكمة', also: ['clerk of court', 'greffiere', 'greffe', 'huissier de tribunal', 'كاتبة محكمة'], hours: office },
  labour_inspector: { en: 'Labour inspector', fr: 'Inspecteur du travail', ar: 'متفقد شغل', also: ['labor inspector', 'inspecteur travail', 'inspection du travail', 'متفقد الشغل', 'تفقدية الشغل'], hours: office },
  treasury_bailiff: { en: 'Treasury bailiff', fr: 'Huissier du trésor', ar: 'عدل خزينة', also: ['huissier tresor', 'huissier du tresor', 'عدل الخزينة'], hours: office },
  librarian: { en: 'Librarian', fr: 'Bibliothécaire', ar: 'مكتبي', also: ['documentaliste', 'bibliotheque', 'conservateur bibliotheque', 'أمين مكتبة'], hours: office },
  preacher: { en: 'Preacher (Ministry of Religious Affairs)', fr: 'Prédicateur (ministère des Affaires religieuses)', ar: 'واعظ', also: ['preacher', 'predicateur', 'predicatrice', 'مرشد ديني', 'واعظة', 'wa3edh'] },
  admin_officer: { en: 'Administrative officer (ministry, town hall…)', fr: 'Agent administratif (ministère, municipalité…)', ar: 'موظف إداري (وزارة، بلدية…)', also: ['administrative officer', 'civil servant', 'office worker', 'town hall', 'administrateur', 'attache d administration', 'secretaire d administration', 'commis', 'fonctionnaire', 'municipalite', 'متصرف', 'ملحق إدارة', 'كاتب تصرف', 'موظف', 'إداري', 'موظف بلدية', 'mouwadhaf'], hours: office, categories: ['A1', 'A2', 'A3', 'B', 'C', 'D'] },
  tax_officer: { en: 'Tax or finance officer', fr: 'Agent du ministère des Finances', ar: 'عون بوزارة المالية', also: ['tax officer', 'tax inspector', 'inspecteur des impots', 'inspecteur des finances', 'agent des finances', 'controleur des impots', 'recette des finances', 'impots', 'قباضة', 'مالية', 'متفقد مالية'], hours: office, categories: ['A1', 'A2', 'A3', 'B', 'C', 'D'] },
  state_worker: { en: 'State or town hall worker', fr: 'Ouvrier de l’État ou d’une municipalité', ar: 'عامل دولة أو بلدية', also: ['state worker', 'cleaner', 'school guard', 'ouvrier', 'ouvriere', 'ouvrier municipal', 'femme de menage', 'gardien', 'عامل', 'عاملة', 'عامل بلدية', 'عملة الدولة', '3amel'], categories: [] },
  police: { en: 'Police officer or national guard', fr: 'Policier ou garde national', ar: 'عون أمن أو حرس وطني', also: ['police', 'policeman', 'policewoman', 'policier', 'policiere', 'garde nationale', 'gendarme', 'protection civile', 'firefighter', 'pompier', 'شرطي', 'شرطة', 'أمن', 'حرس وطني', 'حماية مدنية', 'hakem', '7akem'], categories: [] },
  soldier: { en: 'Soldier', fr: 'Militaire', ar: 'عسكري', also: ['army', 'army officer', 'armee', 'soldat', 'جيش', 'جندي', '3askri'], categories: [] },
  customs_officer: { en: 'Customs officer', fr: 'Douanier', ar: 'ديواني', also: ['customs', 'douane', 'agent des douanes', 'ديوانة', 'diwana', 'diweni'], categories: [] },
  judge: { en: 'Judge', fr: 'Magistrat', ar: 'قاض', also: ['magistrate', 'prosecutor', 'juge', 'procureur', 'قاضي', 'قضاة', '9adhi'], categories: [] },
  diplomat: { en: 'Diplomat', fr: 'Diplomate', ar: 'دبلوماسي', also: ['ambassador', 'consul', 'ambassadeur', 'سفير', 'قنصل'], categories: [] },
  resident: { en: 'Medical intern or resident', fr: 'Interne ou résident en médecine', ar: 'طبيب داخلي أو مقيم', also: ['medical resident', 'medical intern', 'interne', 'resident', 'jeune medecin', 'طبيب مقيم', 'طبيب داخلي'], categories: [] },
} satisfies Record<string, Job>;
export type JobId = keyof typeof list;
const jobs: Record<JobId, Job> = list;
export const jobIds = Object.keys(jobs) as JobId[];
type Paid = keyof typeof data.jobs;
const paid = data.jobs as Record<Paid, { extra: number; ranks: { fr: string; ar: string; category: string; base: number[]; allowance: number }[] }>;
const isPaid = (id: JobId): id is JobId & Paid => id in paid;
export const jobNames = (language: 'en' | 'fr' | 'ar') => jobIds.map((id) => ({ id, name: jobs[id][language], paid: isPaid(id) }));

export const input = z.object({
  job: z.string().trim().min(2).max(100).optional().describe('One public job, in any language: teacher in a lycée, infirmier, طبيب, mohandes. Say which school level for a teacher. Leave out to list them all.'),
  year: z.number().int().optional().describe('2026, 2027 or 2028: the raises of these three years are already fixed. Leave out for the current year.'),
  head_of_family: z.boolean().default(false).describe('For the net pay: whether this person is the head of the family for tax. Ask if unclear.'),
  children: z.number().int().min(0).max(20).default(0).describe('For the net pay of a head of the family: dependent children under 20'),
});
const money = z.number().describe('Dinars a month');
const range = z.object({ first_step: money, last_step: money }).describe('From the first to the last step of the rank. People climb with years of service');
const output = z.object({
  year: z.number().int(),
  job: z.object({ id: z.string(), name: z.string(), name_fr: z.string(), name_ar: z.string() }).nullable().describe('Null: every job is in `jobs`'),
  hours: z.object({ weekly: z.number(), kind: z.enum(['teaching', 'work']).describe('teaching: hours in class only, without preparing and marking'), after_20_years: z.number().optional(), after_25_years: z.number().optional() }).nullable().describe('Legal hours a week. Null: not on record, or one job was not asked for'),
  ranks: z.array(z.object({ rank: z.string(), rank_ar: z.string(), category: z.string(), gross: range, net: range, raise: z.number().describe('Dinars gross added on 1 January of this year. Already in the figures') })).describe('Lowest rank first. Empty: no pay on record that we trust'),
  averages_2025: z.array(z.object({ category: z.string(), gross: money })).describe('Official average gross of all civil servants of this category in 2025, every allowance included. Not the average of this job'),
  jobs: z.array(z.object({ id: z.string(), name: z.string(), name_ar: z.string(), gross: z.object({ start: money, top: money }).nullable(), net: z.object({ start: money, top: money }).nullable() })).describe('Every job, when none was asked for: first step of the lowest rank, last step of the highest one. Null: no pay on record that we trust'),
  ...provenance,
});

const words = (text: string) => key(text).split(' ').filter((word) => !['de', 'du', 'des', 'd', 'l', 'la', 'le', 'en', 'a', 'of', 'in', 'the', 'an'].includes(word)).map((word) => (/^[a-z]{4,}s$/.test(word) ? word.slice(0, -1) : word));
const known = jobIds.flatMap((id) => [id, jobs[id].en, jobs[id].fr, jobs[id].ar, ...jobs[id].also].map((name) => ({ id, words: words(name) })));
// "Teacher" alone can be three jobs, with 2,000 dinars between them.
const vague = ['teacher', 'prof', 'profeseur', 'professeur', 'profesor', 'professor', 'enseignant', 'enseignante', 'أستاذ', 'أستاذة', 'ostedh', 'inspecteur', 'inspector'].map((word) => words(word).join(' '));

export function findJob(asked: string): JobId {
  const wanted = words(asked);
  if (vague.includes(wanted.join(' '))) throw new ToolError(`"${asked}" can be several public jobs with very different pay. Ask which one: a primary school, secondary school or university teacher, or a school or labour inspector.`);
  // The longest name whose words are all in the question: "specialist doctor" wins over "doctor".
  const inside = known.filter((name) => name.words.length && name.words.every((word) => wanted.includes(word)));
  const longest = Math.max(0, ...inside.map((name) => name.words.length));
  const best = new Set(inside.filter((name) => name.words.length === longest).map((name) => name.id));
  if (best.size === 1) return [...best][0]!;
  if (best.size > 1) throw new ToolError(`"${asked}" can be ${[...best].map((id) => jobs[id].en).join(' or ')}. Ask which one.`);
  const whole = wanted.join(' ');
  const near = new Set(whole.length >= 6 ? known.filter((name) => distance(name.words.join(' '), whole) === 1).map((name) => name.id) : []);
  if (near.size === 1) return [...near][0]!;
  throw new ToolError(`No pay on record for "${asked}". This tool only has public jobs. Say so, and do not guess a salary. Private pay depends on the employer; tunisia_net_salary gives the legal minimum wage. Covered: ${jobIds.map((id) => jobs[id].en).join(', ')}.`);
}

export function registerJobs(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_job_salary',
    {
      title: 'Pay and hours of public jobs in Tunisia',
      description:
        'What a public job pays in Tunisia and its legal hours: teachers, university staff, doctors, nurses, pharmacists, engineers, technicians, court clerks and more. Gross and net, rank by rank, with the raises already fixed for 2026, 2027 and 2028. ' +
        'For questions like "9addech ychid ostedh thanawi?", "كم راتب ممرض في تونس؟" or "salaire d’un médecin de la santé publique ?". Public jobs only.',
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

      const id = job === undefined ? null : findJob(job);
      const ranks = id && isPaid(id) ? ranksOf(id) : [];
      const categories = id ? (jobs[id].categories ?? [...new Set(ranks.map((rank) => rank.category as Category))]) : [];

      const notes: string[] = [];
      if (!id || ranks.length) {
        notes.push('The gross is the base pay of the rank plus its main monthly allowance. Transport, bonuses, night and duty shifts, extra hours, a post as head and family benefits are left out, so a real payslip is often higher. Say "at least" or "about".');
        notes.push('Calculated from the decrees as collected by OpenFisca Tunisia. Its authors mark the way several raises add up as probable, not certain, and this project could not open the original gazettes.');
        notes.push(`The net is an estimate for ${head_of_family ? `a head of the family with ${children} children` : 'a single person'}, after 12.95 % of contributions (CNRPS), income tax and the solidarity contribution.`);
        if (year === 2028) notes.push('The raise of 2028 is in the decree. The taxes of 2028 are not voted yet: this uses those of 2027.');
      }
      if (id === 'secondary_teacher') notes.push('150 dinars of the monthly allowance (decree 2015-1162) were read in other decrees that quote it, not in its own text. Checked against the 1,724 net a month that the press gave for a secondary teacher in April 2026: it is inside this range for 2025.');
      if (id && !ranks.length) notes.push('There is no pay on record for this job that we trust: some allowances are missing or were never published. Say so, and do not guess. An average of a category is not the pay of this job.');
      if (id === 'agrege' || id === 'pe_teacher') notes.push('The figures we found are below those of an ordinary teacher, so a part must be missing. They are left out.');
      if (id === 'judge') notes.push('One thing is known: judges get 120 dinars gross more a month on 1 January of 2026, 2027 and 2028 (decree 65 of 2026).');
      if (id === 'state_worker') notes.push('INS average gross of state workers in 2025: 1,383.6 dinars for unit 1, 1,461.2 for unit 2 and 1,672.5 for unit 3.');
      if (id === 'nurse') notes.push('The rank between Infirmier and Infirmier major is left out: its figure counts about 300 dinars twice.');
      const hours = id ? jobs[id].hours : undefined;
      if (hours?.kind === 'teaching') notes.push('The hours are hours in class, from an unofficial copy of the decrees (73-126 and later ones).' + (id === 'primary_teacher' ? ' Primary teachers have the same hours as secondary ones since September 2015 (decree 2013-2225, article 45).' : ''));
      if (hours === office) notes.push('40 hours are the winter timetable. Offices work less in summer and in Ramadan.');
      if (id && !hours) notes.push('The legal hours of this job are not on record here. Say so, and do not guess them.');

      const structuredContent = {
        year,
        job: id && { id, name: jobs[id].en, name_fr: jobs[id].fr, name_ar: jobs[id].ar },
        hours: hours ?? null,
        ranks,
        averages_2025: categories.map((category) => ({ category, gross: averages[category] })),
        jobs: id
          ? []
          : jobIds
              .map((one) => {
                const all = isPaid(one) ? ranksOf(one) : [];
                const span = (what: 'gross' | 'net') => (all.length ? { start: all[0]![what].first_step, top: Math.max(...all.map((rank) => rank[what].last_step)) } : null);
                return { id: one, name: jobs[one].en, name_ar: jobs[one].ar, gross: span('gross'), net: span('net') };
              })
              .sort((a, b) => (b.gross?.start ?? 0) - (a.gross?.start ?? 0)),
        source: { name: 'Decrees on public pay, collected by OpenFisca Tunisia; decree 63 of 30 April 2026; INS averages for 2025', url: 'https://github.com/openfisca/openfisca-tunisia', licence: 'Public legal texts. Only the figures are reused' },
        freshness: 'calculated' as const,
        notes,
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
