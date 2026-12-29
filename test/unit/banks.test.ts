import { expect, test } from 'vitest';
import data from '../../src/data/banks.json' with { type: 'json' };
import { banks, services } from '../../src/tools/banks.ts';
import { connect } from '../helpers.ts';

const { call } = await connect();
const ask = async (input: Record<string, unknown> = {}) => {
  const { data: answer, error } = await call('tunisia_bank_fees', input);
  if (error) throw new Error(error);
  return answer;
};

test('every fee has an entry for every bank', () => {
  expect(Object.keys(data.fees)).toEqual([...services]);
  for (const list of Object.values(data.fees)) expect(Object.keys(list).sort()).toEqual(Object.keys(banks).sort());
});

test('the single prices are those of UIB’s own price book', () => {
  const uib = services.slice(0, 9).map((id) => data.fees[id].uib);
  expect(uib).toEqual([4 * 17, 4 * 30, 4 * 5, 0.8, 15, 5, 0.8, 25, 5]);
});

test('compares the banks, and does not name Zitouna the cheapest', async () => {
  const { fees: [fee], notes } = await ask();
  expect(fee).toMatchObject({ service: 'account_cheque', kind: 'comparable', unit: 'dinars_a_year', not_declared: ['La Poste'] });
  expect(fee.banks[0]).toMatchObject({ fee: 60 });
  expect(fee.banks.at(-1)).toMatchObject({ id: 'zitouna', fee: null });
  expect(fee.banks).toHaveLength(19);
  expect(notes.join()).toMatch(/Zitouna.*31 January/s);
});

test('gives everything for one bank, and ranks single prices only', async () => {
  const { fees } = await ask({ bank: 'biat' });
  expect(fees).toHaveLength(services.length);
  expect(fees[0].rank).toEqual({ cheaper: 2, same: 1, dearer: 14, lowest: 60, highest: 120 });
  for (const fee of fees) expect(fee.rank !== undefined, fee.service).toBe(fee.kind === 'comparable');
});

test('says that a card price is only the highest one', async () => {
  const { fees: [fee], notes } = await ask({ service: 'card_national' });
  expect(fee.kind).toBe('maximum');
  expect(fee.banks[0].name).toBe('Al Baraka Bank');
  expect(notes.join()).toContain('dearest product');
});

test('finds a bank in any spelling, and never mixes up short names', async () => {
  for (const [asked, id] of [['البريد', 'poste'], ['Attijary', 'attijari'], ['zitouna', 'zitouna'], ['La Poste', 'poste'], ['bte', 'bte'], ['البنك الوطني الفلاحي', 'bna'], ['BT', 'bt']] as const)
    expect((await ask({ bank: asked, service: 'cheque_deposit' })).fees[0].banks[0]?.id, asked).toBe(id);
  await expect(ask({ bank: 'BTX' })).rejects.toThrow('do not guess');
  await expect(ask({ bank: 'Revolut' })).rejects.toThrow('do not guess');
});
