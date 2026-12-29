import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { type Deps, provenance, ToolError, tunisNow } from '../core.ts';
import data from '../data/university.json' with { type: 'json' };
import { programmes, type Bonus } from '../programmes.ts';
import { distance, loose } from '../text.ts';
import { regionOf } from './places.ts';

export const bacs = ['arts', 'mathematics', 'sciences', 'economics', 'technical', 'computing', 'sport'] as const;
export type Bac = (typeof bacs)[number];
const bacNames: Record<Bac, string> = { arts: 'Lettres', mathematics: 'Mathématiques', sciences: 'Sciences expérimentales', economics: 'Économie et gestion', technical: 'Sciences techniques', computing: 'Sciences de l’informatique', sport: 'Sport' };

/** The marks by the letters the guide uses in its formulas. */
const subjects = {
  M: 'maths', SP: 'physics', SVT: 'biology', F: 'french', ANG: 'english', AR: 'arabic', PH: 'philosophy', HG: 'history_geography', ECO: 'economics', GEST: 'management',
  TE: 'technology', ALGO: 'algorithms', STI: 'systems', INFO: 'computing', SB: 'sport_biology', IT: 'italian', ALL: 'german', ESP: 'spanish',
  SPS: 'sport_speciality', EP: 'physical_education', SPT: 'sport_mark', MG: 'average',
} as const;
type Subject = (typeof subjects)[keyof typeof subjects];
type Marks = Partial<Record<Subject, number>>;
/** The first part of every score, FG: the same marks for everybody with that bac. */
const general: Record<Bac, [weight: number, letters: keyof typeof subjects][]> = {
  arts: [[4, 'MG'], [1.5, 'AR'], [1.5, 'PH'], [1, 'HG'], [1, 'F'], [1, 'ANG']],
  mathematics: [[4, 'MG'], [2, 'M'], [1.5, 'SP'], [0.5, 'SVT'], [1, 'F'], [1, 'ANG']],
  sciences: [[4, 'MG'], [1, 'M'], [1.5, 'SP'], [1.5, 'SVT'], [1, 'F'], [1, 'ANG']],
  economics: [[4, 'MG'], [1.5, 'ECO'], [1.5, 'GEST'], [0.5, 'M'], [0.5, 'HG'], [1, 'F'], [1, 'ANG']],
  technical: [[4, 'MG'], [1.5, 'TE'], [1.5, 'M'], [1, 'SP'], [1, 'F'], [1, 'ANG']],
  computing: [[4, 'MG'], [1.5, 'M'], [1.5, 'ALGO'], [0.5, 'SP'], [0.5, 'STI'], [1, 'F'], [1, 'ANG']],
  sport: [[4, 'MG'], [1.5, 'SB'], [1, 'SPS'], [0.5, 'EP'], [0.5, 'SP'], [0.5, 'PH'], [1, 'F'], [1, 'ANG']],
};

interface Formula { parts: [weight: number, subject: Subject][]; divide: number; above?: number[] }
/** "FG+(M+2Ang)/3" → maths once and English twice, divided by 3. */
export function readFormula(text: string): Formula {
  if (text === 'FG') return { parts: [], divide: 1 };
  const spare = [...text.matchAll(/Max\((\w+)-(\d+),0\)/g)];
  if (spare.length) return { parts: spare.map(([, letters]) => [1, subjects[letters as keyof typeof subjects]]), divide: 1, above: spare.map((match) => Number(match[2])) };
  const [, inside, divide] = /^FG\+\(?([^()/]+)\)?(?:\/(\d))?$/.exec(text)!;
  const parts = inside!.split('+').map((part): [number, Subject] => {
    const [, weight, letters] = /^(\d?)(\D+)$/.exec(part)!;
    const upper = letters!.toUpperCase();
    return [Number(weight || 1), subjects[(upper === 'FR' ? 'F' : upper === 'INF' ? 'INFO' : upper) as keyof typeof subjects]];
  });
  return { parts, divide: Number(divide ?? 1) };
}
const formulas = data.formulas.map(readFormula);
const spoken = ({ parts, divide, above }: Formula) => {
  const sum = parts.map(([weight, subject], at) => (above ? `(${subject} - ${above[at]}, if positive)` : `${weight > 1 ? `${weight} × ` : ''}${subject}`)).join(' + ');
  return `FG${sum && ` + ${divide > 1 ? `(${sum}) / ${divide}` : sum}`}`;
};

