import { expect, test } from 'vitest';
import { nearest, subjects } from '../../src/rumour-words.ts';
import { bnCheck, checkers, checksAt, iCheck, mergeChecks, newest, rememberChecks, tuniFact, writeChecks, type Check } from '../../src/tools/checks.ts';
import { signsIn } from '../../src/tools/rumour.ts';
import { connect } from '../helpers.ts';

const one = (title: string, more: Partial<Check> = {}): Check => ({ title, verdict: null, date: '2026-12-22', by: 'BN Check', link: `https://businessnews.com.tn/${encodeURIComponent(title)}`, ...more });
const known = [
  one('Rumeur sur les comptes d’épargne en Tunisie : les banques vont-elles vraiment les supprimer ?'),
  one('La Chine dispense-t-elle les Tunisiens de visa ?'),
  one('Ebola en Tunisie : le ministère de la Santé dément la rumeur des « sept cas »'),
  one('Non, Internet n’a pas été coupé en Tunisie pour les épreuves du baccalauréat'),
  one('Enfants de migrants nés en Tunisie : la nationalité tunisienne est-elle automatique ?'),
  one('L’Irak a-t-il vraiment retiré sa reconnaissance aux universités tunisiennes ?'),
  one('هل جدت رجة أرضية على بعد 70كلم من قرقنة يوم 8 فيفري 2023؟', { by: 'TuniFact', verdict: 'misleading', date: '2023-02-10' }),
  one('لم يتم إيقاف راشد الغنوشي', { by: 'iCheck', verdict: 'false', date: '2023-02-27' }),
];
const best = (...texts: string[]) => nearest(texts, known, 5)[0]?.title;

test('a rumour is found in another language than its check', () => {
  expect(best('Tunisian banks will close savings accounts')).toBe(known[0]!.title);
  expect(best('البنوك باش تلغي حسابات الادخار')).toBe(known[0]!.title);
  expect(best('الصين تلغي التأشيرة على التونسيين')).toBe(known[1]!.title);
  expect(best('وزارة الصحة تعلن 7 حالات ايبولا في تونس')).toBe(known[2]!.title);
  expect(best('coupure internet demain dans tout le pays')).toBe(known[3]!.title);
  expect(best('اللاجئين الأفارقة ياخذو الجنسية التونسية')).toBe(known[4]!.title);
  expect(best('العراق سحب الاعتراف بالجامعات التونسية')).toBe(known[5]!.title);
  expect(best('tremblement de terre à Kerkennah', 'زلزال في قرقنة')).toBe(known[6]!.title);
});

test('a message about something else finds nothing', () => {
  for (const text of ['ma grand-mère fait de bons gâteaux', 'كيفاش نجدد الباسبور', 'La Tunisie est-elle vraie ?', '!!! ???', '12345', 'visa pour le Canada'])
    expect(nearest([text], known, 5), text).toEqual([]);
  expect(subjects('Est-ce que cette rumeur est vraie en Tunisie ?').size).toBe(0);
});

test('the signs of a hoax are read from the wording, and only from it', () => {
  expect(signsIn('عاجل: منحة 300 دينار لكل عائلة، سجل الآن عبر الرابط http://minha-tn.xyz وشارك مع أصدقائك قبل الحذف')).toEqual(['share', 'gift', 'link']);
  expect(signsIn('Félicitations, vous avez un cadeau. Donnez le code reçu par SMS.')).toEqual(['gift', 'secret']);
  expect(signsIn('D’après une source sûre, partagez avant suppression')).toEqual(['share', 'source']);
  for (const calm of ['La Chine supprime le visa pour les Tunisiens', 'Voir https://www.commerce.gov.tn/contact', 'https://www.facebook.com/x/posts/1', 'الصين تلغي التأشيرة على التونسيين', 'Le code de la route change en juillet'])
    expect(signsIn(calm), calm).toEqual([]);
  // A false official address is not one.
  expect(signsIn('https://commerce.gov.tn.promo.xyz/form')).toEqual(['link']);
});

