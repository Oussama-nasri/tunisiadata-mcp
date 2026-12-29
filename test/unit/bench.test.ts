import Anthropic from '@anthropic-ai/sdk';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { forms, grade, loadCases, type Call, type Case } from '../../bench/grade.ts';
import { interval, report, type Row } from '../../bench/report.ts';
import { collect, requests, setup } from '../../bench/run.ts';
import { key } from '../../src/text.ts';
import { connect, fakeFetch, fixture } from '../helpers.ts';

const { cases } = loadCases();
/** The call a perfect model would make. */
function gold(want: Case['call']): Call[] {
  if (want === 'none') return [];
  const { tool, ...input } = want;
  if (tool !== 'tunisia_trains') return [{ name: tool, input }];
  const { after, after_optional: _, ...rest } = input as Extract<Case['call'], { tool: 'tunisia_trains' }>;
  return [{ name: tool, input: { ...rest, ...(after && { after: after[0] }) } }];
}
const byId = (id: string) => cases.find((item) => item.id === id)!.call;

describe('the questions', () => {
  test('ids and wordings are unique', () => {
    expect(new Set(cases.map(({ id }) => id)).size).toBe(cases.length);
    const all = cases.flatMap((item) => forms.map((form) => item[form]));
    expect(new Set(all).size).toBe(all.length);
  });
  test('none is an example the tool descriptions already give away', async () => {
    const { tools, system } = await setup();
    const shown = key(tools.map((tool) => tool.description).join(' ') + system);
    for (const item of cases) for (const form of forms) expect(shown).not.toContain(key(item[form]));
  });
  test.each(cases.map((item) => [item.id, item.call] as const))('%s: the right answer passes', async (_, want) => {
    expect(grade(want, gold(want))).toEqual({ tool: true, pass: true, why: '' });
    // The timetable is offline, so check that the real tool finds these trains.
    if (want !== 'none' && want.tool === 'tunisia_trains') {
      const { error, data } = await (await connect()).call(want.tool, gold(want)[0]!.input as Record<string, unknown>);
      expect(error).toBeUndefined();
      expect(data.trains.length).toBeGreaterThan(0);
    }
  });
  test('a model that never calls a tool scores under a third', () => {
    expect(cases.filter((item) => grade(item.call, []).pass).length / cases.length).toBeLessThan(1 / 3);
  });
});

describe('the grader', () => {
  const trains = (input: object) => [{ name: 'tunisia_trains', input }];
  test('accepts any spelling the server resolves', () => {
    expect(grade(byId('train-gabes'), trains({ from: 'تونس', to: '9abes', date: '2026-12-28', after: '09:00' })).pass).toBe(true);
  });
  test.each([
    ['swapped stations', 'train-gabes', trains({ from: 'Gabès', to: 'Tunis' }), 'from, to'],
    ['a filter that hides trains', 'train-gabes', trains({ from: 'Tunis', to: 'Gabès', after: '20:00' }), 'after'],
    ['a dropped hour', 'train-after-five', trains({ from: 'Tunis', to: 'Sfax' }), 'after'],
    ['a town the server cannot find', 'train-gabes', trains({ from: 'Tunis', to: 'Atlantis' }), 'to'],
    ['millimes read as dinars', 'rate-melyoun', [{ name: 'tunisia_exchange_rate', input: { currency: 'EUR', amount: 1e6, direction: 'from_tnd' } }], 'amount'],
    ['a louage the wrong way round', 'louage-kef', [{ name: 'tunisia_louage', input: { from: 'el kef', to: 'tounes' } }], 'from, to'],
    ['too few days', 'weather-friday', [{ name: 'tunisia_weather', input: { place: 'Mahdia' } }], 'days'],
    ['input the server would reject', 'weather-friday', [{ name: 'tunisia_weather', input: { place: 'Mahdia', days: 30 } }], 'invalid input'],
  ])('rejects %s', (_, id, calls, why) => {
    expect(grade(byId(id), calls)).toEqual({ tool: true, pass: false, why });
  });
  test('rejects a missing, wrong, extra or needless call', () => {
    const right = gold(byId('train-gabes'));
    expect(grade(byId('train-gabes'), []).tool).toBe(false);
    expect(grade(byId('rate-pound'), right).tool).toBe(false);
    expect(grade(byId('train-gabes'), [...right, ...gold(byId('rate-pound'))]).tool).toBe(false);
    expect(grade('none', right).tool).toBe(false);
    expect(grade(byId('train-gabes'), [...right, ...right]).pass).toBe(true); // the same call twice does no harm
  });
});

