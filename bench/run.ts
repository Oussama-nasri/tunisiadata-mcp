// Three steps, so a long run survives a closed terminal:
//   npm run bench                        what a run would send and roughly cost; sends nothing
//   npm run bench -- send                submits a batch. This costs money.
//   npm run bench -- report <run folder> downloads the answers and scores them
import Anthropic from '@anthropic-ai/sdk';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { makeServer } from '../src/server.ts';
import { clock, forms, loadCases, type Form } from './grade.ts';
import { report, type Row } from './report.ts';

// Dollars per million tokens, before the 50% batch discount. Checked 2026-12-10.
const prices: Record<string, { input: number; output: number }> = {
  'claude-opus-5-6': { input: 4, output: 20 },
  'claude-sonnet-5-6': { input: 2, output: 10 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
};

/** Tools and instructions come from the real server, so the benchmark tests what users get. */
export async function setup() {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'bench', version: '1' });
  await Promise.all([makeServer().connect(b), client.connect(a)]);
  const { tools } = await client.listTools();
  return {
    system: `${client.getInstructions()}\n\nIn Tunisia it is now ${clock}.`,
    tools: tools.map((tool): Anthropic.Tool => ({ name: tool.name, description: tool.description ?? '', input_schema: tool.inputSchema as Anthropic.Tool.InputSchema })),
  };
}

export async function requests(models: string[], reps: number) {
  const { system, tools } = await setup();
  return models.flatMap((model, m) =>
    loadCases().cases.flatMap((item) =>
      forms.flatMap((form) =>
        Array.from({ length: reps }, (_, rep) => ({
          // The API allows 64 letters, digits, - and _.
          custom_id: `${m}_${item.id}_${form}_${rep}`,
          params: {
            model,
            max_tokens: 8000,
            output_config: { effort: 'medium' as const },
            system,
            tools,
            messages: [{ role: 'user' as const, content: item[form] }],
          },
        })),
      ),
    ),
  );
}
type Request = Awaited<ReturnType<typeof requests>>[number];

/** A rough figure: about 3 characters a token, and 600 tokens of thinking and answer. */
export function estimate(list: Request[]) {
  return list.reduce((sum, { params }) => {
    const price = prices[params.model];
    if (!price) return NaN;
    const input = JSON.stringify([params.system, params.tools, params.messages]).length / 3;
    return sum + ((input * price.input + 600 * price.output) / 1e6) * 0.5;
  }, 0);
}

export function toRow(request: Request, message: Anthropic.Message): Row {
  const [, id, form, rep] = request.custom_id.split('_') as [string, string, Form, string];
  const refused = message.stop_reason === 'refusal';
  const whole = message.stop_reason === 'tool_use' || message.stop_reason === 'end_turn';
  return {
    model: request.params.model,
    case: id,
    form,
    rep: Number(rep),
    question: request.params.messages[0]!.content,
    status: refused ? 'refusal' : whole ? 'ok' : 'truncated',
    calls: whole ? message.content.flatMap((block) => (block.type === 'tool_use' ? [{ name: block.name, input: block.input }] : [])) : [],
    text: message.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('\n'),
    input_tokens: message.usage.input_tokens,
    output_tokens: message.usage.output_tokens,
  };
}

/** Writes results.jsonl and errors.jsonl. A failed request is never scored as a wrong answer. */
export async function collect(client: Anthropic, folder: string, wait = 30_000) {
  const { batch, requests: list } = JSON.parse(readFileSync(join(folder, 'run.json'), 'utf8')) as { batch: string; requests: Request[] };
  for (;;) {
    const { processing_status, request_counts } = await client.messages.batches.retrieve(batch);
    if (processing_status === 'ended') break;
    console.log(`Waiting: ${request_counts.processing} of ${list.length} left. You can stop and run this again later.`);
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  const byId = new Map(list.map((request) => [request.custom_id, request]));
  const [rows, errors]: [Row[], unknown[]] = [[], []];
  for await (const { custom_id, result } of await client.messages.batches.results(batch)) {
    if (result.type === 'succeeded') rows.push(toRow(byId.get(custom_id)!, result.message));
    else errors.push({ custom_id, result });
  }
  // Batch answers arrive in any order.
  const order = new Map(list.map((request, i) => [`${request.params.model}_${request.custom_id.split('_').slice(1).join('_')}`, i]));
  const place = (row: Row) => order.get(`${row.model}_${row.case}_${row.form}_${row.rep}`)!;
  rows.sort((a, b) => place(a) - place(b));
  const lines = (items: unknown[]) => items.map((item) => `${JSON.stringify(item)}\n`).join('');
  writeFileSync(join(folder, 'results.jsonl'), lines(rows));
  writeFileSync(join(folder, 'errors.jsonl'), lines(errors));
  return { rows, missing: list.length - rows.length };
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { models: { type: 'string', default: Object.keys(prices).join(',') }, reps: { type: 'string', default: '1' } },
  });
  const [command = 'plan', folder] = positionals;
  const { cases, reviewed } = loadCases();

  if (command === 'report') {
    if (!folder || !existsSync(join(folder, 'run.json'))) throw new Error('Give the run folder that `send` printed.');
    const { rows, missing } = await collect(new Anthropic(), folder);
    writeFileSync(join(folder, 'REPORT.md'), report(cases, rows, reviewed, missing));
    console.log(`Wrote ${join(folder, 'REPORT.md')}`);
    return;
  }

  const reps = Number(values.reps);
  if (!Number.isInteger(reps) || reps < 1) throw new Error('--reps must be 1 or more.');
  const list = await requests(values.models.split(','), reps);
  const cost = estimate(list);
  console.log(`${cases.length} questions x ${forms.length} forms x ${reps} = ${list.length} requests to ${values.models}`);
  console.log(`Rough cost: ${Number.isNaN(cost) ? 'unknown, no price listed for one of these models' : `$${cost.toFixed(2)}`}`);
  if (!reviewed) console.log('The Derja is still a draft (reviewed: false in cases.yaml).');
  if (command === 'plan') return console.log('Nothing was sent. To send it: npm run bench -- send');
  if (command !== 'send') throw new Error(`Unknown command "${command}". Use plan, send or report.`);

  const { id } = await new Anthropic().messages.batches.create({ requests: list });
  const run = join(fileURLToPath(new URL('runs/', import.meta.url)), id);
  mkdirSync(run, { recursive: true });
  writeFileSync(join(run, 'run.json'), JSON.stringify({ batch: id, requests: list }));
  console.log(`Sent. Next: npm run bench -- report ${relative(process.cwd(), run)}`);
}

if (import.meta.main) await main();