const item = (title: string, link: string, date = 'Thu, 31 Dec 2026 10:00:00 +0000') => `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate></item>`;
const card = (id: number, verdict: string, title: string, date = '2026-06-02') =>
  `<article style="x"><span type="button" class=" ar-faux mr-1"><i class="fa"></i> ${verdict}</span><h3 class="post-title ar_text" style="y"><a href="https://tunifact.org/articles/${id}/slug/" style="z">${title}</a></h3><i class="fa fa-calendar-alt"></i> ${date}</article>`;
const tile = (id: number, verdict: string, title: string) =>
  `<a href="https://www.icheck.tn/post/${id}" ><span class="btn btn-block btn-secondary" style="a"><i></i> ${verdict} </span><h3 class="b"><span>${title}</span></h3><i title="  2024-10-16 16:35:30"></i>`;

test('the pages of the three fact-checkers are read', () => {
  expect(bnCheck(item('L&#8217;Irak a-t-il &amp; vraiment', 'https://businessnews.com.tn/a') + item('x', 'https://evil.example/a'))).toEqual([{ title: 'L’Irak a-t-il & vraiment', verdict: null, date: '2026-12-31', by: 'BN Check', link: 'https://businessnews.com.tn/a' }]);
  expect(tuniFact(card(933, 'زائف', 'هل يحصل') + card(936, 'تفسيري', 'الجراد') + card(1, 'جديد', 'ب'))).toEqual([
    { title: 'هل يحصل', verdict: 'false', date: '2026-06-02', by: 'TuniFact', link: 'https://tunifact.org/articles/933/' },
    { title: 'الجراد', verdict: 'explained', date: '2026-06-02', by: 'TuniFact', link: 'https://tunifact.org/articles/936/' },
    { title: 'ب', verdict: null, date: '2026-06-02', by: 'TuniFact', link: 'https://tunifact.org/articles/1/' },
  ]);
  expect(iCheck(tile(458, 'مضلل', 'الحكم') + tile(9, 'التقرير الشهري', 'أوت') + tile(8, 'خطاب كراهية وعنف', 'ب'))).toEqual([{ title: 'الحكم', verdict: 'misleading', date: '2024-10-16', by: 'iCheck', link: 'https://www.icheck.tn/post/458' }]);
});

const pages = (url: string) => url.includes('businessnews') ? [1, 2, 3].map((n) => item(`BN ${n}`, `https://businessnews.com.tn/${n}`)).join('') : url.includes('tunifact') ? [1, 2, 3].map((n) => card(n, 'زائف', `ت ${n}`)).join('') : [1, 2, 3].map((n) => tile(n, 'مضلل', `ا ${n}`)).join('');
const start = { read: { 'BN Check': '2026-12-20', TuniFact: '2026-12-20', iCheck: '2026-12-20' }, checks: [one('Old'), one('ancien', { link: 'https://tunifact.org/articles/1/', by: 'TuniFact', verdict: 'misleading', date: '2026-06-02' })] };

test('the program adds new checks, corrects old ones, and never loses any', async () => {
  const now = () => new Date('2026-12-28T09:00:00Z');
  const { saved, added, problems } = await rememberChecks({ now, fetch: async (url) => new Response(pages(url)) }, start);
  expect([added, problems, saved.checks.length]).toEqual([8, [], 10]);
  expect(saved.checks.find(({ link }) => link === 'https://tunifact.org/articles/1/')).toMatchObject({ verdict: 'false', title: 'ت 1' });
  expect(saved.read).toEqual({ 'BN Check': '2026-12-28', TuniFact: '2026-12-28', iCheck: '2026-12-28' });
  expect(JSON.parse(writeChecks(saved))).toEqual(saved);
  // One section of a site that fails is enough to say that the site was not read.
  const half = await rememberChecks({ now, fetch: async (url) => new Response(url.includes('/cat/3/') ? '<html>new site</html>' : pages(url)) }, start);
  expect(half.problems).toHaveLength(1);
  expect(half.saved.read['TuniFact']).toBe('2026-12-20');
  expect(half.saved.checks).toHaveLength(10);
  const asked: string[] = [];
  await rememberChecks({ now, fetch: async (url) => (asked.push(url), new Response(pages(url))) }, start, ['TuniFact']);
  expect(asked.join()).not.toContain('tunifact');
  expect(checkers).toHaveLength(6);
});

