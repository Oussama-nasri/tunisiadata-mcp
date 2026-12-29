import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { daysBetween, addDays, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { upcoming, weekday } from './holidays.ts';
import { bacs, type Bac } from './university.ts';

// The year 2026-2027. To update: the ministries publish the next one in July (universities), at the end of August (schools) and in October (exams).
export const year = { from: '2026-09-01', to: '2027-08-31' };
const pages = {
  school: 'https://orientini.com/AR/Annonces_Orientation_Formation_Emploi/18010/',
  university: 'https://www.webdo.tn/fr/actualite/national/rentree-universitaire-2026-27-en-tunisie-le-calendrier-officiel-devoile/400656/',
};
type Kind = 'start' | 'holiday' | 'tests' | 'exam' | 'results' | 'end';
type Event = [kind: Kind, from: string, to: string, en: string, fr: string, ar: string, confirmed?: false];

// Schools: circular 32/01/2026 of 31 August 2026 and the exam poster of 1 October 2026, both read as the ministry's own images.
// The test periods come from one website that quotes circular 36/06/2026, which we have not seen.
const events: Record<'school' | 'university', Event[]> = {
  school: [
    ['start', '2026-09-15', '2026-09-15', 'First day of school', 'Rentrée scolaire', 'انطلاق الدروس'],
    ['holiday', '2026-10-26', '2026-11-01', 'First half-term holiday', 'Vacances de mi-trimestre (1er)', 'عطلة نصف الثلاثي الأول'],
    ['tests', '2026-11-23', '2026-12-12', 'First-term tests (by level)', 'Devoirs de synthèse du 1er trimestre (selon le niveau)', 'الفروض التأليفية للثلاثي الأول (حسب المستوى)', false],
    ['holiday', '2026-12-14', '2026-12-27', 'Winter holiday', 'Vacances d’hiver', 'عطلة الشتاء'],
    ['holiday', '2027-02-01', '2027-02-07', 'Second half-term holiday', 'Vacances de mi-trimestre (2e)', 'عطلة نصف الثلاثي الثاني'],
    ['tests', '2027-02-22', '2027-03-13', 'Second-term tests (by level)', 'Devoirs de synthèse du 2e trimestre (selon le niveau)', 'الفروض التأليفية للثلاثي الثاني (حسب المستوى)', false],
    ['holiday', '2027-03-15', '2027-03-28', 'Spring holiday', 'Vacances de printemps', 'عطلة الربيع'],
    ['exam', '2027-04-19', '2027-04-30', 'Bac: physical education test', 'Bac : épreuve d’éducation physique', 'الباكالوريا: اختبار التربية البدنية'],
    ['tests', '2027-05-05', '2027-05-12', 'Third-term tests, bac classes', 'Devoirs de synthèse du 3e trimestre, classes de bac', 'الفروض التأليفية للثلاثي الثالث، السنة الرابعة ثانوي', false],
    ['tests', '2027-05-10', '2027-05-22', 'Third-term tests, other classes', 'Devoirs de synthèse du 3e trimestre, autres classes', 'الفروض التأليفية للثلاثي الثالث، بقية الأقسام', false],
    ['exam', '2027-05-13', '2027-05-26', 'Bac: practical and oral tests', 'Bac : épreuves pratiques et orales', 'الباكالوريا: الاختبارات التطبيقية والشفاهية'],
    ['exam', '2027-06-02', '2027-06-09', 'Bac: written exams, main session (2, 3, 4, 7, 8 and 9 June)', 'Bac : écrits, session principale (2, 3, 4, 7, 8 et 9 juin)', 'الباكالوريا: الاختبارات الكتابية، الدورة الرئيسية (2 و3 و4 و7 و8 و9 جوان)'],
    ['exam', '2027-06-17', '2027-06-19', '9th-year exam (neuvième, general and technical)', 'Examen de la 9e année (« neuvième », général et technique)', 'مناظرة النوفيام: شهادة ختم التعليم الأساسي العام والتقني'],
    ['exam', '2027-06-21', '2027-06-23', '6th-year contest (sixième, pilot schools)', 'Concours de la 6e année (« sixième », collèges pilotes)', 'مناظرة السيزيام: الدخول إلى المدارس الإعدادية النموذجية'],
    ['results', '2027-06-22', '2027-06-22', 'Bac results, main session', 'Résultats du bac, session principale', 'نتائج الباكالوريا، الدورة الرئيسية'],
    ['exam', '2027-06-28', '2027-07-01', 'Bac: control session', 'Bac : session de contrôle', 'الباكالوريا: دورة المراقبة'],
    ['end', '2027-06-30', '2027-06-30', 'Last day of the school year', 'Fin de l’année scolaire', 'اختتام السنة الدراسية'],
    ['results', '2027-07-05', '2027-07-05', '9th-year exam results', 'Résultats de la 9e année', 'نتائج النوفيام'],
    ['results', '2027-07-09', '2027-07-09', '6th-year contest results', 'Résultats de la 6e année', 'نتائج السيزيام'],
    ['results', '2027-07-11', '2027-07-11', 'Bac results, control session', 'Résultats du bac, session de contrôle', 'نتائج الباكالوريا، دورة المراقبة'],
  ],
  // The circular starts both holidays "after classes" on 12 December and 19 March: the first day off is the next one.
  university: [
    ['start', '2026-09-01', '2026-09-01', 'Start for engineering, preparatory, medicine, pharmacy, dentistry, veterinary and architecture schools, and ISETs', 'Rentrée des écoles d’ingénieurs, prépas, médecine, pharmacie, médecine dentaire, vétérinaire, architecture et des ISET', 'العودة في الهندسة والمعاهد التحضيرية والطب والصيدلة وطب الأسنان والبيطرة والهندسة المعمارية ومعاهد الدراسات التكنولوجية'],
    ['start', '2026-09-12', '2026-09-12', 'Start for all other institutions', 'Rentrée de tous les autres établissements', 'العودة في بقية المؤسسات'],
    ['holiday', '2026-12-13', '2026-12-27', 'Winter holiday (after classes on 12 December)', 'Vacances d’hiver (après les cours du 12 décembre)', 'عطلة الشتاء (بعد دروس 12 ديسمبر)'],
    ['holiday', '2027-03-20', '2027-04-04', 'Spring holiday (after classes on 19 March)', 'Vacances de printemps (après les cours du 19 mars)', 'عطلة الربيع (بعد دروس 19 مارس)'],
  ],
};

const names = {
  philosophy: ['Philosophy', 'Philosophie', 'الفلسفة'], third: ['Third foreign language', 'Troisième langue étrangère', 'اللغة الأجنبية الثالثة'], maths: ['Maths', 'Mathématiques', 'الرياضيات'],
  biology: ['Life and earth sciences', 'Sciences de la vie et de la terre', 'علوم الحياة والأرض'], french: ['French', 'Français', 'الفرنسية'], physics: ['Physics and chemistry', 'Sciences physiques', 'العلوم الفيزيائية'],
  computing: ['Computing', 'Informatique', 'الإعلامية'], arabic: ['Arabic', 'Arabe', 'العربية'], english: ['English', 'Anglais', 'الإنقليزية'], art: ['Art subjects', 'Matières artistiques', 'المواد الفنية'],
  technology: ['Technology', 'Technologie', 'التكنولوجيا'], algorithms: ['Algorithms and programming', 'Algorithmique et programmation', 'الخوارزميات والبرمجة'], systems: ['Computer systems and technology (STI)', 'Systèmes et technologies de l’informatique (STI)', 'أنظمة وتكنولوجيات المعلوماتية'],
  economics: ['Economics', 'Économie', 'الاقتصاد'], management: ['Management', 'Gestion', 'التصرّف'], history: ['History and geography', 'Histoire et géographie', 'التاريخ والجغرافيا'],
  islamic: ['Islamic thought', 'Pensée islamique', 'التفكير الإسلامي'], artsOption: ['Third foreign language, maths, or life and earth sciences', 'Troisième langue, mathématiques ou SVT', 'اللغة الأجنبية الثالثة أو الرياضيات أو علوم الحياة والأرض'],
  sportOption: ['Computing, history or geography', 'Informatique, histoire ou géographie', 'الإعلامية أو التاريخ أو الجغرافيا'], sportBiology: ['Biological sciences', 'Sciences biologiques', 'العلوم البيولوجية'], sport: ['Sport speciality', 'Spécialité sportive', 'الاختصاص الرياضي'],
} as const;
type Paper = [day: number, start: string, end: string, subject: keyof typeof names];
const morning: Paper = [2, '08:00', '11:00', 'philosophy'];
const language: Paper = [2, '13:00', '14:30', 'third'];
const french: Paper = [4, '12:00', '14:00', 'french'];
const arabic: Paper = [8, '12:00', '14:00', 'arabic'];
const english: Paper = [9, '08:00', '10:00', 'english'];
const art: Paper = [9, '11:00', '12:30', 'art'];
const option: Paper = [8, '08:00', '09:30', 'computing'];
/** Written papers of June 2027, main session. The days are official; the subjects and hours are from tariqi.tn alone. */
export const papers: Record<Bac, Paper[]> = {
  mathematics: [morning, language, [3, '08:00', '12:00', 'maths'], [4, '08:00', '09:30', 'biology'], french, [7, '08:00', '11:00', 'physics'], option, arabic, english, art],
  sciences: [morning, language, [3, '08:00', '11:00', 'biology'], [4, '08:00', '11:00', 'maths'], french, [7, '08:00', '11:00', 'physics'], option, arabic, english, art],
  technical: [morning, language, [3, '08:00', '12:00', 'technology'], [4, '08:00', '11:00', 'maths'], french, [7, '08:00', '11:00', 'physics'], option, arabic, english, art],
  computing: [morning, language, [3, '08:00', '11:00', 'algorithms'], [4, '08:00', '11:00', 'physics'], french, [7, '08:00', '11:00', 'maths'], [8, '08:00', '11:00', 'systems'], arabic, english, art],
  economics: [morning, language, [3, '08:00', '11:00', 'economics'], [3, '13:00', '14:30', 'computing'], [4, '08:00', '10:00', 'maths'], french, [7, '08:00', '11:30', 'management'], [8, '08:00', '11:00', 'history'], arabic, english, art],
  arts: [[2, '08:00', '12:00', 'philosophy'], [2, '13:00', '14:30', 'artsOption'], [3, '08:00', '10:00', 'islamic'], [4, '08:00', '10:00', 'french'], [7, '08:00', '11:00', 'arabic'], [8, '08:00', '11:00', 'history'], [8, '12:00', '13:30', 'computing'], english, art],
  sport: [morning, [2, '13:00', '14:00', 'sportOption'], [3, '08:00', '11:00', 'sportBiology'], [4, '08:00', '10:00', 'maths'], french, [7, '08:00', '10:00', 'physics'], [8, '08:00', '10:00', 'sport'], arabic, english],
};

export const input = z.object({
  who: z.enum(['school', 'university']).default('school').describe('school: primary, collège and lycée, with the bac, 9th-year and 6th-year exams. university: students'),
  date: isoDate.optional().describe('The day to check, or to start from: YYYY-MM-DD. Leave out for today'),
  bac: z.enum(bacs).optional().describe('Section of the bac, for the timetable of its written papers in June 2027. arts: آداب, mathematics: رياضيات, sciences: علوم تجريبية, economics: اقتصاد وتصرف, technical: تقنية, computing: إعلامية, sport: رياضة. Ask, do not guess'),
});
const output = z.object({
  who: z.string(), date: z.string(), weekday: z.string(),
  that_day: z.enum(['holiday', 'public_holiday', 'sunday', 'term', 'summer', 'not_started', 'not_published']).describe('What `date` is. term: an ordinary day in term time; a class may still have no lessons that day. not_published: July and August for universities'),
  that_day_name: z.object({ en: z.string(), fr: z.string(), ar: z.string() }).nullable().describe('The holiday, if it is one'),
  back_on: z.string().nullable().describe('When `date` is in a school holiday: the first day after it'),
  coming: z.array(z.object({
    kind: z.enum(['start', 'holiday', 'public_holiday', 'tests', 'exam', 'results', 'end']),
    name: z.string(), name_fr: z.string(), name_ar: z.string(),
    from: z.string(), to: z.string().describe('Last day, included'), weekday: z.string().describe('Of the first day'),
    in_days: z.number().describe('Days from `date`. 0 or less: going on now'),
    confirmed: z.boolean().describe('false: not seen in an official document, or a religious date that can move by a day'),
  })).describe('What is going on that day or comes after it, until the end of the year'),
  bac_timetable: z.array(z.object({ date: z.string(), weekday: z.string(), starts: z.string(), ends: z.string(), subject: z.string(), subject_fr: z.string(), subject_ar: z.string() })).nullable().describe('Written papers, main session. Only when `bac` was given'),
  ...provenance,
});

export function registerSchool(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_school_calendar',
    {
      title: 'School and exam dates in Tunisia',
      description:
        'School and university calendar of Tunisia for 2026-2027: holidays, term tests, the national exams (bac, neuvième, sixième) and the days of their results, whether a day is a school day, and the bac timetable by section. ' +
        'For questions like "wa9tech el 3otla?", "غدوة فمة قراية؟", "c’est quand le bac 2027 ?" or "wa9tech tatla3 natijet el bac?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ who, date = tunisNow(deps.now()).date, bac }) => {
      if (date < year.from || date > year.to) throw new ToolError(`Only the year 2026-2027 is on record (${year.from} to ${year.to}). Say so; do not guess the dates of another year. The Education Ministry publishes them around the end of August, and the exam dates in October.`);
      const list = events[who];
      const off = list.find(([kind, from, to]) => kind === 'holiday' && from <= date && date <= to);
      const publicDays = upcoming(date, 30).filter(({ from }) => from <= year.to);
      const publicOff = publicDays.find(({ from }) => from <= date);
      const start = list.find(([kind]) => kind === 'start')![1];
      const end = list.find(([kind]) => kind === 'end')?.[1];
      const last = end ?? '2027-06-30';
      const that_day = date < start ? 'not_started' as const : !end && date > last ? 'not_published' as const : end && date > end ? 'summer' as const : off ? 'holiday' as const : publicOff ? 'public_holiday' as const : weekday(date) === 'Sunday' ? 'sunday' as const : 'term' as const;
      const coming = [
        ...list.filter(([, , to]) => to >= date).map(([kind, from, to, name, name_fr, name_ar, confirmed = true]) => ({ kind, name, name_fr, name_ar, from, to, confirmed })),
        ...publicDays.filter(({ from }) => from <= last).map(({ name, name_fr, name_ar, from, to, estimated }) => ({ kind: 'public_holiday' as const, name, name_fr, name_ar, from, to, confirmed: !estimated })),
      ].sort((a, b) => a.from.localeCompare(b.from)).map((item) => ({ ...item, weekday: weekday(item.from), in_days: daysBetween(date, item.from) }));

      const school = who === 'school';
      const structuredContent = {
        who, date, weekday: weekday(date), that_day,
        that_day_name: that_day === 'holiday' ? { en: off![3], fr: off![4], ar: off![5] } : that_day === 'public_holiday' ? { en: publicOff!.name, fr: publicOff!.name_fr, ar: publicOff!.name_ar } : null,
        back_on: that_day === 'holiday' ? addDays(off![2], 1) : null,
        coming,
        bac_timetable: bac ? papers[bac].map(([day, starts, ends, subject]) => { const at = `2027-06-0${day}`; const [en, fr, ar] = names[subject]; return { date: at, weekday: weekday(at), starts, ends, subject: en, subject_fr: fr, subject_ar: ar }; }) : null,
        source: school
          ? { name: 'Ministère de l’Éducation: circular of 31 August 2026 and exam calendar of 1 October 2026, read in the copies on orientini.com', url: pages.school, licence: 'No reuse terms found; official dates reused as facts with their source' }
          : { name: 'Ministère de l’Enseignement Supérieur: circular on the year 2026-2027, as reported by Webdo and Tuniscope', url: pages.university, licence: 'No reuse terms found; official dates reused as facts with their source' },
        freshness: 'published' as const,
        notes: [
          'Published in advance: the ministry can still change a date, for example after bad weather or a strike. This does not see such announcements.',
          ...(coming.some(({ kind, confirmed }) => kind === 'public_holiday' && !confirmed) ? ['Religious dates follow the moon and can move by a day. How many days schools and universities close for each Eid is announced only shortly before.'] : []),
          ...(coming.some(({ kind }) => kind === 'tests') ? ['The test periods come from one website that quotes the ministry’s circular (examens.tn). Each level has its own days inside them: the school gives the exact ones.'] : []),
          ...(bac ? ['Bac timetable: the days are official, but the subjects and hours come from one website (tariqi.tn), not from a ministry document we have seen. Always tell the student to check them on the convocation. Practical tests and the control session are not in it.'] : []),
          ...(school ? [] : ['Exams and the end of the year are set by each university institution, so no date is given: the student has to ask there. The year has at least 28 weeks of teaching.']),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
