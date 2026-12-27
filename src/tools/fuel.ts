import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance } from '../core.ts';

// Set by the government, the same at every station. To update: change the prices, the date and the bulletin.
const since = '2022-11-24';
const confirmed = '2026-07-31';
const bulletin = 'https://www.energiemines.gov.tn/fileadmin/docs-u1/Conjoncture_%C3%A9nerg%C3%A9tique__fin_juillet_2026.pdf';
const litre = {
  unleaded: { name: 'Essence sans plomb', price: 2.525 },
  diesel_sans_soufre: { name: 'Gasoil sans soufre', price: 2.205 },
  diesel_ordinaire: { name: 'Gasoil ordinaire', price: 1.985 },
} as const;
const bottle = 8.8;
export const fuels = Object.keys(litre) as [keyof typeof litre, ...(keyof typeof litre)[]];

export const input = z.object({
  fuel: z.enum(fuels).optional().describe('unleaded is petrol (essence, "lessence"). diesel_sans_soufre is the usual car diesel ("mazout", gasoil 50). Leave out for all three.'),
  litres: z.number().positive().max(100_000).optional().describe('Gives the cost of this many litres'),
  dinars: z.number().positive().max(1_000_000).optional().describe('Gives how many litres this many dinars buy'),
});
const output = z.object({
  fuels: z.array(
    z.object({
      fuel: z.enum(fuels),
      name: z.string(),
      dinars_per_litre: z.number(),
      cost: z.number().optional().describe('Dinars, for `litres`'),
      litres: z.number().optional().describe('What `dinars` buys'),
    }),
  ),
  gas_bottle_13kg: z.number().describe('Household gas bottle, in dinars'),
  in_force_since: z.string(),
  confirmed_on: z.string().describe('Date of the latest official bulletin that shows these prices'),
  ...provenance,
});

export function registerFuel(server: McpServer) {
  server.registerTool(
    'tunisia_fuel_prices',
    {
      title: 'Fuel prices in Tunisia',
      description:
        'Pump prices of petrol and diesel in Tunisia, and of the household gas bottle. Can work out the cost of a number of litres, or the litres an amount buys. ' +
        'For questions like "b9addech litre lessence?", "بقداش دبوزة الغاز؟" or "combien coûte un plein de 45 litres de gasoil ?".',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ fuel, litres, dinars }) => {
      const structuredContent = {
        fuels: (fuel ? [fuel] : fuels).map((id) => ({
          fuel: id,
          name: litre[id].name,
          dinars_per_litre: litre[id].price,
          ...(litres !== undefined && { cost: Math.round(litre[id].price * litres * 1000) / 1000 }),
          ...(dinars !== undefined && { litres: Math.round((dinars / litre[id].price) * 100) / 100 }),
        })),
        gas_bottle_13kg: bottle,
        in_force_since: since,
        confirmed_on: confirmed,
        source: { name: 'Ministère de l’Industrie, des Mines et de l’Énergie', url: bulletin, licence: 'No reuse terms found; the ministry publishes the prices' },
        freshness: 'published' as const,
        notes: [
          `Not live. The latest official bulletin found shows these prices at ${confirmed}, in force since ${since}. The government can change them at any time, so mention that date.`,
          'Premium grades cost more and are not covered.',
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