const round = (value: number) => Math.round(value * 100 + 1e-7) / 100;
const missing = (wanted: Subject[], marks: Marks) => wanted.filter((subject) => marks[subject] === undefined);
export function generalScore(bac: Bac, marks: Marks): number | null {
  const parts = general[bac].map(([weight, letters]) => weight * (marks[subjects[letters]] ?? Number.NaN));
  const sum = parts.reduce((a, b) => a + b, 0);
  return Number.isNaN(sum) ? null : sum;
}
const extra = ({ parts, divide, above }: Formula, marks: Marks) =>
  parts.reduce((sum, [weight, subject], at) => sum + (above ? Math.max(marks[subject]! - above[at]!, 0) : weight * marks[subject]!), 0) / divide;

export const regions = data.regions as string[];
/** Road distance between two governorates, from the table of the university guide. */
export const kilometres = (a: number, b: number) => (a === b ? 0 : data.distances[Math.max(a, b)]![Math.min(a, b)]!);
type Row = [bac: number, formula: number, latest: number, before: number, biology?: number];
const all = (data.programmes as unknown as [code: string, institute: number, rows: Row[]][]).map(([code, institute, rows]) => ({ code, national: code.slice(2), institute, rows }));
const placeOf = (institute: number) => data.institutes[institute]![2] as number;

/** Where the bonus of 7% counts for this student: at home, or else in the nearest governorate with the same programme. */
export function bonusRegions(national: string, bac: number, home: number): Set<number> {
  const regions = [...new Set(all.filter((item) => item.national === national && item.rows.some((row) => row[0] === bac)).map((item) => placeOf(item.institute)))];
  const least = Math.min(...regions.map((region) => kilometres(home, region)));
  return new Set(regions.filter((region) => kilometres(home, region) === least));
}

