import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parse } from 'yaml';
import { ask, draw } from '../../public/render.js';
import worker from '../../src/index.ts';
import examples from '../../src/site/examples.json' with { type: 'json' };
import { addresses } from '../../src/site/pages.ts';
import questions from '../../src/site/questions.json' with { type: 'json' };
import { langs, strings, toolIds } from '../../src/site/strings.ts';
import { places as towns } from '../../src/places.ts';
import { timetable } from '../../src/timetable.ts';
import { input as rates } from '../../src/tools/exchange-rate.ts';
import { input as food } from '../../src/tools/food.ts';
import { input as fuel } from '../../src/tools/fuel.ts';
import { input as holidays } from '../../src/tools/holidays.ts';
import { guide, input as paperwork, languages, procedures } from '../../src/tools/paperwork.ts';
import { input as louage } from '../../src/tools/louage.ts';
import { input as metro } from '../../src/tools/metro.ts';
import { input as coaches } from '../../src/tools/coaches.ts';
import { input as bills } from '../../src/tools/bills.ts';
import { input as day } from '../../src/tools/day.ts';
import { input as school } from '../../src/tools/school.ts';
import { input as changed } from '../../src/tools/changed.ts';
import { input as events } from '../../src/tools/events.ts';
import { input as check } from '../../src/tools/check.ts';
import { input as cheap } from '../../src/tools/cheap.ts';
import { input as tv } from '../../src/tools/tv.ts';
import { input as ramadan } from '../../src/tools/ramadan.ts';
import { input as business } from '../../src/tools/business.ts';
import { input as opening } from '../../src/tools/open.ts';
import { input as newyear, newYear, people } from '../../src/tools/new-year.ts';
import { input as farm } from '../../src/tools/farm.ts';
import { input as visit } from '../../src/tools/coming-home.ts';
import { input as customs } from '../../src/tools/customs.ts';
import { input as plans } from '../../src/tools/plans.ts';
import { input as banks } from '../../src/tools/banks.ts';
import { input as student } from '../../src/tools/student.ts';
import { input as university } from '../../src/tools/university.ts';
import { input as cuts } from '../../src/tools/cuts.ts';
import { input as rumour } from '../../src/tools/rumour.ts';
import { input as strikes } from '../../src/tools/strikes.ts';
import { input as history } from '../../src/tools/history.ts';
import { input as pharmacy } from '../../src/tools/pharmacy.ts';
import { input as trip } from '../../src/tools/trip.ts';
import { input as car } from '../../src/tools/car.ts';
import { input as places } from '../../src/tools/places.ts';
import { input as prayer } from '../../src/tools/prayer.ts';
import { input as salary } from '../../src/tools/salary.ts';
import { input as jobs } from '../../src/tools/jobs.ts';
import { input as paycheck } from '../../src/tools/paycheck.ts';
import { complain as route, input as complaint, problems } from '../../src/tools/complaint.ts';
import { input as trains } from '../../src/tools/trains.ts';
import { input as weather } from '../../src/tools/weather.ts';

const get = (path: string) => worker.fetch(new Request(`https://example.test${path}`));

