import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { daysBetween, expectShape, getJson, isoDate, provenance, ToolError, tunisNow, type Deps } from '../core.ts';

const provider = 'Frankfurter (central bank rates)';
export const currencies = [
  'AED', 'BHD', 'CAD', 'CHF', 'CNY', 'DKK', 'DZD', 'EUR', 'GBP', 'JPY', 'KWD',
  'LYD', 'MAD', 'MRU', 'NOK', 'OMR', 'QAR', 'SAR', 'SEK', 'USD',
] as const;

export const input = z.object({
  currency: z.enum(currencies).describe('The foreign currency'),
  amount: z.number().positive().max(1e12).default(1).describe('How much to convert'),
  direction: z
    .enum(['to_tnd', 'from_tnd'])
    .default('to_tnd')
    .describe('to_tnd: the amount is foreign money. from_tnd: the amount is in dinars.'),
  date: isoDate.optional().describe('A past day, from 2004-12-23. Leave out for the latest rate.'),
});

const output = z.object({
  rate: z.number().describe('Dinars for one unit of the foreign currency'),
  amount: z.number(),
  from: z.string(),
  to: z.string(),
  converted: z.number(),
  rate_date: z.string().describe('The day the rate is for'),
  ...provenance,
});

const rateShape = z.object({ date: isoDate, base: z.string(), quote: z.literal('TND'), rate: z.number().positive() });
const round = (value: number, digits: number) => Number(value.toFixed(digits));

/** Dinars for one unit of a currency, at the central bank's reference rate. */
export async function rateOf(deps: Deps, currency: (typeof currencies)[number], date?: string): Promise<{ rate: number; date: string }> {
  const url = new URL(`https://api.frankfurter.dev/v2/rate/${currency}/TND`);
  url.searchParams.set('providers', 'BCT');
  if (date) url.searchParams.set('date', date);
  const { status, body } = await getJson(deps, provider, url, 1800);
  if (status === 404) throw new ToolError(`No ${currency} rate for ${date ?? 'today'}. The series starts on 2004-12-23, later for some currencies.`);
  if (status !== 200) throw new ToolError(`${provider} refused the request (HTTP ${status}). Say so; do not guess the rate.`);
  const read = expectShape(provider, rateShape, body);
  if (read.base !== currency) throw new ToolError(`${provider} answered for another currency. Do not use the figure.`);
  return { rate: read.rate, date: read.date };
}

export function registerExchangeRate(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_exchange_rate',
    {
      title: 'Tunisian dinar exchange rate',
      description:
        'Convert between the Tunisian dinar (TND) and a foreign currency at the Central Bank of Tunisia reference rate, today or on a past day. ' +
        'For questions like "9addech el euro lyoum?", "قداش الدولار؟" or "100 euros en dinars". ' +
        'Tunisians often count in millimes: "alf" is 1 dinar, "mia alf" is 100 dinars and "melyoun" is 1000 dinars.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ currency, amount, direction, date }) => {
      const today = tunisNow(deps.now()).date;
      if (date && date > today) throw new ToolError(`${date} is in the future. There is no rate for it yet.`);

      const { rate, date: rateDate } = await rateOf(deps, currency, date);

      const notes = ['Reference rate between banks. Banks and exchange offices apply their own rate, and may charge fees.'];
      const age = daysBetween(rateDate, date ?? today);
      if (age > 0) notes.push(`The rate is from ${rateDate}: none was published for ${date ?? today}${age > 4 ? `, and it is ${age} days old` : ''}.`);

      const toTnd = direction === 'to_tnd';
      const structuredContent = {
        rate,
        amount,
        from: toTnd ? currency : 'TND',
        to: toTnd ? 'TND' : currency,
        converted: toTnd ? round(amount * rate, 3) : round(amount / rate, 2), // a dinar has 1000 millimes
        rate_date: rateDate,
        source: {
          name: 'Banque Centrale de Tunisie, through Frankfurter',
          url: 'https://frankfurter.dev/providers/bct/',
          licence: 'No reuse terms found; the central bank publishes the rates',
        },
        freshness: 'published' as const,
        notes,
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
