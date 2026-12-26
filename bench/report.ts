import { forms, grade, type Call, type Case, type Form } from './grade.ts';

/** One answer from one model. Any runner that writes this shape can be scored. */
export interface Row {
  model: string;
  case: string;
  form: Form;
  rep: number;
  question: string;
  status: 'ok' | 'refusal' | 'truncated';
  calls: Call[];
  text: string;
  input_tokens: number;
  output_tokens: number;
}

const labels: Record<Form, string> = { arabizi: 'Derja, Arabizi', derja: 'Derja, Arabic letters', msa: 'Standard Arabic', fr: 'French', en: 'English' };
const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;
const percent = (value: number) => (Number.isFinite(value) ? `${Math.round(value * 100)}%` : 'n/a');
const points = (value: number) => `${value > 0 ? '+' : ''}${Math.round(value * 100)}`;
const cell = (text: string) => text.replace(/\s+/g, ' ').replace(/\|/g, '\\|');

/** Small repeatable random generator, so a report never changes between two runs. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 95% interval of a mean, by drawing the questions again with replacement 5000 times. */
export function interval(values: number[]): [number, number] {
  const next = random(1);
  const means = Array.from({ length: 5000 }, () => mean(values.map(() => values[Math.floor(next() * values.length)]!))).sort((a, b) => a - b);
  return [means[124]!, means[4874]!];
}

export function report(cases: Case[], rows: Row[], reviewed: boolean, missing = 0): string {
  const byId = new Map(cases.map((item) => [item.id, item]));
  const scored = rows
    .filter((row) => row.status !== 'truncated')
    .map((row) => {
      const item = byId.get(row.case);
      if (!item) throw new Error(`Unknown case ${row.case}: cases.yaml changed since this run.`);
      if (item[row.form] !== row.question) throw new Error(`The wording of ${row.case} (${row.form}) changed since this run. Run it again.`);
      const result = row.status === 'refusal' ? { tool: false, pass: false, why: 'refused' } : grade(item.call, row.calls);
      return { ...row, ...result, none: item.call === 'none' };
    });
  const models = [...new Set(rows.map((row) => row.model))];
  const out = ['# Derja tool-calling benchmark', ''];
  if (!reviewed) out.push('> **Draft.** No Tunisian speaker has checked the Derja questions yet. Do not quote these numbers.', '');
  out.push(`${cases.length} questions, each in ${forms.length} forms. A pass needs the right tool with the right arguments, or no call when no tool fits.`, '');

  out.push('## Passes', '', `| Model | ${forms.map((form) => labels[form]).join(' | ')} |`, `|---|${forms.map(() => '---:|').join('')}`);
  for (const model of models)
    out.push(`| ${model} | ${forms.map((form) => percent(mean(scored.filter((row) => row.model === model && row.form === form).map((row) => Number(row.pass))))).join(' | ')} |`);

  out.push('', '## The Derja gap', '', 'Points lost or gained against English on the same questions, with a 95% interval. An interval that includes 0 shows no clear gap.', '', '| Model | Derja, Arabizi | Derja, Arabic letters |', '|---|---:|---:|');
  for (const model of models) {
    const gap = (form: Form) => {
      const score = (id: string, which: Form) => mean(scored.filter((row) => row.model === model && row.case === id && row.form === which).map((row) => Number(row.pass)));
      const diffs = cases.map(({ id }) => score(id, form) - score(id, 'en')).filter(Number.isFinite);
      if (!diffs.length) return 'n/a';
      const [low, high] = interval(diffs);
      return `${points(mean(diffs))} (${points(low)} to ${points(high)})`;
    };
    out.push(`| ${model} | ${gap('arabizi')} | ${gap('derja')} |`);
  }

  out.push('', '## Where it goes wrong', '', '| Model | Right tool | Right arguments, once the tool is right | Called a tool when none fits | Refused | Cut off, not scored |', '|---|---:|---:|---:|---:|---:|');
  for (const model of models) {
    const mine = scored.filter((row) => row.model === model);
    const need = mine.filter((row) => !row.none);
    const right = need.filter((row) => row.tool);
    const none = mine.filter((row) => row.none && row.status === 'ok');
    out.push(
      `| ${model} | ${percent(mean(need.map((row) => Number(row.tool))))} | ${percent(mean(right.map((row) => Number(row.pass))))} | ${percent(mean(none.map((row) => Number(!row.tool))))} | ` +
        `${mine.filter((row) => row.status === 'refusal').length} | ${rows.filter((row) => row.model === model && row.status === 'truncated').length} |`,
    );
  }
  if (missing) out.push('', `${missing} requests failed on the way and are not scored. See errors.jsonl.`);

  const misses = scored.filter((row) => !row.pass);
  out.push('', `## Every miss (${misses.length})`, '', '| Model | Question | Problem | Calls |', '|---|---|---|---|');
  for (const row of misses) out.push(`| ${row.model} | ${cell(row.question)} | ${row.why} | ${cell(row.calls.map((call) => `${call.name} ${JSON.stringify(call.input)}`).join('; ')) || 'none'} |`);
  return `${out.join('\n')}\n`;
}
