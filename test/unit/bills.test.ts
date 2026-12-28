import { expect, test } from 'vitest';
import { bill, input } from '../../src/tools/bills.ts';
import { connect } from '../helpers.ts';

const of = (asked: Parameters<typeof input.parse>[0]) => bill(input.parse(asked));
const line = (asked: Parameters<typeof input.parse>[0], item: string) => of(asked).lines.find((one) => one.item === item)?.dinars;

test('water: SONEDE’s own example, 40 m³ for "less than 55.6 dinars" at 2023 prices', () => {
  const now = { kind: 'water', used: 40, months: 3 };
  // The report used 0.665 a m³; the price has been 0.740 since March 2024.
  expect(of(now).total - 40 * (0.74 - 0.665) * 1.19).toBeCloseTo(55.551, 3);
  expect(line(now, 'sanitation')).toBe(9.855);
  expect(line({ ...now, sewers: false }, 'sanitation')).toBeUndefined();
});

test('electricity: within 0.2 dinar of a published example, 250 kWh in a month with 3 kVA', () => {
  expect(Math.abs(of({ kind: 'electricity', used: 250, months: 1 }).total - 65.114)).toBeLessThan(0.2);
});

test('the price of the level reached applies to everything, by the month or the quarter', () => {
  const price = (kind: string, used: number, months: number, kva = 3) => of({ kind, used, months, kva }).price;
  expect([200, 201, 300, 301, 500, 501].map((used) => price('electricity', used, 1))).toEqual([0.176, 0.218, 0.218, 0.341, 0.341, 0.414]);
  expect([50, 51, 100, 101].map((used) => price('electricity', used, 1, 2))).toEqual([0.062, 0.096, 0.096, 0.176]);
  expect(price('electricity', 400, 2)).toBe(0.176);
  expect([30, 31, 60, 150, 151].map((used) => price('gas', used, 1))).toEqual([0.231, 0.368, 0.368, 0.556, 0.824]);
  expect([20, 21, 41, 71, 101, 151].map((used) => price('water', used, 3))).toEqual([0.2, 0.74, 1.04, 1.49, 1.77, 2.31]);
  expect(price('water', 7, 1)).toBe(0.74); // a third of the quarter's limits
});

test('VAT on electricity is 7 % up to 300 kWh a month on average, then 13 %', () => {
  const vat = (used: number, months: number) => line({ kind: 'electricity', used, months, kva: 1 }, 'vat')! - 0.7 * months * 0.19;
  expect(vat(600, 2)).toBeCloseTo(600 * 0.218 * 0.07, 3);
  expect(vat(602, 2)).toBeCloseTo(602 * 0.341 * 0.13, 3);
});

test('a bill never falls when more is used, and its lines add up', () => {
  for (const kind of ['electricity', 'gas', 'water'] as const)
    for (const kva of [2, 3])
      for (let used = 0, before = -1; used <= (kind === 'water' ? 100 : 600); used++) {
        const { total, lines } = of({ kind, used, months: kind === 'water' ? 3 : 1, kva });
        expect(total, `${kind} ${used}`).toBeGreaterThanOrEqual(before);
        expect(lines.reduce((sum, { dinars }) => sum + dinars, 0)).toBeCloseTo(total, 6);
        before = total;
      }
});

test('the tool says what to stay under, and what it does not know', async () => {
  const { call } = await connect();
  const { data } = await call('tunisia_bills', { kind: 'electricity', used: 420, months: 2 });
  expect(data).toMatchObject({ unit: 'kWh', price_per_unit: 0.218, cheaper: { use_at_most: 400 } });
  expect(data.cheaper.saves).toBeCloseTo(data.total - data.cheaper.total, 3);
  expect((await call('tunisia_bills', { kind: 'gas', used: 20, months: 1 })).data.cheaper).toBeNull();
  const big = (await call('tunisia_bills', { kind: 'water', used: 120, months: 3 })).data;
  expect(big.cheaper).toBeNull();
  expect(big.notes.join()).toMatch(/sanitation fee \(ONAS\) is missing/);
  expect((await call('tunisia_bills', { kind: 'water', used: 120, months: 3, sewers: false })).data.cheaper.use_at_most).toBe(100);
  expect((await call('tunisia_bills', { kind: 'water', used: 40 })).error).toBeDefined(); // the months must be asked, not guessed
});
