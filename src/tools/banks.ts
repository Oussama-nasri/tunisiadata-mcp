import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { provenance, ToolError } from '../core.ts';
import data from '../data/banks.json' with { type: 'json' };
import { distance, loose } from '../text.ts';

// What each bank declared to the central bank's observatory (oif.tn), one figure per fee, before VAT.
// Checked against UIB's own price book of 2025. The first nine are one price for everybody, and all nine agreed.
// In the others, a bank declares its dearest product: UIB says 400 for a national card, and its price book starts at 12.
// For Zitouna's two accounts the observatory has 20 and 35 a year. Zitouna's own price sheet has 17 and 30 a quarter,
// so these are almost surely quarterly prices: they are shown as text and kept out of the ranking.
// To update: read the 17 lists again on oif.tn, then change the two dates in the data file.
const url = 'https://oif.tn/tarification-bancaire-et-de-la-poste/';
export const banks = {
  amen: { name: 'Amen Bank', ar: 'بنك الأمان', also: ['amen', 'ab', 'الأمان'] },
  abc: { name: 'Bank ABC', ar: 'بنك ABC', also: ['abc', 'arab banking corporation'] },
  albaraka: { name: 'Al Baraka Bank', ar: 'بنك البركة', also: ['al baraka', 'baraka', 'البركة'] },
  atb: { name: 'ATB', ar: 'البنك العربي لتونس', also: ['arab tunisian bank'] },
  attijari: { name: 'Attijari Bank', ar: 'التجاري بنك', also: ['attijari', 'attijariwafa', 'tijari', 'التجاري'] },
  bh: { name: 'BH Bank', ar: 'بنك الإسكان', also: ['bh', 'banque de l’habitat', 'habitat', 'الإسكان'] },
  biat: { name: 'BIAT', ar: 'بنك تونس العربي الدولي', also: ['banque internationale arabe de tunisie', 'بيات'] },
  bna: { name: 'BNA', ar: 'البنك الوطني الفلاحي', also: ['banque nationale agricole', 'الفلاحي'] },
  bt: { name: 'Banque de Tunisie', ar: 'بنك تونس', also: ['bt'] },
  bte: { name: 'BTE', ar: 'بنك تونس والإمارات', also: ['banque de tunisie et des emirats'] },
  btk: { name: 'BTK', ar: 'البنك التونسي الكويتي', also: ['banque tuniso-koweitienne'] },
  btl: { name: 'BTL', ar: 'البنك التونسي الليبي', also: ['banque tuniso-libyenne'] },
  zitouna: { name: 'Banque Zitouna', ar: 'مصرف الزيتونة', also: ['zitouna', 'bz', 'الزيتونة'] },
  qnb: { name: 'QNB', ar: 'بنك قطر الوطني', also: ['qatar national bank'] },
  stb: { name: 'STB', ar: 'الشركة التونسية للبنك', also: ['societe tunisienne de banque'] },
  tsb: { name: 'TSB', ar: 'البنك التونسي السعودي', also: ['tunisian saudi bank', 'stusid'] },
  ubci: { name: 'UBCI', ar: 'الاتحاد البنكي للتجارة والصناعة', also: ['union bancaire pour le commerce et l’industrie'] },
  uib: { name: 'UIB', ar: 'الاتحاد الدولي للبنوك', also: ['union internationale de banques'] },
  wifak: { name: 'Wifak Bank', ar: 'بنك الوفاق', also: ['wifak', 'wifack', 'wib', 'الوفاق'] },
  poste: { name: 'La Poste', ar: 'البريد التونسي', also: ['poste', 'tunisian post', 'la poste tunisienne', 'post office', 'ccp', 'bousta', 'البريد', 'البوسطة'] },
} as const;
type BankId = keyof typeof banks;
const bankIds = Object.keys(banks) as BankId[];
export const services = ['account_cheque', 'account_current', 'account_savings', 'cheque_deposit', 'certified_cheque', 'withdraw_other_branch', 'deposit_other_branch', 'block_card', 'new_pin', 'card_national', 'card_international', 'replace_card', 'transfer_sent', 'transfer_received', 'bundle', 'remote_banking', 'loan_early'] as const;
export type Service = (typeof services)[number];
const comparable = new Set<Service>(services.slice(0, 9));
const yearly = new Set<Service>(['account_cheque', 'account_current', 'account_savings', 'card_national', 'card_international', 'bundle', 'remote_banking']);
const fees = data.fees as Record<Service, Record<BankId, number | string | null>>;

export const input = z.object({
  service: z.enum(services).optional().describe('account_cheque: keeping an ordinary account, the usual one for a salary. account_current: the account of a business. cheque_deposit: cashing a cheque from Tunisia. withdraw_other_branch and deposit_other_branch: cash, at a branch that is not one’s own. block_card: a lost or stolen national card. transfer_sent and transfer_received: in dinars, inside Tunisia. bundle: an offer with several services. loan_early: paying a loan back early. Left out: account_cheque, or everything when a bank is given.'),
  bank: z.string().trim().min(2).max(80).optional().describe('One bank, or La Poste, in any spelling: BIAT, zitouna, البريد. Leave out to compare them all.'),
});
const output = z.object({
  fees: z.array(
    z.object({
      service: z.enum(services),
      kind: z.enum(['comparable', 'maximum']).describe('comparable: one price for everybody, so banks can be compared. maximum: the price of the dearest product or case only. The usual price can be far lower: never call a bank cheap or dear from it, and always say "up to"'),
      unit: z.enum(['dinars_a_year', 'dinars', 'percent']).describe('Dinars before VAT. percent: of the amount'),
      banks: z.array(z.object({ id: z.string(), name: z.string(), name_ar: z.string(), fee: z.number().nullable().describe('0 is free. Null: see `text`'), text: z.string().optional().describe('What was declared, when it is not a plain number') })).describe('Comparable: lowest first. Maximum: by name'),
      rank: z.object({ cheaper: z.number().int(), same: z.number().int(), dearer: z.number().int(), lowest: z.number(), highest: z.number() }).optional().describe('One bank, comparable fees only: how many others are cheaper, the same or dearer'),
      not_declared: z.array(z.string()).describe('Banks with no figure: not offered, or not declared. It does not mean free'),
    }),
  ),
  page_updated: z.string().describe('When the observatory last changed its page'),
  ...provenance,
});