const words = (text: string) => text.split(/[^\p{L}\p{N}]+/u).map(loose).filter((word) => word.length > 1 && !['de', 'des', 'du', 'et', 'la', 'les', 'l', 'en', 'of', 'and', 'the', 'في', 'و', 'اجازه', 'licence', 'universite', 'university', 'جامعه', 'faculty', 'institute', 'college', 'nstitute'].includes(word));
const spoke = Object.entries(programmes).map(([id, [fr, en, ar, also]]) => ({ id, names: [fr, en, ar.replace(/^الإ?ا?جازة في /, '')].map((name) => loose(name.replace(/ \(.*/, ''))), words: words(`${fr} ${en} ${ar} ${also}`) }));
/** Programmes by code, by whole name, then by words, then with one slip. */
function findProgrammes(text: string): Set<string> {
  const code = text.trim();
  if (/^\d{3}$/.test(code) && programmes[code]) return new Set([code]);
  const asked = words(text);
  const ids = (keep: (item: (typeof spoke)[number]) => boolean) => spoke.filter(keep).map((item) => item.id);
  const whole = ids(({ names }) => names.includes(loose(text)));
  if (whole.length) return new Set(whole);
  for (const fits of [
    (word: string, wanted: string) => word === wanted,
    (word: string, wanted: string) => wanted.length >= 4 && word.replace(/^(?:ال|لل?|و|ب)/, '').startsWith(wanted),
    (word: string, wanted: string) => wanted.length >= 6 && distance(word, wanted) === 1,
  ]) {
    const found = asked.length ? ids((item) => asked.every((wanted) => item.words.some((word) => fits(word, wanted)))) : [];
    if (found.length) return new Set(found);
  }
  throw new ToolError(`No programme named "${text}" in the 2026 guide. Say so, and do not guess a score. Try the French name or a more general word. Private universities are not covered. The programmes: ${Object.values(programmes).map(([fr]) => fr).join('; ')}.`);
}

const institutes = data.institutes.map(([ar, fr]) => new Set(words(`${fr} ${ar}`)));
function findWhere(text: string): (institute: number) => boolean {
  const region = regionOf(text, true);
  if (region) return (institute) => data.regions[placeOf(institute)] === region;
  const asked = words(text);
  const named = new Set(institutes.flatMap((own, at) => (asked.length && asked.every((word) => own.has(word)) ? [at] : [])));
  if (named.size) return (institute) => named.has(institute);
  const around = regionOf(text);
  if (around) return (institute) => data.regions[placeOf(institute)] === around;
  throw new ToolError(`"${text}" is not a place or a public institute in the 2026 guide. Give a governorate, a town, or a name such as INSAT, ISET Nabeul or Faculté de médecine de Sfax.`);
}

const mark = z.number().min(0).max(20).optional();
const marksShape = z.strictObject({
  average: mark.describe('Final average of the bac (moyenne générale)'),
  arabic: mark, french: mark, english: mark, philosophy: mark, history_geography: mark, maths: mark,
  physics: mark.describe('Physics and chemistry'), biology: mark.describe('SVT, sciences naturelles'), economics: mark, management: mark.describe('Gestion'),
  technology: mark.describe('Technical bac'), algorithms: mark.describe('Computing bac: algorithmique et programmation'), systems: mark.describe('Computing bac: STI'), computing: mark.describe('Informatique, for the other bacs'),
  sport_biology: mark.describe('Sport bac: sciences biologiques'), sport_speciality: mark.describe('Sport bac'), physical_education: mark.describe('Sport bac: éducation physique'),
  italian: mark, german: mark, spanish: mark,
}).refine((marks) => Object.keys(marks).length > 0, 'Give at least one mark');

export const input = z.object({
  bac: z.enum(bacs).describe('Section of the bac. arts: lettres, آداب. mathematics: رياضيات. sciences: sciences expérimentales, علوم تجريبية. economics: économie-gestion. technical: technique, تقنية. computing: informatique, إعلامية. sport: رياضة. Ask, do not guess: every section has its own scores'),
  programme: z.string().trim().min(2).max(80).optional().describe('What to study, in any language: médecine, droit, computer science, هندسة معمارية, tebb. Or a code of the guide: 700, 10700. Leave out to see what fits the marks'),
  where: z.string().trim().min(2).max(80).optional().describe('Only this governorate, town or institute: Sfax, INSAT, ISET Nabeul'),
  home: z.string().trim().min(2).max(80).optional().describe('Governorate of the school where the student took the bac. Needed for the regional bonus of 7%'),
  marks: marksShape.optional().describe('Marks of the bac out of 20, to work out the student’s own score. Ask for them all; never invent one'),
  fg: z.number().min(0).max(240).optional().describe('The general score (FG, الصيغة الإجمالية) if the student already knows it. Used instead of working it out'),
});
export const chances = ['well_above', 'above', 'below', 'well_below', 'not_filled'] as const;
const output = z.object({
  bac: z.string(), year: z.number(),
  general_score: z.number().nullable().describe('FG, the student’s general score. Null: marks are missing'),
  missing_marks: z.array(z.string()).describe('Marks still needed for the general score. Ask for them'),
  results: z.array(z.object({
    code: z.string().describe('The code to write on the list of choices'),
    programme: z.string(), programme_fr: z.string(), programme_ar: z.string(),
    institute: z.string(), institute_ar: z.string(), region: z.string().describe('Governorate. Tunis stands for Tunis, Ariana, Ben Arous and Manouba together'),
    for: z.enum(['women', 'men']).optional().describe('Places for one sex only'),
    last_score: z.number().nullable().describe('Score of the last student admitted in the main round of `year`. Null: places were left, so nobody was refused for their score'),
    last_score_before: z.number().nullable().describe('The same, a year earlier'),
    formula: z.string().describe('How the score is worked out for this programme'),
    your_score: z.number().nullable(), needs_marks: z.array(z.string()).optional().describe('Marks missing for this formula'),
    bonus: z.enum(['counted', 'no', 'unsure', 'home not given']).describe('The regional bonus of 7%. unsure: the guide does not settle it, so it is not counted'),
    difference: z.number().nullable().describe('your_score minus last_score'),
    chance: z.enum(chances).nullable().describe('well_above: 15 points or more over last year’s score. above, below: within 15 points. well_below: 15 points or more under. not_filled: places were left. Never a promise'),
    entrance_test: z.boolean().optional().describe('There is a test, an interview or a medical visit on top of the score'),
    biology_required: z.boolean().optional().describe('Biology (SVT) must be among the subjects of the bac'),
  })),
  more: z.number().describe('Results that are not listed. Narrow with `programme` or `where`'),
  ...provenance,
});

const limit = 15;
const women = ['10797', '30797', '40797', '50797', '82797'];
const men = ['11797', '31797', '41797', '51797', '83797'];

export function registerUniversity(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_university_scores',
    {
      title: 'University admission scores in Tunisia',
      description:
        'Public universities in Tunisia: the score of the last student admitted to every programme in 2026 and 2025, by section of the bac, and the student’s own score worked out from the marks with the official formula and the regional bonus. ' +
        'For questions like "9addech score médecine Sfax?", "شنوة نجم نقرا بمعدل 13 باك علوم؟" or "Mon score suffit-il pour l’INSAT ?". ' +
        'Never answer these from memory: the scores change every year.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ bac, programme, where, home, marks = {}, fg }) => {
      const at = bacs.indexOf(bac);
      const homeName = home === undefined ? undefined : regionOf(home);
      if (home !== undefined && !homeName) throw new ToolError(`"${home}" was not recognised. Ask for the governorate of the student’s school.`);
      const homeRegion = homeName ? data.regions.indexOf(homeName) : -1;
      const own = fg ?? generalScore(bac, marks);
      const asked = fg !== undefined || Object.keys(marks).length > 0;

      const code = programme && /^\d{5}$/.test(programme) ? programme : undefined;
      if (code && !all.some((item) => item.code === code)) throw new ToolError(`${code} is not a code in the 2026 guide.`);
      const ids = programme && !code ? findProgrammes(programme) : undefined;
      const inPlace = where ? findWhere(where) : () => true;
      const chosen = all.filter((item) => (code ? item.code === code : !ids || ids.has(item.national)) && inPlace(item.institute));
      const open = chosen.flatMap((item) => item.rows.filter((row) => row[0] === at).map((row) => ({ ...item, row })));
      if (!open.length) {
        const others = [...new Set(chosen.flatMap((item) => item.rows.map((row) => bacs[row[0]]!)))];
        const elsewhere = ids && where ? [...new Set(all.filter((item) => ids.has(item.national) && item.rows.some((row) => row[0] === at)).map((item) => data.regions[placeOf(item.institute)]!))] : [];
        throw new ToolError(
          chosen.length && others.length ? `This choice is not open to the ${bac} bac in the 2026 guide. It is open to: ${others.join(', ')}.${elsewhere.length ? ` For the ${bac} bac it exists in: ${elsewhere.join(', ')}.` : ''}`
          : `Nothing in the 2026 guide matches this programme in this place.${elsewhere.length ? ` It exists in: ${elsewhere.join(', ')}.` : ''}`,
        );
      }

      const near = new Map<string, Set<number>>();
      const results = open.map(({ code, national, institute, row: [, kind, latest, before, biology] }) => {
        const [fr, en, ar, , rule, test] = programmes[national]!;
        const [institute_ar, institute_fr] = data.institutes[institute] as [string, string, number];
        const formula = formulas[kind]!;
        const need = missing(formula.parts.map(([, subject]) => subject), marks);
        let bonus: 'counted' | 'no' | 'unsure' | 'home not given' = 'no';
        if (rule !== 'no') {
          if (homeRegion < 0) bonus = 'home not given';
          else {
            if (!near.has(national)) near.set(national, bonusRegions(national, at, homeRegion));
            if (near.get(national)!.has(placeOf(institute))) bonus = (rule satisfies Bonus) === 'yes' ? 'counted' : 'unsure';
          }
        }
        const your_score = own === null || need.length ? null : round((own + extra(formula, marks)) * (bonus === 'counted' ? 1.07 : 1));
        const difference = your_score === null || !latest ? null : round(your_score - latest);
        const chance = !latest ? ('not_filled' as const) : difference === null ? null : difference >= 15 ? ('well_above' as const) : difference >= 0 ? ('above' as const) : difference > -15 ? ('below' as const) : ('well_below' as const);
        return {
          code, programme: en, programme_fr: fr, programme_ar: ar, institute: institute_fr, institute_ar, region: data.regions[placeOf(institute)]!,
          ...(women.includes(code) ? { for: 'women' as const } : men.includes(code) ? { for: 'men' as const } : {}),
          last_score: latest || null, last_score_before: before || null, formula: spoken(formula),
          your_score, ...(asked && need.length && { needs_marks: need }), bonus, difference, chance,
          ...(test && { entrance_test: true }), ...(biology && { biology_required: true }),
        };
      });
      const byScore = (a: (typeof results)[number], b: (typeof results)[number]) => (b.last_score ?? 0) - (a.last_score ?? 0) || a.code.localeCompare(b.code);
      results.sort(byScore);
      let shown = results.slice(0, limit);
      // With a score and a long list: the best choices within reach, and a few just out of it.
      if (results.length > limit && results.some((item) => item.difference !== null)) {
        const reach = results.filter((item) => item.difference !== null && item.difference >= 0);
        const nearly = results.filter((item) => item.difference !== null && item.difference < 0 && item.difference > -15).sort((a, b) => b.difference! - a.difference!).slice(0, reach.length ? 5 : limit);
        const rest = results.filter((item) => item.chance === 'not_filled');
        shown = [...reach.slice(0, limit - nearly.length), ...nearly, ...rest].slice(0, limit).sort(byScore);
        if (!shown.length) shown = [...results].reverse().slice(0, limit).sort(byScore);
      }

      const { date } = tunisNow(deps.now());
      const structuredContent = {
        bac: bacNames[bac], year: data.year, general_score: own === null ? null : round(own),
        missing_marks: own === null && asked ? missing(general[bac].map(([, letters]) => subjects[letters]), marks) : [],
        results: shown, more: results.length - shown.length,
        source: { name: 'Ministère de l’Enseignement Supérieur: scores of the last admitted students, capacity guide and orientation guide 2026 (read in the copies on tawjih.tn)', url: 'https://www.orientation.tn/', licence: 'No reuse terms found; official figures reused as facts with their source and year' },
        freshness: 'published' as const,
        notes: [
          `These are the scores of ${data.year}. The guide itself calls them only an approximate indicator: they are known after the choices, and between 2025 and 2026 half of them moved by about 7 points or more. Never say that a student will be admitted or refused.`,
          ...(date >= `${data.year + 1}-08-01` ? [`Out of date: the scores of ${data.year + 1} should be out. Say so, and send the student to orientation.tn.`] : []),
          ...(shown.some((item) => item.last_score === null) ? ['No last score means that places were left after the main round. It can fill up this year.'] : []),
          ...(asked ? ['Marks: a student who passed in the control session counts every mark, and the average, as (2 × main session + control session) / 3. Check the result against the score the ministry sends.'] : []),
          ...(shown.some((item) => item.bonus === 'counted' || item.bonus === 'unsure') ? ['The bonus of 7% is for a programme in the governorate of the student’s school or, if it does not exist there, in the nearest one. Worked out here from the guide’s rule and distance table: only the ministry decides.'] : []),
          ...(asked && home === undefined && shown.some((item) => item.bonus === 'home not given') ? ['Ask in which governorate the student took the bac: some of these scores may get a bonus of 7%.'] : []),
          ...(asked && shown.some((item) => item.needs_marks?.includes('sport_mark')) ? ['`sport_mark`: the guide does not define this mark, so this score is not worked out here. Do not ask for it; send the student to orientation.tn.'] : []),
          ...(shown.some((item) => item.entrance_test) ? ['`entrance_test`: the score is not enough. There is also a test, an interview or a medical visit, with its own dates.'] : []),
          'Public universities and the main round only. Programme names in French and English are our translations: the code and the Arabic name count. The guide advises at least 6 choices.',
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
