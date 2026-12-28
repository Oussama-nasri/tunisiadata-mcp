import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import * as z from 'zod';
import { findPlace } from '../src/places.ts';
import { findStations } from '../src/timetable.ts';
import { input as rateInput } from '../src/tools/exchange-rate.ts';
import { input as louageInput, stops } from '../src/tools/louage.ts';
import { find, findLine, input as metroInput } from '../src/tools/metro.ts';
import { input as trainInput } from '../src/tools/trains.ts';
import { input as weatherInput } from '../src/tools/weather.ts';

/** The frozen moment every question is asked at. */
export const clock = 'Monday 28 December 2026, 09:00';
const today = '2026-12-28';
const nowClock = '09:00';

export const forms = ['arabizi', 'derja', 'msa', 'fr', 'en'] as const;
export type Form = (typeof forms)[number];

const day = z.string().regex(/^\d{4}-\d\d-\d\d$/);
const time = z.string().regex(/^\d\d:\d\d$/);
const expected = z.discriminatedUnion('tool', [
  z.strictObject({
    tool: z.literal('tunisia_exchange_rate'),
    currency: z.string(),
    amount: z.number().default(1),
    direction: z.enum(['to_tnd', 'from_tnd']).default('to_tnd'),
    date: day.optional(),
  }),
  z.strictObject({ tool: z.literal('tunisia_weather'), place: z.string(), days: z.number() }),
  z.strictObject({
    tool: z.literal('tunisia_trains'),
    from: z.string(),
    to: z.string(),
    date: day.optional(),
    after: z.tuple([time, time]).optional(),
    after_optional: z.boolean().default(false),
  }),
  z.strictObject({ tool: z.literal('tunisia_louage'), from: z.string(), to: z.string() }),
  /** Naming the line, or where one wants to go, both answer the question. */
  z.strictObject({ tool: z.literal('tunisia_metro_bus'), line: z.string(), to: z.string() }),
]);
const question = z.string().min(1);
const caseShape = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]{1,24}$/),
  tags: z.array(z.string()).default([]),
  call: z.union([z.literal('none'), expected]),
  arabizi: question, derja: question, msa: question, fr: question, en: question,
});
export type Case = z.infer<typeof caseShape>;
export type Expected = z.infer<typeof expected>;
export interface Call { name: string; input: unknown }

export function loadCases() {
  const text = readFileSync(new URL('cases.yaml', import.meta.url), 'utf8');
  return z.strictObject({ reviewed: z.boolean(), cases: z.array(caseShape).min(1) }).parse(parse(text));
}

export interface Grade {
  /** It called the right tool, or rightly called none. */
  tool: boolean;
  /** The arguments are right too. This is the headline score. */
  pass: boolean;
  why: string;
}

const inputs = { tunisia_exchange_rate: rateInput, tunisia_weather: weatherInput, tunisia_trains: trainInput, tunisia_louage: louageInput, tunisia_metro_bus: metroInput };
/** True when a name the model gave leads to the same thing as the right one. */
const sameThing = <T,>(look: (name: string) => T[], a: string, b: string | undefined) => {
  try {
    return b !== undefined && look(a)[0] === look(b)[0];
  } catch {
    return false;
  }
};
/** A fare is the same both ways, but the model should still keep the direction. */
const sameStop = (a: string, b: string | undefined) => {
  try {
    return b !== undefined && stops(a).join() === stops(b).join();
  } catch {
    return false;
  }
};
const sameStations = (a: string, b: string) => {
  try {
    return findStations(a).join() === findStations(b).join();
  } catch {
    return false; // The server would not find this station either.
  }
};

/** Names count as right when the server resolves them to the right town, whatever the spelling. */
function wrongFields(want: Expected, raw: unknown): string[] {
  const parsed = inputs[want.tool].safeParse(raw);
  if (!parsed.success) return ['invalid input'];
  const wrong: string[] = [];
  const check = (field: string, ok: boolean) => { if (!ok) wrong.push(field); };

  if (want.tool === 'tunisia_exchange_rate') {
    const got = parsed.data as z.infer<typeof rateInput>;
    check('currency', got.currency === want.currency);
    check('amount', got.amount === want.amount);
    check('direction', got.direction === want.direction);
    check('date', (got.date ?? today) === (want.date ?? today));
  } else if (want.tool === 'tunisia_weather') {
    const got = parsed.data as z.infer<typeof weatherInput>;
    check('place', findPlace(got.place) === findPlace(want.place));
    check('days', got.days >= want.days);
  } else if (want.tool === 'tunisia_louage') {
    const got = parsed.data as z.infer<typeof louageInput>;
    check('from', sameStop(got.from, want.from));
    check('to', sameStop(want.to, got.to));
  } else if (want.tool === 'tunisia_metro_bus') {
    const got = parsed.data as z.infer<typeof metroInput>;
    check('line', sameThing(findLine, want.line, got.line) || (got.line === undefined && sameThing((name) => find(name).exact, want.to, got.to)));
  } else {
    const got = parsed.data as z.infer<typeof trainInput>;
    check('from', sameStations(got.from, want.from));
    check('to', sameStations(got.to, want.to));
    check('date', (got.date ?? today) === (want.date ?? today));
    // When the question gives no hour, a filter must not hide trains the user could still take.
    const [min, max] = want.after ?? ['00:00', want.date ? '00:00' : nowClock];
    check('after', got.after ? min <= got.after && got.after <= max : !want.after || want.after_optional);
  }
  return wrong;
}

export function grade(want: Case['call'], all: Call[]): Grade {
  const calls = [...new Map(all.map((call) => [JSON.stringify([call.name, call.input]), call])).values()];
  if (want === 'none')
    return calls.length ? { tool: false, pass: false, why: `called ${calls[0]!.name}` } : { tool: true, pass: true, why: '' };
  if (!calls.length) return { tool: false, pass: false, why: 'no call' };
  if (calls.length > 1) return { tool: false, pass: false, why: `${calls.length} different calls` };
  const call = calls[0]!;
  if (call.name !== want.tool) return { tool: false, pass: false, why: `called ${call.name}` };
  const wrong = wrongFields(want, call.input);
  return { tool: true, pass: !wrong.length, why: wrong.join(', ') };
}