function findBank(asked: string): BankId {
  const wanted = loose(asked);
  const words = (id: BankId) => [id, banks[id].name, banks[id].ar, ...banks[id].also].map(loose);
  const exact = bankIds.find((id) => words(id).includes(wanted));
  if (exact) return exact;
  // Short names are one letter apart from each other (BTE, BTK, BTL): only a long one can hold a typo.
  const near = wanted.length >= 6 ? bankIds.filter((id) => words(id).some((word) => word.length >= 6 && distance(word, wanted) === 1)) : [];
  if (near.length === 1) return near[0]!;
  throw new ToolError(`No bank on record for "${asked}". Say so, and do not guess its fees. Covered: ${bankIds.map((id) => banks[id].name).join(', ')}.`);
}

export function registerBanks(server: McpServer) {
  server.registerTool(
    'tunisia_bank_fees',
    {
      title: 'Bank and post fees in Tunisia',
      description:
        'What 19 banks and La Poste charge in Tunisia: keeping an account, cashing a cheque, a blocked card, a new PIN, cards, transfers, paying a loan back early. As declared to the observatory of the central bank. ' +
        'For questions like "9adeh tenue de compte fel BIAT?", "أي بنك أرخص؟" or "Quelle banque prend le moins de frais ?". ' +
        'It does not have loan or savings rates, nor the price of a money order.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ service, bank }) => {
      const one = bank === undefined ? null : findBank(bank);
      const asked: readonly Service[] = service ? [service] : one ? services : ['account_cheque'];
      const list = asked.map((id) => {
        const all = fees[id];
        const kind = comparable.has(id) ? ('comparable' as const) : ('maximum' as const);
        const rows = bankIds
          .filter((bankId) => all[bankId] !== null && (one === null || one === bankId))
          .map((bankId) => {
            const value = all[bankId]!;
            const names = { id: bankId, name: banks[bankId].name, name_ar: banks[bankId].ar };
            if (typeof value === 'number') return { ...names, fee: value };
            return { ...names, fee: null, text: value.endsWith('%') ? `${value} of the amount` : `${value} dinars a year declared, but it looks like a price for three months` };
          })
          .sort((a, b) => (kind === 'comparable' && (a.fee ?? 1e9) - (b.fee ?? 1e9)) || a.name.localeCompare(b.name));
        const own = one && all[one];
        const others = bankIds.filter((bankId) => bankId !== one).map((bankId) => all[bankId]).filter((value) => typeof value === 'number');
        const rank =
          typeof own === 'number' && kind === 'comparable'
            ? { cheaper: others.filter((value) => value < own).length, same: others.filter((value) => value === own).length, dearer: others.filter((value) => value > own).length, lowest: Math.min(own, ...others), highest: Math.max(own, ...others) }
            : undefined;
        return {
          service: id,
          kind,
          unit: id === 'loan_early' ? ('percent' as const) : yearly.has(id) ? ('dinars_a_year' as const) : ('dinars' as const),
          banks: rows,
          ...(rank ? { rank } : {}),
          not_declared: bankIds.filter((bankId) => all[bankId] === null && (one === null || one === bankId)).map((bankId) => banks[bankId].name),
        };
      });
      const shown = (id: BankId) => one === null || one === id;
      const accounts = asked.some((id) => id === 'account_cheque' || id === 'account_current');
      const structuredContent = {
        fees: list,
        page_updated: data.page_updated,
        source: { name: 'Observatory of financial inclusion, Central Bank of Tunisia', url, licence: 'No reuse terms found; declared prices reused as facts with their source' },
        freshness: 'published' as const,
        notes: [
          'Before VAT, which comes on top, normally 19 %. The figures are what the banks declared. The page does not date each one: the bank’s own price list decides, and every bank must show it on its site and in its branches.',
          ...(list.some((item) => item.kind === 'maximum') ? ['For the fees marked maximum, only the price of the dearest product or case is known. Example: UIB declares 400 dinars for a national card, and its own price list of 2025 has one at 12 and one at 31. Ask the bank for the price of the very card or transfer.'] : []),
          ...(accounts && shown('zitouna') ? ['Zitouna: the figure declared is far below the others. An older price sheet of the bank itself has 17 dinars (cheque account) and 30 dinars (current account) every three months. It is left out of any ranking.'] : []),
          ...(accounts && shown('poste') ? ['La Poste: the 120 dinars for a current account are for companies. Its own price page has 40 dinars a year for a person’s postal account (CCP); it was seen only in search results, so say that it has to be checked.'] : []),
          'Rules of the central bank (circular 2024-2): by 31 January, a bank must send each customer the total of the fees taken in the past year, tax included. It must announce a higher fee in writing at least 10 days before. It may charge less than its list, so a customer can ask.',
          ...(asked.includes('account_cheque') || asked.includes('card_national') ? ['The cap of 3 dinars a month and the free national card for incomes up to 1,500 dinars (circular 2024-3) were set for 12 months from 12 February 2024. They were not renewed, says a consumer observatory: do not present them as current.'] : []),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