describe('a run', () => {
  test('requests are valid, and the tools match the server', async () => {
    const list = await requests(['claude-opus-5-6', 'claude-haiku-5-5'], 2);
    expect(list).toHaveLength(cases.length * forms.length * 4);
    expect(new Set(list.map((request) => request.custom_id)).size).toBe(list.length);
    for (const { custom_id } of list) expect(custom_id).toMatch(/^[\w-]{1,64}$/);
    expect(list[0]!.params.system).toContain('Monday 28 December 2026');
    expect(list[0]!.params.tools).toHaveLength(24);
  });

  test('collects batch answers in order and keeps failures out of the score', async () => {
    const list = (await requests(['claude-opus-5-6'], 1)).slice(0, 4);
    const folder = mkdtempSync(join(tmpdir(), 'bench-'));
    writeFileSync(join(folder, 'run.json'), JSON.stringify({ batch: 'msgbatch_1', requests: list }));
    const message = (stop_reason: string, content: unknown[]) => ({ type: 'succeeded', message: { stop_reason, content, usage: { input_tokens: 10, output_tokens: 5 } } });
    const results = [
      { custom_id: list[2]!.custom_id, result: message('max_tokens', []) },
      { custom_id: list[1]!.custom_id, result: { type: 'errored', error: { type: 'error', error: { type: 'api_error', message: 'x' } } } },
      { custom_id: list[0]!.custom_id, result: message('tool_use', [{ type: 'tool_use', id: 'a', name: 'tunisia_exchange_rate', input: { currency: 'GBP' } }]) },
      { custom_id: list[3]!.custom_id, result: message('refusal', []) },
    ];
    const client = new Anthropic({
      apiKey: 'test',
      fetch: async (url) =>
        String(url).endsWith('/results')
          ? new Response(results.map((line) => JSON.stringify(line)).join('\n'), { headers: { 'content-type': 'application/x-jsonl' } })
          : Response.json({ id: 'msgbatch_1', processing_status: 'ended', results_url: 'https://api.anthropic.com/v1/messages/batches/msgbatch_1/results', request_counts: {} }),
    });
    const { rows, missing } = await collect(client, folder);
    expect(rows.map((row) => [row.form, row.status])).toEqual([['arabizi', 'ok'], ['msa', 'truncated'], ['fr', 'refusal']]);
    expect(missing).toBe(1);
    expect(report(cases, rows, false, missing)).toContain('1 requests failed');
  });
});

describe('the report', () => {
  const row = (item: Case, form: Row['form'], calls: Call[]): Row => ({
    model: 'm', case: item.id, form, rep: 0, question: item[form], status: 'ok', calls, text: '', input_tokens: 0, output_tokens: 0,
  });
  test('measures the gap on the same questions', () => {
    const rows = cases.flatMap((item) => forms.map((form) => row(item, form, form === 'arabizi' ? [] : gold(item.call))));
    const text = report(cases, rows, false);
    expect(text).toContain('Draft.');
    expect(text).toMatch(/\| m \| 22% \| 100% \| 100% \| 100% \| 100% \|/);
    expect(text).toMatch(/\| m \| -78 \(-\d+ to -\d+\) \| 0 \(0 to 0\) \|/);
  });
  test('refuses answers to a question that was reworded since', () => {
    expect(() => report(cases, [{ ...row(cases[0]!, 'en', []), question: 'old' }], true)).toThrow('changed since');
  });
  test('the interval is repeatable and holds the mean', () => {
    const [low, high] = interval([0, 0, 1, 1, 1]);
    expect(interval([0, 0, 1, 1, 1])).toEqual([low, high]);
    expect(low).toBeLessThan(0.6);
    expect(high).toBeGreaterThan(0.6);
  });
});

test('the rate and weather answers run on the real tools', async () => {
  const { fetch } = fakeFetch({ frankfurter: { ...fixture('eur'), base: 'EUR' }, forecast: fixture('forecast') });
  const app = await connect({ fetch });
  for (const id of ['rate-500-dinars', 'weather-friday']) {
    const call = gold(byId(id))[0]!;
    expect((await app.call(call.name, call.input as Record<string, unknown>)).error).toBeUndefined();
  }
});