test('every page opens, and no link between pages is broken', async () => {
  expect(addresses).toHaveLength(135);
  const pages = new Map(await Promise.all(addresses.map(async (path) => [path, await (await get(path)).text()] as const)));
  for (const [path, html] of pages) {
    expect(html, path).not.toMatch(/undefined|\[object|NaN| style="/);
    for (const [, href] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      const [target, hash] = href!.split('#') as [string, string?];
      const page = pages.get(target);
      expect(page !== undefined || target.includes('.ics?') || existsSync(`public${target}`), `${path} links to ${href}`).toBe(true);
      if (hash) expect(page, `${path} links to ${href}`).toContain(`id="${hash}"`);
    }
  }
  // Each install prompt carries the real address and the exact command that is shown for doing it by hand.
  expect(pages.get('/')!.split('claude mcp add --transport http --scope user tunisiadata https://example.test/mcp')).toHaveLength(3);
  for (const path of ['/', '/fr/', '/ar/docs/']) expect(pages.get(path)).toContain('https://example.test/mcp');
  expect(pages.get('/ar/')).toContain('<html lang="ar" dir="rtl">');
});

test('fixes a missing slash, and says when a page does not exist', async () => {
  expect((await get('/fr')).headers.get('Location')).toBe('/fr/');
  expect((await get('/ar/docs/trains')).headers.get('Location')).toBe('/ar/docs/trains/');
  const missing = await get('/fr/<script>');
  expect(missing.status).toBe(404);
  const html = await missing.text();
  expect(html).toContain(strings.fr.missing.title);
  expect(html).not.toContain('<script>"');
  expect((await get('/french')).status).toBe(404);
});

test('what the site says about the tools is true', () => {
  const shapes = { day, ramadan, tv, cheap, check, changed, events, trip, pharmacy, cuts, history, strikes, rates, weather, trains, prayer, salary, jobs, paycheck, complain: complaint, rumour, holidays, fuel, food, paperwork, university, school, student, banks, plans, visit, customs, farm, opening, newyear, business, places, louage, metro, coaches, bills, car };
  for (const lang of langs)
    for (const id of toolIds)
      expect(strings[lang].tools.list[id].inputs.map(([name]) => name).sort(), `${lang} ${id}`).toEqual(Object.keys(shapes[id].shape).sort());
  for (const id of toolIds) shapes[id].parse(examples[id].input);
  expect(rates.shape.currency.options).toHaveLength(20);
  expect(towns).toHaveLength(31);
  expect(new Set(timetable.lines.map((line) => line.valid_to))).toEqual(new Set(['2027-06-30']));
});

test('the Derja examples are the benchmark’s own', () => {
  const { cases } = parse(readFileSync('bench/cases.yaml', 'utf8'));
  expect(cases).toHaveLength(32);
  for (const [id, forms] of Object.entries(questions)) expect(cases.find((item: any) => item.id === id)).toMatchObject(forms);
});

test('every kind of sky has a French and an Arabic name', () => {
  const source = readFileSync('src/tools/weather.ts', 'utf8');
  const names = [...source.matchAll(/^\s+\d+: '([^']+)'|, \d+: '([^']+)'/gm)].map((match) => match[1] ?? match[2]!);
  expect(names.length).toBeGreaterThan(20);
  for (const lang of ['fr', 'ar'] as const) expect(Object.keys(strings[lang].sky)).toEqual(expect.arrayContaining(names));
});

test('the question in the bubble follows the form, and escapes it', () => {
  const text = (html: string) => html.replace(/<[^>]*>/g, '');
  expect(text(ask('rates', { amount: 5, currency: 'USD', direction: 'from_tnd' }, 'en', strings.en))).toBe('How much is 5 dinars in USD?');
  expect(text(ask('salary', { gross_monthly: 2000, year: 2027, head_of_family: true, children: 2 }, 'en', strings.en))).toContain('children: 2');
  expect(ask('trains', { from: '<img src=x>', to: 'Sfax', date: '' }, 'en', strings.en)).not.toContain('<img');
  for (const lang of langs) for (const id of toolIds) expect(ask(id, examples[id].input, lang, strings[lang])).not.toMatch(/[{}…]/);
});

test('draws hostile, empty and overnight answers safely', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const sky = { ...examples.weather.answer, place: evil, current: { ...examples.weather.answer.current, conditions: evil } };
  expect(draw('weather', sky, 'en', strings.en)).not.toContain('<img');
  const ride = { ...examples.trains.answer.trains[0], from: evil, arrives_next_day: true };
  const late = { ...examples.trains.answer, trains: [], next_service: { date: '2026-12-29', first_train: ride } };
  const html = draw('trains', late, 'en', strings.en);
  expect(html).not.toContain('<img');
  expect(html).toContain('29 December');
  expect(html).toContain('next day');
  const event = { ...examples.day.answer.coming_up[0], name: evil, days_left: -3 };
  const mine = { ...examples.day.answer, place: evil, weather: null, day_off: event, coming_up: [event], cuts: { notices: [{ ...examples.cuts.answer.notices[0], title: evil, places: [evil], paper: evil, link: 'javascript:alert(1)' }], more: 0, not_read: [] } };
  const shop = { ...examples.pharmacy.answer.pharmacies[0], name: evil, address: evil, phone: `"${evil}` };
  expect(draw('pharmacy', { ...examples.pharmacy.answer, place: evil, site_checked: evil, pharmacies: [shop] }, 'en', strings.en)).not.toContain('<img');
  const stop = { ...examples.strikes.answer, strikes: [{ ...examples.strikes.answer.strikes[0], title: evil, places: [evil], paper: evil, link: 'javascript:alert(1)' }] };
  expect(draw('strikes', stop, 'en', strings.en)).not.toMatch(/<img|javascript:/);
  for (const lang of langs) expect(draw('trip', { ...examples.trip.answer, strikes: null }, lang, strings[lang])).toContain(strings[lang].demo.stUnread);
  const past = { ...examples.history.answer, place: evil, governorate: evil, naming_place: 1, by_governorate: [{ governorate: evil, announced: 1 }], papers: [{ paper: evil, since: '2026-09-22', read: '2026-12-30', gaps: [] }], latest: [{ ...examples.history.answer.latest[0], title: evil, places: [evil], paper: evil, link: 'javascript:alert(1)' }] };
  expect(draw('history', past, 'en', strings.en)).not.toMatch(/<img|javascript:/);
  const news = { ...examples.cuts.answer.notices[0], title: evil, places: [evil], paper: evil, link: 'javascript:alert(1)' };
  for (const answer of [{ ...examples.cuts.answer, notices: [news], elsewhere: [{ ...news, places: [] }] }, { ...examples.cuts.answer, found: false, notices: [], elsewhere: [] }]) for (const lang of languages) expect(draw('cuts', answer, lang, strings[lang])).not.toMatch(/<img|javascript:|undefined/);
  const place = { ...examples.university.answer.results[0], programme: evil, programme_fr: evil, programme_ar: evil, institute: evil, institute_ar: evil, code: evil };
  for (const results of [[place], [{ ...place, last_score: null, last_score_before: null, for: 'women' }, { ...place, programme: 'x', your_score: 120.5 }]]) for (const lang of languages) expect(draw('university', { ...examples.university.answer, results, more: 3 }, lang, strings[lang])).not.toMatch(/<img|undefined|null|NaN/);
  const date = { ...examples.school.answer.coming[0], name: evil, name_fr: evil, name_ar: evil, confirmed: false };
  const paper = { date: '2027-06-02', weekday: 'Wednesday', starts: evil, ends: evil, subject: evil, subject_fr: evil, subject_ar: evil };
  for (const more of [{ coming: [date], back_on: '2027-02-08' }, { bac_timetable: [paper, paper] }]) for (const lang of languages) expect(draw('school', { ...examples.school.answer, ...more }, lang, strings[lang])).not.toMatch(/<img|undefined|null/);
  const offered = { more: evil, plans: ['bundle', 'contract', 'fibre'].map((type) => ({ ...examples.plans.answer.plans[0], type, operator: evil, operator_ar: evil, name: evil, mbps: type === 'fibre' ? 50 : null, gigabytes: evil, days: evil, commitment_months: evil, connection_fee: 40, promotion: { until: '2026-12-31', normal_per_month: 9 } })) };
  for (const lang of languages) expect(draw('plans', offered, lang, strings[lang])).not.toMatch(/<img|undefined|null/);
  const border = { ...examples.customs.answer, result: evil, tax_free_up_to: evil, above_it: evil, checks: [{ rule: 'age', needs: evil, met: null }], choices: [{ choice: 'total', pay_percent: evil, plate: evil, can_sell: false }], allowed: { cigarettes: evil }, cash: { declare_from: 1, must_declare: null, declare_to_take_back_over: 1, take_back_most: 1 } };
  for (const lang of languages) expect(draw('customs', border, lang, strings[lang])).not.toMatch(/<img|undefined|null/);
  const charged = { fees: [{ ...examples.banks.answer.fees[0], not_declared: [evil], rank: { cheaper: evil, same: 0, dearer: 1, lowest: 1, highest: 2 }, banks: [{ id: 'x', name: evil, name_ar: evil, fee: null, text: evil }, { id: 'y', name: evil, name_ar: evil, fee: 1.5 }] }] };
  for (const lang of languages) expect(draw('banks', charged, lang, strings[lang])).not.toMatch(/<img|undefined|null/);
  const rank = { ...examples.jobs.answer.ranks[0], rank: evil, rank_ar: evil };
  const listed = { ...examples.jobs.answer, job: null, hours: null, ranks: [], averages_2025: [], jobs: [{ id: 'x', name: evil, name_ar: evil, gross: null, net: null, private_minimum: null, market: null }, { id: 'y', name: evil, name_ar: evil, gross: null, net: null, private_minimum: { gross: { start: 1, top: 2 }, net: { start: 1, top: 2 } } }, { id: 'z', name: evil, name_ar: evil, gross: null, net: null, private_minimum: null, market: { lowest: 1, experienced: { low: 1, high: 2 }, median_asked: null, highest: 2, pay: 'net' } }, { id: 'w', name: evil, name_ar: evil, sector: 'private', gross: null, net: null, private_minimum: null, market: { lowest: null, experienced: null, median_asked: 3, highest: null, pay: 'unknown' } }, { id: 'nurse', name: evil, name_ar: evil, private_minimum: null, gross: { start: 1, top: 2 }, net: { start: 1, top: 2 } }] };
  for (const answer of [{ ...examples.jobs.answer, ranks: [rank], averages_2025: [{ category: evil, gross: 1 }] }, { ...examples.jobs.answer, ranks: [], hours: null }, { ...examples.jobs.answer, ranks: [], private: [] }, { ...examples.jobs.answer, private: [{ sector: evil, sector_fr: evil, sector_ar: evil, table_since: '2024-01-01', weekly_hours: evil, levels: [{ level: evil, level_ar: evil, base: { first_step: 1, last_step: 2 }, allowances: null, net: { first_step: 1, last_step: 2 }, minimum_wage_applies: true }] }], survey_2022: [{ group: evil, group_fr: evil, group_ar: evil, average: 1, median: 2 }] }, { ...examples.jobs.answer, market: { lowest: 1, experienced: { low: 1, high: 2 }, median_asked: 2, highest: 3, pay: 'gross', asked: { who: evil, who_fr: evil, who_ar: evil, quarter: 1, median: 2, three_quarters: 3, by_experience: null }, ranges: [{ role: evil, role_fr: evil, role_ar: evil, starting: null, experienced: { low: 1, high: 2 }, senior: { low: 2, high: null } }] } }, listed]) for (const lang of languages) expect(draw('jobs', answer, lang, strings[lang])).not.toMatch(/<img|undefined|null/);
  const [wages] = examples.paycheck.answer.tables;
  const paid = { ...wages!.levels[0], level: evil, level_ar: evil };
  for (const more of [{ missing: null, tables: [] }, { approximate: true, base: 700, tables: [{ ...wages, sector: evil, sector_fr: evil, sector_ar: evil, table_since: '2015-09-01', levels: [paid, { ...paid, allowances: null, result: 'reaches' }] }], overtime: { hours_a_week: 6, at_least: 121, rates: [{ over: null, percent: evil }], over_the_limit: false } }]) for (const lang of languages) expect(draw('paycheck', { ...examples.paycheck.answer, ...more }, lang, strings[lang])).not.toMatch(/<img|undefined|null|NaN/);
  const helped = { ...examples.student.answer, office: { ...examples.student.answer.office, name: evil, name_ar: evil, phone: evil } };
  for (const lang of languages) expect(draw('student', helped, lang, strings[lang])).not.toMatch(/<img|undefined|null/);
  const [chosen] = examples.trip.answer.options;
  const travel = { ...examples.trip.answer, from: evil, to: evil, options: [{ ...chosen, from: evil, to: evil, change_at: evil, price: null }] };
  expect(draw('trip', travel, 'en', strings.en)).not.toContain('<img');
  expect(draw('trip', travel, 'en', strings.en)).toContain('price unknown');
  expect(draw('day', mine, 'en', strings.en)).not.toContain('<img');
  expect(draw('day', mine, 'en', strings.en)).toContain('late');
  expect(draw('day', mine, 'en', strings.en)).not.toContain('javascript:');
  for (const lang of languages) {
    expect(draw('day', { ...mine, cuts: null }, lang, strings[lang])).toContain(strings[lang].demo.cutsUnread);
    expect(draw('day', { ...mine, cuts: { notices: [], more: 0, not_read: [] } }, lang, strings[lang])).toContain(strings[lang].demo.noCutsPlanned);
  }
  expect(draw('prayer', { ...examples.prayer.answer, place: evil, maghrib: evil }, 'en', strings.en)).not.toContain('<img');
  for (const problem of problems) for (const lang of languages) expect(draw('complain', route(problem, lang, 'Sfax'), lang, strings[lang]), problem).not.toMatch(/undefined|null|NaN|\[object/);
  for (const lang of languages) {
    const trip = examples.visit.answers[lang];
    const strike = { sector: 'transport', status: 'called_off', title: evil, paper: evil, published: '2026-12-30', link: 'javascript:alert(1)' };
    const bad = { ...trip, warnings: [evil], bring: [evil], money: { dinars: null }, days_in_a_year: { total: evil, most: 183 }, strikes: { list: [strike], not_read: [] }, during: { office_days: evil, summer_hours: false, holidays: [{ name: evil, from: '2027-02-10', to: '2027-02-11', estimated: true }], ramadan: { from: '2027-02-08', to: '2027-03-09', estimated: true } }, steps: [{ when: 'stay', title: evil, do: evil, by: '2027-02-10', source_url: 'javascript:alert(1)' }], help: { ...trip.help, name: evil, desks: [evil] } };
    expect(draw('visit', bad, lang, strings[lang])).not.toMatch(/<img|javascript:|undefined|null|NaN/);
    expect(draw('visit', { ...trip, warnings: [], strikes: { list: [], not_read: [] } }, lang, strings[lang])).toContain(strings[lang].demo.hmFine);
  }
  for (const lang of languages) {
    for (const who of people) {
      const year = newYear({ now: () => new Date('2027-07-01T08:00:00Z') }, newyear.parse({ who, language: lang }));
      expect(draw('newyear', year, lang, strings[lang]), who).not.toMatch(/undefined|null|NaN|\[object/);
      const risky = { ...year, who: evil, yours: { what: 'net_pay', before: 1, after: evil }, changes: [{ ...year.changes[0], title: evil, before: evil, after: evil, todo: evil, articles: evil, source_url: 'javascript:alert(1)' }], unchanged: [{ text: evil, source_url: 'javascript:alert(1)' }] };
      expect(draw('newyear', risky, lang, strings[lang])).not.toMatch(/<img|javascript:|undefined|null/);
    }
    const shop = examples.opening.answer;
    const risky = { ...shop, kind: { ...shop.kind, id: 'x', name: evil, permit: { id: 'x', text: evil, link: 'javascript:alert(1)' } }, place: { ...shop.place, name: evil, name_ar: evil }, here: { ...shop.here, level: evil }, nearby: [{ ...shop.nearby[0], name: evil, name_ar: evil }], towns: { fewer: [{ ...shop.nearby[0], name: evil, name_ar: evil, governorate: evil, governorate_ar: evil }], more: [] } };
    expect(draw('opening', risky, lang, strings[lang])).not.toMatch(/<img|javascript:|undefined|null|NaN/);
    const shops = examples.business.answer;
    const odd = { ...shops, area: { name: evil, name_ar: evil }, chosen: { ...shops.chosen, id: 'x', name: evil, own_website_pct: null }, ranking: [{ ...shops.ranking[0], id: 'x', name: evil }], selling_online: [{ ...shops.selling_online[0], link: evil }] };
    expect(draw('business', { ...shops, history: null }, lang, strings[lang])).not.toMatch(/undefined|null|NaN/);
    expect(draw('business', odd, lang, strings[lang])).not.toMatch(/<img|javascript:|undefined|null|NaN/);
    const field = examples.farm.answer;
    const bad = { ...field, prices: [{ ...field.prices[0], what: evil, what_fr: evil, what_ar: evil, link: 'javascript:alert(1)' }], dams: { ...field.dams, percent: evil, link: 'javascript:alert(1)' }, rain: { ...field.rain, season: { ...field.rain.season, station: evil, station_ar: evil }, stations: [{ ...field.rain.stations[0], name: evil, name_ar: evil }] }, weather: { ...field.weather, days: [{ ...field.weather.days[0], spray_hours: [{ from: evil, to: evil }] }] } };
    expect(draw('farm', bad, lang, strings[lang])).not.toMatch(/<img|javascript:|undefined|null|NaN/);
    expect(draw('farm', { ...field, rain: null, weather: null, water: null, cold: null, dams: null }, lang, strings[lang])).toContain(strings[lang].demo.fmNoRain);
  }
  const lie = { title: evil, verdict: 'false', date: '2026-12-22', by: evil, link: 'javascript:alert(1)' };
  const told = { found: true, checks: [lie, { ...lie, verdict: null }], headlines: [{ title: evil, paper: evil, date: '2026-12-22', link: 'javascript:alert(1)' }], signs: [{ sign: 'secret', why: '' }], not_read: [evil] };
  for (const lang of languages) {
    expect(draw('rumour', told, lang, strings[lang])).not.toMatch(/<img|javascript:|undefined/);
    expect(draw('rumour', { ...told, found: false, checks: [] }, lang, strings[lang])).toContain(strings[lang].demo.ruNone);
  }
  const [step] = route('bank', 'en').steps;
  const nasty = { ...step, who: evil, how: evil, phones: [evil], email: evil };
  expect(draw('complain', { ...route('work', 'en'), title: evil, bring: [evil], steps: [nasty], urgent: { say: evil, phones: [evil] }, time_limits: [{ rule: evil, source_url: null }] }, 'en', strings.en)).not.toContain('<img');
  for (const procedure of procedures) for (const lang of languages) expect(draw('paperwork', guide(procedure, lang), lang, strings[lang])).not.toMatch(/undefined|null|NaN|\[object/);
  expect(draw('paperwork', { ...guide('passport', 'en'), title: evil, documents: [evil], where: evil }, 'en', strings.en)).not.toContain('<img');
  const [town] = examples.places.answer.cities;
  const hostile = { ...town, city: evil, governorate: evil, main_code: evil, codes: [{ code: evil, places: [evil], more_places: 1 }] };
  const end = { name: evil, name_ar: evil, governorate: evil, governorate_ar: evil, position: evil };
  for (const lang of ['en', 'ar'] as const) expect(draw('places', { ...examples.places.answer, distance: { from: end, to: end, km: 5, direction: evil }, nearest: [] }, lang, strings[lang])).not.toContain('<img');
  Object.assign(hostile, { imadas: [{ imada: evil, imada_ar: evil }] });
  for (const matched of ['country', 'governorate', 'city', 'place']) expect(draw('places', { ...examples.places.answer, matched, main_code: evil, nearest: [{ ...hostile, km: 5 }], governorates: [{ ...examples.places.answer.governorates[0], region: evil, neighbours: [evil], governorate: evil, phone_prefix: evil, lat: evil, main_code: evil }], cities: [hostile] }, 'en', strings.en)).not.toContain('<img');
  const [line] = examples.louage.answer.fares;
  for (const lang of ['en', 'ar'] as const) {
    expect(draw('louage', { ...examples.louage.answer, fares: [{ ...line, from: evil, from_ar: evil, to: evil, to_ar: evil, via: [evil], via_ar: [evil] }], more_fares: evil }, lang, strings[lang])).not.toContain('<img');
    expect(draw('louage', { ...examples.louage.answer, fares: [], with_change: [{ at: evil, at_ar: evil, official_2020: 1, estimated_now: 1 }] }, lang, strings[lang])).not.toContain('<img');
    expect(draw('louage', { ...examples.louage.answer, fares: [], with_change: [] }, lang, strings[lang])).toContain(strings[lang].demo.noChange);
  }
  const [way] = examples.metro.answer.with_change;
  const leg = { ...way!.legs[0], line: evil, line_ar: evil, board: evil, board_ar: evil, alight: evil, alight_ar: evil, stops_on_the_way: evil, peak_minutes: evil, from_centre: { first: evil, last: evil }, to_centre: { first: evil, last: evil } };
  const own = { ...leg, board: undefined, centre_end: evil, centre_end_ar: evil, outer_end: evil, outer_end_ar: evil, stops: [evil], stops_ar: [evil] };
  const city = { ...examples.metro.answer, with_change: [] };
  const [bus] = examples.coaches.answer.coaches;
  for (const lang of ['en', 'ar'] as const) {
    for (const change of [{ direct: [leg], more_lines: evil }, { lines: [own] }, { with_change: [{ change_at: [evil], change_at_ar: [evil], legs: [leg] }] }]) expect(draw('metro', { ...city, ...change }, lang, strings[lang])).not.toMatch(/<img|undefined/);
    expect(draw('metro', city, lang, strings[lang])).toContain(strings[lang].demo.noWay);
    const row = { ...bus, line: evil, from: evil, from_ar: evil, to: evil, to_ar: evil, departs: evil, arrives: evil, km: evil };
    expect(draw('coaches', { ...examples.coaches.answer, coaches: [row], more_coaches: evil }, lang, strings[lang])).not.toContain('<img');
    expect(draw('coaches', { ...examples.coaches.answer, coaches: [], next_service: null }, lang, strings[lang])).toContain(strings[lang].demo.noCoach);
  }
  const feast = { ...examples.holidays.answer.holidays[0], name: evil };
  expect(draw('holidays', { ...examples.holidays.answer, is_holiday: true, holidays: [feast], ramadan: null }, 'en', strings.en)).not.toContain('<img');
  expect(draw('bills', { ...examples.bills.answer, unit: evil, used: evil, lines: [{ item: evil, dinars: 1 }], cheaper: { use_at_most: evil, total: 1, saves: 1 } }, 'en', strings.en)).not.toContain('<img');
  expect(draw('car', { ...examples.car.answer, vignette: { total: 1, lines: [{ item: evil, dinars: 1 }], due: [{ plate: evil, date: '2027-03-05', days_left: evil }] }, insurance: [{ bonus_class: evil, total: 1 }], inspection: { price: evil, next: { date: '2027-03-05', days_left: 1 } }, transfer: { registration: evil, older_car_tax: 1, identification: 1 } }, 'en', strings.en)).not.toContain('<img');
  expect(draw('food', { ...examples.food.answer, products: [{ ...examples.food.answer.products[0], id: 'new', name: evil, unit: evil }] }, 'en', strings.en)).not.toContain('<img');
  expect(draw('fuel', { ...examples.fuel.answer, fuels: [{ fuel: 'new', name: evil, dinars_per_litre: 1 }] }, 'en', strings.en)).not.toContain('<img');
  expect(draw('trains', { ...examples.trains.answer, trains: [], next_service: null }, 'en', strings.en)).not.toContain('<table');
});