test('the newest reading wins, newest first', () => expect(mergeChecks([one('a', { link: 'https://x/1' })], [one('b', { link: 'https://x/1' }), one('c', { link: 'https://x/2', date: '2026-12-30' })]).map(({ title }) => title)).toEqual(['c', 'b']));

const ask = async (input: Record<string, unknown>, { list = writeChecks({ read: {}, checks: known }) as string | null, feed = '' } = {}) => {
  const asked: string[] = [];
  const { call } = await connect({ fetch: async (url: string) => {
    asked.push(url);
    if (url === checksAt) return list === null ? new Response('no', { status: 500 }) : new Response(list);
    if (url === newest.url) return feed === 'down' ? new Response('no', { status: 503 }) : new Response(item('La Libye a-t-elle interdit le café ?', 'https://businessnews.com.tn/cafe', 'Sun, 27 Dec 2026 10:00:00 +0000'));
    if (url.includes('kapitalis')) return new Response(item('Le compte d’une chanteuse supprimé, ses photos aussi', 'https://kapitalis.com/tunisie/b', 'Sun, 27 Dec 2026 10:00:00 +0000') + item('Epargne : les banques et les comptes', 'https://kapitalis.com/tunisie/a', 'Sun, 27 Dec 2026 10:00:00 +0000') + item('Epargne : les banques et les comptes', 'https://kapitalis.com/tunisie/old', 'Sun, 01 Nov 2026 10:00:00 +0000'));
    return new Response(feed === 'down' ? 'no' : '', { status: feed === 'down' ? 503 : 200 });
  } });
  return { ...(await call('tunisia_rumour_check', input)), asked };
};

test('the answer gives the checks and the headlines, and no verdict of its own', async () => {
  const { data } = await ask({ rumour: 'Les banques suppriment les comptes épargne, partagez avant suppression' });
  expect(data).toMatchObject({ found: true, searched: 9, not_read: [], signs: [{ sign: 'share' }] });
  expect(data.checks[0].title).toBe(known[0]!.title);
  expect(data.headlines.map(({ link }: { link: string }) => link)).toEqual(['https://kapitalis.com/tunisie/a']);
  expect(data.notes.join()).toContain('We give no verdict of our own');
  expect((await ask({ rumour: 'La Libye interdit le café' })).data.checks[0].link).toBe('https://businessnews.com.tn/cafe');
  const old = (await ask({ rumour: 'tremblement de terre à Kerkennah', arabic: 'زلزال في قرقنة' })).data;
  expect(old.checks[0]).toMatchObject({ verdict: 'misleading', by: 'TuniFact' });
  expect(old.notes.join()).toMatch(/Give the date of the check/);
});

test('nothing found is never "true"', async () => {
  const { data } = await ask({ rumour: 'Le prix du pain passe à 500 millimes lundi' });
  expect(data).toMatchObject({ found: false, checks: [] });
  expect(data.notes[0]).toContain('never "this is true" and never "this is false"');
  expect((await ask({ rumour: 'c’est vrai ?' })).data.notes.join()).toContain('Ask the user what it claims');
});

test('the message goes to nobody', async () => {
  const { asked } = await ask({ rumour: 'Mohamed Salah de Sousse vend des visas' });
  expect(asked).toHaveLength(7);
  for (const url of asked) expect(decodeURIComponent(url)).not.toMatch(/salah|sousse|visa/i);
});

test('what did not answer is said, and without the lists there is no answer', async () => {
  const { data } = await ask({ rumour: 'visa pour la Chine' }, { feed: 'down' });
  expect(data.found).toBe(true);
  expect(data.not_read).toEqual(['the newest checks of BN Check', 'Business News', 'La Presse', 'Tuniscope', 'Babnet']);
  expect((await ask({ rumour: 'visa pour la Chine' }, { list: null })).data.not_read).toEqual(['the saved list of checks']);
  expect((await ask({ rumour: 'visa pour la Chine' }, { list: null, feed: 'down' })).error).toContain('Never say that it is true or false');
  expect((await ask({ rumour: 'visa', message: 'x' })).error).toMatch(/message/);
});
