import { expect, test } from 'vitest';
import { lastDay, placesIn } from '../../src/tools/cuts-news.ts';
import { connect } from '../helpers.ts';

/** Feeds like those of the papers, with invented notices. */
const item = (title: string, text: string, date: string, link = 'https://www.tuniscope.com/article/1') =>
  `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate><description><![CDATA[<p>${text}</p> <p>L’article <a href="x">${title}</a> est apparu</p>]]></description></item>`;
const feed = (...items: string[]) => `<rss>${items.join('')}</rss>`;
const water = item('Coupure d&#8217;eau à Zarzis', 'La SONEDE a annoncé une coupure le mardi 29 décembre 2026.', 'Sun, 27 Dec 2026 10:00:00 +0100');
const power = item('انقطاع الكهرباء السبت', 'أعلنت الشركة التونسية للكهرباء والغاز، إقليم مساكن، عن انقطاع يوم السبت 26 ديسمبر 2026.', 'Thu, 24 Dec 2026 10:00:00 +0100', 'https://www.tuniscope.com/ar/article/2');
const ask = async (input: Record<string, unknown>, tuniscope: string | null, presse: string | null = feed()) => {
  const { call } = await connect({
    now: () => new Date('2026-12-28T09:00:00Z'),
    fetch: async (url) => {
      const body = url.includes('tuniscope') ? tuniscope : presse;
      return new Response(body ?? 'no', { status: body === null ? 503 : 200 });
    },
  });
  return call('tunisia_water_power_cuts', input);
};

test('finds the notice for a town, in either alphabet, and says when its day is over', async () => {
  const { data } = await ask({ place: 'جرجيس' }, feed(water, power));
  expect(data).toMatchObject({ place: 'Zarzis', governorate: 'Médenine', found: true, not_read: [] });
  expect(data.notices).toHaveLength(1);
  expect(data.notices[0]).toMatchObject({ kind: 'water', title: 'Coupure d’eau à Zarzis', summary: 'La SONEDE a annoncé une coupure le mardi 29 décembre 2026.', places: ['Zarzis'], published: '2026-12-27', last_day_named: '2026-12-29', day_passed: false });
  expect((await ask({ place: 'msaken', kind: 'power' }, feed(water, power))).data.notices[0]).toMatchObject({ kind: 'power', places: ['Msaken'], day_passed: true });
});

test('never turns an empty result into "no cut"', async () => {
  const { data } = await ask({ place: 'Bizerte' }, feed(water));
  expect(data).toMatchObject({ found: false, notices: [], elsewhere: [] });
  expect(data.notes[0]).toContain('Never say that there is no cut');
  expect(data.report.water).toContain('80 100 319');
});

test('says which paper did not answer, and refuses when none did', async () => {
  const { data } = await ask({}, null, feed(item('Alerte SONEDE : coupure d’eau prévue ce soir', '', 'Mon, 28 Dec 2026 08:00:00 +0000', 'https://www.lapresse.tn/a/')));
  expect(data).toMatchObject({ found: true, not_read: ['Tuniscope'] });
  expect(data.notes.at(-1)).toContain('may be missing');
  const { data: none, error } = await ask({}, null, null);
  expect(none).toBeUndefined();
  expect(error).toContain('nothing is known');
});

test('leaves out old news, other subjects and links to other sites', async () => {
  const now = 'Mon, 28 Dec 2026 08:00:00 +0100';
  const { data } = await ask({}, feed(
    item('STEG : le ministre parle des coupures d’électricité de l’été', 'Un bilan de la STEG.', now),
    item('Sousse : retour à la normale après la coupure annoncée', 'La SONEDE a annoncé la fin de la coupure d’eau.', now),
    item('La Steg rétablit son site web après une interruption', 'La Steg annonce la fin de l’interruption. Électricité.', now),
    item('Factures STEG : paiement suspendu', 'La STEG a annoncé une suspension.', now),
    item('Coupure d’eau annoncée', 'Une panne chez un voisin.', now),
    item('Coupure d’eau à Sfax', 'La SONEDE a annoncé une coupure.', now, 'https://evil.example/'),
    item('Coupure d’eau à Sfax', 'La SONEDE a annoncé une coupure.', 'Fri, 18 Dec 2026 08:00:00 +0100'),
  ));
  expect(data.notices).toEqual([]);
});

test('puts a notice without a place aside, and shows the same article once', async () => {
  const vague = item('Alerte SONEDE : coupure d’eau prévue dans ces zones', 'Lisez.', 'Mon, 28 Dec 2026 08:00:00 +0000', 'https://www.lapresse.tn/a/');
  const { data } = await ask({ place: 'Sfax' }, feed(), feed(vague));
  expect(data).toMatchObject({ found: false, notices: [] });
  expect(data.elsewhere).toHaveLength(1);
});

test('knows town names from ordinary words', () => {
  const names = (text: string) => placesIn(text).map(({ name }) => name);
  expect(names('انقطاع الماء في عدة مساكن بالمدينة الجديدة')).toEqual([]);
  expect(names('إقليم مساكن')).toEqual(['Msaken']);
  expect(names("district de M'saken")).toEqual(['Msaken']);
  expect(names('بقابس ومدنين')).toEqual(['Gabès', 'Médenine']);
  expect(names('Coupure à Hammam Sousse')).toEqual(['Hammam Sousse']);
  expect(names('Mornaguia et le Kram')).toEqual(['Le Kram', 'Mornaguia']);
  expect(names('la médina, Tunisie')).toEqual([]);
  expect(names('La Tunisie et le dinar')).toEqual([]);
});

test('reads the last day named, across a new year', () => {
  expect(lastDay('du 14 au 19 décembre', '2026-12-13')).toBe('2026-12-19');
  expect(lastDay('إلى السبت 2 جانفي', '2026-12-30')).toBe('2027-01-02');
  expect(lastDay('depuis le 3 mars 2020', '2026-12-30')).toBeNull();
  expect(lastDay('ce samedi', '2026-12-30')).toBeNull();
});

test('reads each paper, and understands "without water"', async () => {
  const now = 'Mon, 28 Dec 2026 08:00:00 +0100';
  const dry = item('Kasserine : plusieurs heures sans eau potable', 'La Sonede a annoncé des travaux ce mardi.', now, 'https://businessnews.com.tn/2026/12/28/a/');
  const planned = item('Une coupure annoncée par la Sonede à Bizerte', 'Coupure d’eau.', now, 'https://kapitalis.com/tunisie/2026/12/28/b/');
  const { data } = await ask({}, feed(), feed(dry, planned));
  expect(data.notices.map(({ paper, places }: { paper: string; places: string[] }) => [paper, ...places]).sort()).toEqual([['Business News', 'Kasserine'], ['Kapitalis', 'Bizerte']]);
  expect(data.notices.map(({ kind }: { kind: string }) => kind)).toEqual(['water', 'water']);
});
