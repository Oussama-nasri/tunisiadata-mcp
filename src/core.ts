import * as z from 'zod';

/** Everything a tool takes from outside. Tests replace both. */
export interface Deps {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  now: () => Date;
}

/** A message meant for the AI: what went wrong and what to do next. */
export class ToolError extends Error {}

/** Every result says where it comes from and how far to trust it. */
export const provenance = {
  source: z.object({
    name: z.string(),
    url: z.string(),
    licence: z.string().describe('Terms of the data, or what is known about them'),
  }),
  freshness: z
    .enum(['published', 'forecast', 'calculated'])
    .describe('published: a figure or timetable someone published, not live. forecast: computed by a model. calculated: worked out here from published rules.'),
  notes: z.array(z.string()).describe('Caveats. Tell the user the ones that affect the answer.'),
};

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((text) => {
    const date = new Date(`${text}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
  }, 'Not a real date');

/** Today's date and the minutes since midnight, in Tunisia. */
export function tunisNow(now: Date): { date: string; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Tunis',
      dateStyle: 'short',
      timeStyle: 'short',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

export function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** GET JSON with a time limit. Cloudflare keeps the answer for `cacheSeconds`; Node ignores that. */
export async function getJson(
  deps: Deps,
  provider: string,
  url: URL,
  cacheSeconds: number,
  headers: Record<string, string> = {},
): Promise<{ status: number; body: unknown }> {
  let response: Response;
  let body: unknown;
  try {
    response = await deps.fetch(url.href, {
      headers,
      signal: AbortSignal.timeout(8000),
      // Keep errors out of the cache: a short outage should not last an hour.
      cf: { cacheTtlByStatus: { '200-299': cacheSeconds, '300-599': 0 }, cacheEverything: true },
    } as RequestInit);
    body = await response.json();
  } catch (error) {
    console.error(`${provider}:`, error); // for the operator's log; the AI gets the plain message
    throw new ToolError(`${provider} did not answer properly. Say so; do not guess the figures. Try again later.`);
  }
  if (response.status === 429 || response.status >= 500)
    throw new ToolError(`${provider} is unavailable (HTTP ${response.status}). Say so; do not guess the figures.`);
  return { status: response.status, body };
}

/** GET a web page with a time limit. `instead` tells the AI what to do when it fails. */
export async function getText(deps: Deps, provider: string, url: URL, cacheSeconds: number, instead: string): Promise<string> {
  try {
    const response = await deps.fetch(url.href, {
      signal: AbortSignal.timeout(8000),
      cf: { cacheTtlByStatus: { '200-299': cacheSeconds, '300-599': 0 }, cacheEverything: true },
    } as RequestInit);
    if (response.ok) return await response.text();
    console.error(`${provider}: HTTP ${response.status}`);
  } catch (error) {
    console.error(`${provider}:`, error);
  }
  throw new ToolError(`${provider} did not answer properly. Say so. ${instead}`);
}

/** For an answer made of several lookups: each address is fetched once. Never keep the result between answers. */
export function fetchOnce(deps: Deps): Deps {
  const asked = new Map<string, Promise<{ status: number; body: string }>>();
  return {
    ...deps,
    async fetch(url, init) {
      const known = asked.get(url) ?? deps.fetch(url, init).then(async (response) => ({ status: response.status, body: await response.text() }));
      asked.set(url, known);
      const { status, body } = await known;
      return new Response(body, { status });
    },
  };
}

/** Check the shape of a provider's answer, so a silent format change becomes a clear error. */
export function expectShape<T>(provider: string, schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new ToolError(`${provider} changed its data format. Say so; do not guess the figures.`);
  return result.data;
}
