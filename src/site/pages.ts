import * as z from 'zod';
import { ask, callText, cityLines, compare, day, draw, esc, fares, mapLink, number, placeFacts } from '../../public/render.js';
import { places as towns } from '../places.ts';
import { timetable } from '../timetable.ts';
import { input as billInput, kinds as billKinds } from '../tools/bills.ts';
import { fuels as carFuels, input as carInput } from '../tools/car.ts';
import { allCoaches, input as coachInput, towns as coachTowns } from '../tools/coaches.ts';
import { input as dayInput } from '../tools/day.ts';
import { input as rateInput } from '../tools/exchange-rate.ts';
import { foodIds } from '../foods.ts';
import { input as foodInput } from '../tools/food.ts';
import { fuels, input as fuelInput } from '../tools/fuel.ts';
import { input as holidayInput, span as holidaySpan } from '../tools/holidays.ts';
import { byList, input as louageInput, towns as louageTowns } from '../tools/louage.ts';
import { allLines, input as metroInput, stopNames } from '../tools/metro.ts';
import { guide, input as paperInput, procedures } from '../tools/paperwork.ts';
import { about, governorates, input as placesInput } from '../tools/places.ts';
import { input as prayerInput } from '../tools/prayer.ts';
import { input as salaryInput, salaryYears } from '../tools/salary.ts';
import { input as jobsInput, isPublicOnly, jobNames, jobYears, payTables, tablesOf } from '../tools/jobs.ts';
import { input as payCheckInput } from '../tools/paycheck.ts';
import { byPlace, complain, input as complainInput, problems } from '../tools/complaint.ts';
import { input as trainInput } from '../tools/trains.ts';
import { bacs, input as universityInput } from '../tools/university.ts';
import { input as schoolInput } from '../tools/school.ts';
import { input as tvInput, topics as tvTopics } from '../tools/tv.ts';
import { figures, input as changedInput, items, moments, topics as changedTopics } from '../tools/changed.ts';
import { input as eventInput, spans } from '../tools/events.ts';
import { extras, input as checkInput, shops } from '../tools/check.ts';
import { input as cheapInput, products as cheapProducts } from '../tools/cheap.ts';
import { input as ramadanInput, topics as ramadanTopics } from '../tools/ramadan.ts';
import { cropIds, cropNames } from '../crops.ts';
import { input as businessInput, kindIds, kindNames } from '../tools/business.ts';
import { input as openInput } from '../tools/open.ts';
import { input as newYearInput, newYear, people } from '../tools/new-year.ts';
import { input as farmInput } from '../tools/farm.ts';
import { childrenKinds, countries, input as visitInput, moneyIn, ways } from '../tools/coming-home.ts';
import { engines, input as customsInput, topics as customsTopics } from '../tools/customs.ts';
import { input as planInput, kinds as planKinds, operators as planOperators } from '../tools/plans.ts';
import { input as bankInput, services as bankServices } from '../tools/banks.ts';
import { input as studentInput, levels } from '../tools/student.ts';
import { programmes } from '../programmes.ts';
import { input as cutsInput } from '../tools/cuts.ts';
import { input as rumourInput } from '../tools/rumour.ts';
import { input as strikesInput } from '../tools/strikes.ts';
import { sectors } from '../tools/strike-news.ts';
import { input as historyInput } from '../tools/history.ts';
import { input as pharmacyInput } from '../tools/pharmacy.ts';
import { input as tripInput } from '../tools/trip.ts';
import { input as weatherInput } from '../tools/weather.ts';
import examples from './examples.json' with { type: 'json' };
import { iftarBanner, iftarBody, iftarWords } from './iftar.ts';
import { again, check, copy, down, mark, moon, out, sun } from './icons.ts';
import questions from './questions.json' with { type: 'json' };
import { langNames, langs, strings, toolIds, toolNames, type Lang, type Strings, type ToolId } from './strings.ts';

const repo = 'https://github.com/Oussama-nasri/tunisiadata-mcp';
const inputs = { day: dayInput, ramadan: ramadanInput, tv: tvInput, cheap: cheapInput, check: checkInput, events: eventInput, changed: changedInput, trip: tripInput, pharmacy: pharmacyInput, cuts: cutsInput, history: historyInput, strikes: strikesInput, rates: rateInput, weather: weatherInput, trains: trainInput, prayer: prayerInput, salary: salaryInput, jobs: jobsInput, paycheck: payCheckInput, complain: complainInput, rumour: rumourInput, visit: visitInput, farm: farmInput, opening: openInput, newyear: newYearInput, business: businessInput, holidays: holidayInput, fuel: fuelInput, food: foodInput, paperwork: paperInput, university: universityInput, school: schoolInput, student: studentInput, banks: bankInput, plans: planInput, customs: customsInput, places: placesInput, louage: louageInput, metro: metroInput, coaches: coachInput, bills: billInput, car: carInput };
/** The recorded example. Paperwork answers in the language it was asked in, so that one follows the page. */
const medicine: Record<Lang, string> = { en: 'Medicine', fr: 'Médecine', ar: 'الطب' };
const rumourText: Record<Lang, string> = { en: 'China cancels the visa for Tunisians', fr: 'La Chine supprime le visa pour les Tunisiens', ar: 'الصين تلغي التأشيرة على التونسيين' };
const example = (id: ToolId, lang: Lang) => {
  if (id === 'rumour') return { input: { rumour: rumourText[lang] }, answer: examples.rumour.answer };
  if (id === 'university') return { input: { ...examples.university.input, programme: medicine[lang] }, answer: examples.university.answer };
  if (id === 'complain') {
    const { problem, place } = examples.complain.input as { problem: 'product'; place: string };
    return { input: { problem, place, language: lang }, answer: complain(problem, lang, place) };
  }
  if (id === 'newyear') {
    const input = { ...examples.newyear.input, who: 'employee' as const, language: lang };
    return { input, answer: newYear({ now: () => new Date() }, input) };
  }
  if (id === 'visit') return { input: { ...examples.visit.input, language: lang }, answer: examples.visit.answers[lang] };
  if (id !== 'paperwork') return examples[id];
  const procedure = 'passport';
  return { input: { procedure, language: lang }, answer: guide(procedure, lang) };
};

const pages = ['', 'iftar/', 'docs/', ...toolIds.map((id) => `docs/${id}/`)];

interface View { lang: Lang; t: Strings; origin: string }
const base = (lang: Lang) => (lang === 'en' ? '/' : `/${lang}/`);

/** Which script a line is in decides its direction, not the language of the page. */
const say = (tag: string, text: string, more = '') => `<${tag} dir="auto"${more}>${esc(text)}</${tag}>`;

const codes: Record<Lang, string> = { en: 'EN', fr: 'FR', ar: 'AR' };
const outside = (href: string, label: string) => `<a href="${href}">${label}${out}</a>`;

function languages(lang: Lang, here: string) {
  return `<div class="langs">${langs.map((other) => `<a href="${base(other)}${here}" lang="${other}" hreflang="${other}" aria-label="${langNames[other]}"${other === lang ? ' aria-current="true"' : ''}>${codes[other]}</a>`).join('')}</div>`;
}

function shell({ lang, t, origin }: View, page: string, title: string, body: string) {
  const known = pages.includes(page);
  const here = known ? page : '';
  const home = base(lang);
  const inDocs = page.startsWith('docs/');
  const link = (href: string, label: string) => `<a href="${home}${href}">${esc(label)}</a>`;
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(t.description)}">
${known ? `<link rel="canonical" href="${esc(origin + home + here)}">
${langs.map((other) => `<link rel="alternate" hreflang="${other}" href="${esc(origin + base(other) + here)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${esc(`${origin}/${here}`)}">` : '<meta name="robots" content="noindex">'}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(t.description)}">
<meta property="og:image" content="${esc(origin)}/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script src="/theme.js"></script>
<link rel="stylesheet" href="/site.css">
<script type="module" src="/site.js"></script>
</head>
<body>
<a class="skip" href="#main">${esc(t.skip)}</a>
<header class="top${inDocs ? ' wide' : ''}"><div class="wrap">
  <div class="where"><a class="brand" href="${home}">${mark}<bdi>TunisiaData</bdi></a>${inDocs ? `<span aria-hidden="true">/</span>${link('docs/', t.nav.docs)}` : ''}</div>
  <button type="button" class="burger" aria-expanded="false" aria-controls="menu" aria-label="${esc(t.menu)}"><span></span></button>
  <nav class="menu" id="menu">${inDocs ? link('', t.footer.home) : link('#setup', t.nav.setup)}${link('#demo', t.nav.demo)}${link('#tools', t.nav.tools)}${inDocs ? `<a href="${repo}">GitHub</a>` : link('docs/', t.nav.docs)}
    ${languages(lang, here)}<button type="button" class="theme" aria-label="${esc(t.theme)}" title="${esc(t.theme)}">${moon}${sun}</button></nav>
</div></header>
<main id="main">${body}</main>
<footer class="bottom"><div class="wrap">
  <div class="about"><a class="brand" href="${home}">${mark}<bdi>TunisiaData</bdi></a><p>${esc(t.footer.independent)}</p><p>${esc(t.footer.licence)}</p></div>
  <div><h2>${esc(t.footer.project)}</h2><ul><li>${outside(repo, esc(t.footer.code))}</li><li>${outside(`${repo}/issues`, esc(t.footer.issues))}</li><li>${outside(`${repo}/tree/main/bench`, esc(t.footer.questions))}</li></ul></div>
  <div><h2>${esc(t.footer.use)}</h2><ul><li>${link('docs/', t.docs.setup)}</li><li>${link('iftar/', iftarWords[lang].page)}</li>${toolIds.map((id) => `<li>${link(`docs/${id}/`, t.tools.list[id].name)}</li>`).join('')}<li>${outside(`${repo}/blob/main/docs/HOW-IT-WORKS.md`, esc(t.footer.guide))}</li></ul></div>
  <div><h2>${esc(t.footer.data)}</h2><ul><li>${outside('https://github.com/mohamedelhafi/thniya', '<bdi>SNCFT, Thniya</bdi>')} <bdi>ODbL</bdi></li><li>${outside('https://open-meteo.com/', '<bdi>Weather data by Open-Meteo.com</bdi>')} <bdi>CC BY 4.0</bdi></li><li>${outside('https://api.met.no/', '<bdi>Data from MET Norway</bdi>')} <bdi>CC BY 4.0</bdi></li><li>${outside('https://frankfurter.dev/providers/bct/', '<bdi>BCT, Frankfurter</bdi>')}</li>${(['metro', 'coaches', 'louage', 'prayer', 'salary', 'fuel', 'bills', 'paperwork', 'university', 'school', 'student', 'banks', 'plans', 'customs', 'places'] as const).map((id) => `<li>${outside(esc(examples[id].answer.source.url), esc(t.tools.list[id].source))}</li>`).join('')}</ul></div>
</div><div class="wrap base"><span>${esc(t.footer.made)}</span><span>${esc(t.footer.unofficial)}</span></div></footer>
</body>
</html>`;
}

interface App { id: string; name: string; group: 'coding' | 'chat'; step: string; code: string; guide?: string; tested?: true; prompt?: string }

function apps(url: string, t: Strings): App[] {
  const { steps } = t.setup;
  const cursor = JSON.stringify({ mcpServers: { tunisiadata: { url } } }, null, 2);
  const entry = JSON.stringify({ servers: { tunisiadata: { type: 'http', url } } }, null, 2);
  const guides = {
    claude: 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp',
    'claude-code': 'https://code.claude.com/docs/en/mcp',
    chatgpt: 'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt',
    codex: 'https://learn.chatgpt.com/docs/extend/mcp?surface=cli',
    vscode: 'https://code.visualstudio.com/docs/agent-customization/mcp-servers',
    cursor: 'https://docs.grok.com/build/agents-window/mcp',
  };
  const add = { claude: `claude mcp add --transport http --scope user tunisiadata ${url}`, codex: `codex mcp add tunisiadata --url ${url}` };
  // Written for the agent, not the person, so it stays in English on every page.
  const prompt = (name: string, first: string, install: string, guide: string) => `Install the TunisiaData MCP server in ${name} and prove that it works. It only reads data, uses Streamable HTTP and needs no API key.

1. ${first} If a server there already uses ${url}, keep it and go to step 3. Leave every other server as it is.
2. ${install} If this does not match your version, follow ${guide}
3. Tell me if I need to start a new session before the tools load.
4. Once they have loaded, call tunisia_trains with {"from":"tounes","to":"soussa"}. It works if the answer names SNCFT as its source. Do not use web search.`;
  return [
    { id: 'claude-code', name: 'Claude Code', group: 'coding', step: steps.command, code: add.claude, guide: guides['claude-code'], tested: true, prompt: prompt('Claude Code', 'Run `claude mcp list`.', `Run \`${add.claude}\`.`, guides['claude-code']) },
    { id: 'codex', name: 'Codex', group: 'coding', step: steps.command, code: add.codex, guide: guides.codex, prompt: prompt('Codex', 'Run `codex mcp list`.', `Run \`${add.codex}\`.`, guides.codex) },
    { id: 'vscode', name: 'VS Code (Copilot)', group: 'coding', step: steps.vscode, code: url, guide: guides.vscode, prompt: prompt('VS Code', 'Open my user-level `mcp.json`.', `Merge this into it, keeping what is there:\n${entry}\n  `, guides.vscode) },
    { id: 'cursor', name: 'Grok Build (Cursor)', group: 'coding', step: steps.cursor, code: cursor, guide: guides.cursor, prompt: prompt('Grok Build (Cursor)', 'Open `~/.cursor/mcp.json`, or create it.', `Merge this into it, keeping what is there:\n${cursor}\n  `, guides.cursor) },
    { id: 'claude', name: 'Claude', group: 'chat', step: steps.claude, code: url, guide: guides.claude },
    { id: 'chatgpt', name: 'ChatGPT', group: 'chat', step: steps.chatgpt, code: url, guide: guides.chatgpt },
    { id: 'other', name: t.setup.other, group: 'chat', step: steps.other, code: url },
  ];
}
const copyButton = (t: Strings, label: string, small = false) =>
  `<button type="button" class="copier${small ? ' small' : ''}" data-done="${esc(t.setup.copied)}" data-select="${esc(t.setup.selected)}"${small ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${copy}${check}${small ? '' : `<span>${esc(label)}</span>`}</button>`;
const codeBox = (code: string, t: Strings) => `<div class="code"><pre dir="ltr" tabindex="0"><code>${esc(code)}</code></pre>${copyButton(t, t.setup.copy, true)}</div>`;
const logo = (id: string) => `<img src="/apps/${id}.svg" alt="" width="18" height="18">`;

function setupBox({ t, origin }: View) {
  const list = apps(`${origin}/mcp`, t);
  const status = (app: App) => `<p>${esc(app.tested ? t.setup.tested : t.setup.untested)}${app.guide ? ` <a href="${app.guide}">${esc(t.setup.guide)}</a>` : ''}</p>`;
  return `<div class="install" id="setup">
  <div class="agents"><h2>${esc(t.setup.pick)}</h2><details class="picker"><summary>${list.map((app, i) => `<span class="current" data-app="${app.id}"${i ? ' hidden' : ''}>${logo(app.id)}<bdi>${esc(app.name)}</bdi></span>`).join('')}<span class="change">${esc(t.setup.change)}${down}</span></summary>
    <div class="choices">${(['coding', 'chat'] as const).map((group) => `<fieldset><legend>${esc(t.setup[group])}</legend><div>${list.filter((app) => app.group === group).map((app) => `<label><input type="radio" name="app" value="${app.id}"${app.id === list[0]!.id ? ' checked' : ''}>${logo(app.id)}<bdi>${esc(app.name)}</bdi></label>`).join('')}</div></fieldset>`).join('')}</div></details></div>
  ${list.map((app, i) => `<div data-app="${app.id}"${i ? ' hidden' : ''}>${app.prompt
    ? `<div class="prompt"><div class="prompt-head"><div>${status(app)}<p class="hint" role="status" data-copied="${esc(t.setup.paste)}" data-selected="${esc(t.setup.select)}"></p></div>${copyButton(t, t.setup.copyPrompt)}</div><pre dir="ltr" lang="en" tabindex="0" aria-label="${esc(t.setup.prompt)}"><code>${esc(app.prompt)}</code></pre></div>
    <details class="hand"><summary>${esc(t.setup.hand)}${down}</summary><p>${esc(app.step)}</p>${codeBox(app.code, t)}</details>`
    : `<div class="prompt chat-app"><div class="prompt-head">${status(app)}</div><p>${esc(app.step)}</p>${codeBox(app.code, t)}</div>`}</div>`).join('\n  ')}
  <p class="ask">${esc(t.setup.ask)} ${say('q', t.setup.question)}</p>
</div>`;
}

function demo({ lang, t }: View) {
  const d = t.demo;
  const jobOptions = (group: 'public' | 'private' | 'none') => jobNames(lang).filter(({ paid, sector }) => group === (sector === 'private' ? 'private' : paid ? 'public' : 'none')).map(({ id, name }) => `<option value="${id}"${id === examples.jobs.input.job ? ' selected' : ''}>${esc(name)}</option>`).join('');
  const inFirms = jobNames(lang).filter(({ id }) => !isPublicOnly(id));
  /** Each level with the jobs that can have it, so that the page shows only those of the chosen job. */
  const levelOptions = Object.values(payTables).map((table) => {
    const options = table.levels.map((level) => {
      const jobs = inFirms.filter(({ id }) => tablesOf(id).some((one) => one.en === table.en && one.levels.includes(level))).map(({ id }) => id);
      return jobs.length ? `<option value="${esc(level[0])}" data-jobs="${jobs.join(' ')}"${table.en === payTables.hotels.en && level[0] === examples.paycheck.input.level ? ' selected' : ''}>${esc(lang === 'ar' ? level[1] : level[0])}</option>` : '';
    }).join('');
    return options && `<optgroup label="${esc(table[lang])}">${options}</optgroup>`;
  }).join('');
  const field = (id: string, label: string, control: string) => `<div><label for="${id}">${esc(label)}</label>${control}</div>`;
  const currencies = [...new Set(['EUR', 'USD', 'LYD', 'DZD', 'GBP', 'SAR', ...rateInput.shape.currency.options])];
  const names = new Intl.DisplayNames([lang], { type: 'currency' });
  const span = timetable.lines[0]!;
  const text = (name: string, list: string, value: string, id = name) => `<input id="${id}" name="${name}" list="${list}" value="${value}" minlength="2" maxlength="80" dir="auto" autocomplete="off" required>`;
  const optional = (id: string, name: string, list: string, value: string) => `<input id="${id}" name="${name}" list="${list}" value="${value}" maxlength="80" dir="auto" autocomplete="off" data-optional>`;
  const pickText = (id: string, name: string, list: [string, string][], chosen: string) => `<select id="${id}" name="${name}">${list.map(([value, label]) => `<option value="${value}"${value === chosen ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select>`;
  /** A list whose values are numbers or yes/no, not text. The page reads them back as such. */
  const pick = (id: string, name: string, values: [number | boolean, string][], chosen: number | boolean) =>
    `<select id="${id}" name="${name}" data-json>${values.map(([value, label]) => `<option value="${value}"${value === chosen ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select>`;
  const fasts = timetable.ramadan.find(({ from }) => from > new Date().toISOString().slice(0, 10)); // not begun yet
  const forms: Record<ToolId, string> = {
    day:
      field('day-place', d.place, text('place', 'towns', examples.day.input.place, 'day-place')) +
      (fasts ? field('day-date', d.ryDay, `<select id="day-date" name="date" data-optional><option value="">${esc(d.ryToday)}</option><option value="${fasts.from}">${esc(d.ryFirst)}</option></select>`) : '') +
      field('day-plate', d.plate, `<select id="day-plate" name="plate" data-optional><option value="">${esc(d.noCar)}</option>${(['even', 'odd'] as const).map((id) => `<option value="${id}"${id === examples.day.input.plate ? ' selected' : ''}>${esc(d.plates[id])}</option>`).join('')}</select>`) +
      field('day-first', d.firstRoad, `<input id="day-first" name="first_registered" type="date" data-optional min="1950-01-01" value="${examples.day.input.first_registered}">`),
    ramadan:
      field('ramadan-topic', d.cusTopic, pickText('ramadan-topic', 'topic', ramadanTopics.map((id) => [id, d.rmTopics[id]]), examples.ramadan.input.topic)) +
      field('ramadan-place', d.place, text('place', 'towns', examples.ramadan.input.place, 'ramadan-place').replace('<input ', '<input data-for="day month" ')) +
      field('ramadan-from', d.from, text('from', 'towns', 'Tunis', 'ramadan-from').replace('<input ', '<input data-for="travel" ')) +
      field('ramadan-to', d.to, text('to', 'towns', 'Sousse', 'ramadan-to').replace('<input ', '<input data-for="travel" ')) +
      field('ramadan-leave', d.rmLeave, '<input id="ramadan-leave" name="leave" type="time" data-optional data-for="travel" value="14:00">') +
      field('ramadan-date', d.date, `<input id="ramadan-date" name="date" type="date" data-optional data-for="day travel" min="${examples.ramadan.answer.ramadan.from}" max="${examples.ramadan.answer.ramadan.to}" value="${examples.ramadan.input.date}">`) +
      field('ramadan-people', d.rmPeople, '<input id="ramadan-people" name="people" type="number" inputmode="numeric" data-optional data-for="zakat" min="1" max="50" value="5">') +
      field('ramadan-savings', d.rmSavings, '<input id="ramadan-savings" name="savings" type="number" inputmode="decimal" data-optional data-for="zakat" min="0" max="1000000000" step="any">'),
    tv:
      field('tv-topic', d.cusTopic, pickText('tv-topic', 'topic', tvTopics.map((id) => [id, d.tvTopics[id]]), examples.tv.input.topic)) +
      field('tv-channel', d.tvChannel, pickText('tv-channel', 'channel', [['', d.tvBoth], ['watania1', lang === 'ar' ? 'الوطنية 1' : 'Watania 1'], ['watania2', lang === 'ar' ? 'الوطنية 2' : 'Watania 2']], '').replace('<select ', '<select data-optional data-for="today" ')),
    cheap:
      field('cheap-place', d.place, optional('cheap-place', 'place', 'towns', examples.cheap.input.place)) +
      field('cheap-product', d.chProduct, pickText('cheap-product', 'product', [['', d.chAny], ...cheapProducts.map((id): [string, string] => [id, d.chSells[id]])], '').replace('<select ', '<select data-optional ')),
    events:
      field('events-place', d.evAll, optional('events-place', 'place', 'towns', examples.events.input.place)) +
      field('events-when', d.evSpan, pickText('events-when', 'when', spans.map((id) => [id, d.evWhen[id]]), examples.events.input.when)),
    changed:
      field('changed-about', d.wcAbout, `<select id="changed-about" name="about">${([[d.wcGroups[0], ['overview', ...changedTopics]], [d.wcGroups[1], Object.keys(figures)], [d.wcGroups[2], Object.keys(items)]] as [string, string[]][]).map(([label, ids]) => `<optgroup label="${esc(label)}">${ids.map((id) => `<option value="${id}"${id === examples.changed.input.about ? ' selected' : ''}>${esc(d.wcNames[id] ?? d.wcTopics[id as 'overview'])}</option>`).join('')}</optgroup>`).join('')}</select>`) +
      field('changed-from', d.wcFrom, pickText('changed-from', 'from', moments.map(({ date }) => [date, d.wcDates[date]!]), examples.changed.input.from)) +
      field('changed-to', d.wcTo, pickText('changed-to', 'to', [...moments.slice(1).map(({ date }) => date), 'today'].map((date) => [date, d.wcDates[date]!]), examples.changed.input.to)) +
      field('changed-said', d.wcSaid, `<input id="changed-said" name="said" type="number" inputmode="decimal" step="any" data-optional data-for="${[...Object.keys(figures), ...Object.keys(items)].join(' ')}" value="">`),
    check:
      field('check-product', d.ckProduct, pickText('check-product', 'product', [...foodIds.map((id): [string, string] => [id, d.foods[id]]), ...Object.entries(extras).map(([id, name]): [string, string] => [id, name[lang]])], examples.check.input.product)) +
      field('check-paid', d.ckPaid, `<input id="check-paid" name="paid" type="number" inputmode="decimal" min="0.001" max="1000" step="any" value="${examples.check.input.paid}" required>`) +
      field('check-bought', d.ckBought, `<input id="check-bought" name="bought_at" type="number" inputmode="decimal" min="0.001" max="1000" step="any" data-optional value="">`) +
      field('check-shop', d.ckShop, pickText('check-shop', 'shop', shops.map((id) => [id, d.ckShops[id]]), 'ordinary')),
    rates:
      field('amount', d.amount, `<input id="amount" name="amount" type="number" inputmode="decimal" min="0.001" max="1000000000" step="any" value="${examples.rates.input.amount}" required>`) +
      field('currency', d.currency, `<select id="currency" name="currency">${currencies.map((code) => `<option value="${code}">${code} · ${esc(names.of(code) ?? code)}</option>`).join('')}</select>`) +
      field('direction', d.direction, `<select id="direction" name="direction"><option value="to_tnd">${esc(d.toTnd)}</option><option value="from_tnd">${esc(d.fromTnd)}</option></select>`),
    trip:
      field('trip-from', d.from, text('from', 'towns', examples.trip.input.from, 'trip-from')) +
      field('trip-to', d.to, text('to', 'towns', examples.trip.input.to, 'trip-to')) +
      field('trip-date', d.date, `<input id="trip-date" name="date" type="date" data-ahead min="${examples.trip.recorded}" value="${examples.trip.input.date}" required>`),
    pharmacy: field('pharmacy-place', d.place, text('place', 'towns', examples.pharmacy.input.place, 'pharmacy-place')),
    cuts:
      field('cuts-place', d.place, optional('cuts-place', 'place', 'towns', examples.cuts.input.place)) +
      field('cuts-kind', d.supply, `<select id="cuts-kind" name="kind" data-optional><option value="">${esc(d.supplies.both)}</option>${(['water', 'power'] as const).map((id) => `<option value="${id}">${esc(d.supplies[id])}</option>`).join('')}</select>`),
    history:
      field('history-place', d.place, optional('history-place', 'place', 'towns', examples.history.input.place)) +
      field('history-kind', d.supply, `<select id="history-kind" name="kind" data-optional><option value="">${esc(d.supplies.both)}</option>${(['water', 'power'] as const).map((id) => `<option value="${id}">${esc(d.supplies[id])}</option>`).join('')}</select>`) +
      field('history-from', d.htFrom, `<input id="history-from" name="from" type="date" min="2026-09-22" value="${examples.history.input.from}" required>`),
    rumour: field('rumour-text', d.ruMessage, `<textarea id="rumour-text" name="rumour" rows="3" minlength="3" maxlength="3000" dir="auto" required>${esc(rumourText[lang])}</textarea>`),
    strikes:
      field('strikes-sector', d.stSector, `<select id="strikes-sector" name="sector" data-optional><option value="">${esc(d.stAll)}</option>${sectors.map((id) => `<option value="${id}">${esc(d.stSectors[id])}</option>`).join('')}</select>`) +
      field('strikes-place', d.place, optional('strikes-place', 'place', 'towns', '')),
    complain:
      `<input type="hidden" name="language" value="${lang}">` +
      field('complain-problem', d.coProblem, pickText('complain-problem', 'problem', problems.map((id) => [id, d.coNames[id]]), examples.complain.input.problem)) +
      field('complain-place', d.place, optional('complain-place', 'place', 'towns', examples.complain.input.place).replace('<input ', `<input data-for="${byPlace.join(' ')}" `)),
    weather: field('place', d.place, text('place', 'towns', examples.weather.input.place)),
    trains:
      field('from', d.from, text('from', 'stations', examples.trains.input.from)) +
      field('to', d.to, text('to', 'stations', examples.trains.input.to)) +
      field('date', d.date, `<input id="date" name="date" type="date" data-ahead min="${span.valid_from}" max="${span.valid_to}" value="${examples.trains.input.date}" required>`),
    metro:
      field('metro-from', d.from, optional('metro-from', 'from', 'metro-stops', examples.metro.input.from)) +
      field('metro-to', d.to, optional('metro-to', 'to', 'metro-stops', examples.metro.input.to)) +
      field('metro-line', `${d.line} (${d.optional})`, optional('metro-line', 'line', 'metro-lines', '')),
    coaches:
      field('coach-from', d.from, text('from', 'coach-towns', examples.coaches.input.from, 'coach-from')) +
      field('coach-to', d.to, text('to', 'coach-towns', examples.coaches.input.to, 'coach-to')) +
      field('coach-date', d.date, `<input id="coach-date" name="date" type="date" data-ahead min="${examples.coaches.recorded}" value="${examples.coaches.input.date}" required>`),
    louage:
      field('louage-from', d.from, text('from', 'louage-towns', examples.louage.input.from, 'louage-from')) +
      field('louage-to', d.to, `<input id="louage-to" name="to" list="louage-towns" value="${examples.louage.input.to}" minlength="2" maxlength="80" dir="auto" autocomplete="off" data-optional>`),
    prayer:
      field('prayer-place', d.place, text('place', 'towns', examples.prayer.input.place, 'prayer-place')) +
      field('prayer-date', d.date, `<input id="prayer-date" name="date" type="date" value="${examples.prayer.input.date}" required>`),
    salary:
      field('gross', d.gross, `<input id="gross" name="gross_monthly" type="number" inputmode="decimal" min="1" max="1000000" step="any" value="${examples.salary.input.gross_monthly}" required>`) +
      field('year', d.year, pick('year', 'year', salaryYears.map((year) => [year, String(year)]), examples.salary.input.year)) +
      field('family', d.family, pick('family', 'head_of_family', [[false, d.no], [true, d.yes]], examples.salary.input.head_of_family)) +
      field('children', d.children, `<input id="children" name="children" type="number" inputmode="numeric" min="0" max="20" step="1" value="${examples.salary.input.children}" required>`),
    jobs:
      field('job', d.jbJob, `<select id="job" name="job" data-optional><option value="">${esc(d.jbAll)}</option><optgroup label="${esc(d.jbPublic)}">${jobOptions('public')}</optgroup><optgroup label="${esc(d.jbPrivateJobs)}">${jobOptions('private')}</optgroup><optgroup label="${esc(d.jbUnpaid)}">${jobOptions('none')}</optgroup></select>`) +
      field('job-year', d.year, pick('job-year', 'year', jobYears.map((year) => [year, String(year)]), examples.jobs.input.year)),
    paycheck:
      field('paycheck-pay', d.pcPay, `<input id="paycheck-pay" name="pay" type="number" inputmode="decimal" min="0.1" max="100000" step="any" value="${examples.paycheck.input.pay}" required>`) +
      field('paycheck-per', d.pcPer, pickText('paycheck-per', 'per', (['month', 'hour'] as const).map((id) => [id, d.pcPers[id]]), 'month')) +
      field('paycheck-is', d.pcIs, pickText('paycheck-is', 'pay_is', (['gross', 'net'] as const).map((id) => [id, d.pcKinds[id]]), 'gross')) +
      field('paycheck-hours', d.pcHours, `<input id="paycheck-hours" name="hours" type="number" inputmode="decimal" min="1" max="84" step="any" value="${examples.paycheck.input.hours}" required>`) +
      field('paycheck-job', d.jbJob, `<select id="paycheck-job" name="job" data-optional><option value="">${esc(d.pcNoJob)}</option>${inFirms.map(({ id, name }) => `<option value="${id}"${id === examples.paycheck.input.job ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select>`) +
      field('paycheck-level', d.pcLevel, `<select id="paycheck-level" name="level" data-optional><option value="">${esc(d.pcAnyLevel)}</option>${levelOptions}</select>`) +
      field('paycheck-base', d.pcBase, '<input id="paycheck-base" name="base" type="number" inputmode="decimal" min="0.1" max="100000" step="any" data-optional>') +
      field('paycheck-year', d.year, pick('paycheck-year', 'year', jobYears.map((year) => [year, String(year)]), examples.paycheck.input.year)),
    holidays: field('holiday-date', d.date, `<input id="holiday-date" name="date" type="date" min="${holidaySpan.from}" max="${holidaySpan.to}" value="${examples.holidays.input.date}" required>`),
    bills:
      field('bill-kind', d.bill, pickText('bill-kind', 'kind', billKinds.map((id) => [id, d.billKinds[id]]), examples.bills.input.kind)) +
      field('bill-used', d.used, `<input id="bill-used" name="used" type="number" inputmode="decimal" min="0" max="100000" step="any" value="${examples.bills.input.used}" required>`) +
      field('bill-months', d.months, `<input id="bill-months" name="months" type="number" inputmode="numeric" min="1" max="12" step="1" value="${examples.bills.input.months}" required>`),
    car:
      field('car-cv', d.cv, `<input id="car-cv" name="cv" type="number" inputmode="numeric" min="1" max="100" step="1" value="${examples.car.input.cv}" required>`) +
      field('car-fuel', d.fuel, pickText('car-fuel', 'fuel', carFuels.map((id) => [id, d.carFuels[id]]), examples.car.input.fuel)) +
      field('car-plate', d.plate, pickText('car-plate', 'plate', (['even', 'odd'] as const).map((id) => [id, d.plates[id]]), examples.car.input.plate)) +
      field('car-first', d.firstRoad, `<input id="car-first" name="first_registered" type="date" data-optional min="1950-01-01" value="${examples.car.input.first_registered}">`),
    food:
      field('food-product', d.food, pickText('food-product', 'product', foodIds.map((id) => [id, d.foods[id]]), examples.food.input.product)) +
      field('food-paid', d.paidPrice, `<input id="food-paid" name="paid" type="number" inputmode="decimal" min="0.001" max="1000" step="any" data-optional value="${examples.food.input.paid}">`),
    fuel:
      field('fuel', d.fuel, `<select id="fuel" name="fuel">${fuels.map((id) => `<option value="${id}"${id === examples.fuel.input.fuel ? ' selected' : ''}>${esc(d.fuels[id])}</option>`).join('')}</select>`) +
      field('litres', d.litres, `<input id="litres" name="litres" type="number" inputmode="decimal" min="0.01" max="100000" step="any" value="${examples.fuel.input.litres}" required>`),
    paperwork: `<input type="hidden" name="language" value="${lang}">${field('procedure', d.procedure, `<select id="procedure" name="procedure">${procedures.map((id) => `<option value="${id}"${id === examples.paperwork.input.procedure ? ' selected' : ''}>${esc(d.papers[id])}</option>`).join('')}</select>`)}`,
    university:
      field('uni-bac', d.bac, pickText('uni-bac', 'bac', bacs.map((id) => [id, d.bacs[id]]), examples.university.input.bac)) +
      field('uni-programme', d.study, optional('uni-programme', 'programme', 'programmes', medicine[lang])) +
      field('uni-where', `${d.studyWhere} (${d.optional})`, optional('uni-where', 'where', 'towns', '')),
    school:
      field('school-who', d.whose, pickText('school-who', 'who', [['school', d.pupils], ['university', d.students]], examples.school.input.who)) +
      field('school-bac', d.bacPapers, `<select id="school-bac" name="bac" data-optional><option value="">${esc(d.noTimetable)}</option>${bacs.map((id) => `<option value="${id}">${esc(d.bacs[id])}</option>`).join('')}</select>`),
    student:
      field('student-year', d.studyYear, pickText('student-year', 'year_of_study', levels.map((id) => [id, d.studyYears[id]]), examples.student.input.year_of_study)) +
      field('student-income', d.familyIncome, `<input id="student-income" name="income" type="number" inputmode="decimal" data-optional min="0" max="1000000" step="any" value="${examples.student.input.income}">`) +
      field('student-students', d.studentsHome, `<input id="student-students" name="students" type="number" inputmode="numeric" min="1" max="20" value="${examples.student.input.students}" required>`) +
      field('student-siblings', d.siblingsHome, `<input id="student-siblings" name="siblings" type="number" inputmode="numeric" min="0" max="20" value="${examples.student.input.siblings}" required>`) +
      field('student-home', d.parentsHome, optional('student-home', 'home', 'towns', examples.student.input.home)) +
      field('student-study', d.studyPlace, optional('student-study', 'study', 'towns', examples.student.input.study)),
    banks:
      field('banks-service', d.bankService, pickText('banks-service', 'service', bankServices.map((id) => [id, d.bankServices[id]]), examples.banks.input.service)) +
      field('banks-bank', d.oneBank, '<input id="banks-bank" name="bank" maxlength="80" dir="auto" autocomplete="off" data-optional>'),
    plans:
      field('plans-kind', d.planKind, pickText('plans-kind', 'kind', planKinds.map((id) => [id, d.planKinds[id]]), examples.plans.input.kind)) +
      field('plans-gigabytes', d.needGb, `<input id="plans-gigabytes" name="gigabytes" type="number" inputmode="numeric" data-optional data-for="mobile" min="1" max="2000" value="${examples.plans.input.gigabytes}">`) +
      field('plans-mbps', d.needMbps, '<input id="plans-mbps" name="mbps" type="number" inputmode="numeric" data-optional data-for="home" min="1" max="1000" value="50">') +
      field('plans-operator', d.oneOperator, pickText('plans-operator', 'operator', [['', d.everyOperator], ...Object.entries(planOperators).map(([id, item]): [string, string] => [id, lang === 'ar' ? item.ar : item.name])], '').replace('<select ', '<select data-optional ')),
    visit:
      `<input type="hidden" name="language" value="${lang}">` +
      field('visit-arrival', d.hmArrival, `<input id="visit-arrival" name="arrival" type="date" value="${examples.visit.input.arrival}" required>`) +
      field('visit-departure', d.hmDeparture, `<input id="visit-departure" name="departure" type="date" value="${examples.visit.input.departure}" required>`) +
      field('visit-lives', d.hmLives, pickText('visit-lives', 'lives_in', countries.map((id) => [id, d.hmCountries[id]]), examples.visit.input.lives_in)) +
      field('visit-way', d.hmWay, pickText('visit-way', 'way', ways.map((id) => [id, d.hmWays[id]]), examples.visit.input.way)) +
      field('visit-car', d.hmCar, pick('visit-car', 'car', [[false, d.no], [true, d.yes]], examples.visit.input.car)) +
      field('visit-children', d.hmChildren, pickText('visit-children', 'children', childrenKinds.map((id) => [id, d.hmKinds[id]]), 'none')) +
      field('visit-pet', d.hmPet, pick('visit-pet', 'pet', [[false, d.no], [true, d.yes]], false)) +
      field('visit-phone', d.hmPhone, pick('visit-phone', 'new_phone', [[false, d.no], [true, d.yes]], false)) +
      field('visit-cash', d.hmCash, `<input id="visit-cash" name="cash" type="number" inputmode="decimal" data-optional min="1" max="10000000" value="${examples.visit.input.cash}">`) +
      field('visit-currency', d.hmCurrency, pickText('visit-currency', 'cash_currency', moneyIn.map((code) => [code, `${code} · ${names.of(code)}`]), 'EUR')) +
      field('visit-gifts', d.hmGifts, '<input id="visit-gifts" name="gifts_value" type="number" inputmode="numeric" data-optional min="0" max="10000000">') +
      field('visit-spent', d.hmSpent, '<input id="visit-spent" name="days_in_tunisia" type="number" inputmode="numeric" data-optional min="0" max="365">') +
      field('visit-passport', d.hmPassport, '<input id="visit-passport" name="passport_expiry" type="date" data-optional>'),
    farm:
      field('farm-place', d.place, text('place', 'towns', examples.farm.input.place, 'farm-place')) +
      field('farm-crop', d.fmCrop, `<select id="farm-crop" name="crop" data-optional><option value="">${esc(d.fmNone)}</option>${cropIds.map((id) => `<option value="${id}"${id === examples.farm.input.crop ? ' selected' : ''}>${esc(cropNames(lang)[id])}</option>`).join('')}</select>`) +
      field('farm-days', d.fmDays, pick('farm-days', 'days', [1, 2, 3, 4, 5].map((n) => [n, String(n)]), examples.farm.input.days)),
    customs:
      field('customs-topic', d.cusTopic, pickText('customs-topic', 'topic', customsTopics.map((id) => [id, d.cusTopics[id]]), examples.customs.input.topic)) +
      ([
        ['years_abroad', d.cusYears, 'gifts car household visit_car', 'number', 'min="0" max="80"'],
        ['days_in_tunisia', d.cusDays, 'gifts car household visit_car', 'number', 'min="0" max="366"'],
        ['age', d.cusAge, 'car household', 'number', 'min="0" max="120"'],
        ['value', d.cusValue, 'gifts household cash', 'number', 'min="0" max="10000000"'],
        ['last_entry', d.cusLast, 'car household', 'date', ''],
        ['first_registration', d.cusFirst, 'car', 'date', ''],
        ['arrival', d.cusArrival, 'car visit_car', 'date', ''],
      ] as const).map(([name, label, about, type, more]) => {
        const shown = (examples.customs.input as Record<string, unknown>)[name];
        return field(`customs-${name}`, label, `<input id="customs-${name}" name="${name}" type="${type}" data-optional data-for="${about}" ${more}${shown === undefined ? '' : ` value="${shown}"`}>`);
      }).join('') +
      field('customs-engine', d.cusEngine, pickText('customs-engine', 'engine', engines.map((id) => [id, d.cusEngines[id]]), examples.customs.input.engine).replace('<select ', '<select data-for="car" ')) +
      field('customs-cc', d.cusCc, `<input id="customs-cc" name="cc" type="number" inputmode="numeric" data-optional data-for="car" min="50" max="10000" value="${examples.customs.input.cc}">`),
    newyear:
      `<input type="hidden" name="language" value="${lang}">` +
      field('newyear-who', d.nyWho, pickText('newyear-who', 'who', people.map((id) => [id, d.nyPeople[id]]), examples.newyear.input.who)) +
      ([
        ['gross_monthly', d.nyGross, 'employee solar', 1500], ['pension_monthly', d.nyPension, 'retired', 1200], ['home_price', d.nyPrice, 'home_buyer', 200000],
        ['home_size', d.nySize, 'home_buyer', 110], ['solar_cost', d.nySolar, 'solar', 9000], ['battery_cost', d.nyBattery, 'solar', ''],
      ] as const).map(([name, label, about, value]) => field(`newyear-${name}`, label, `<input id="newyear-${name}" name="${name}" type="number" inputmode="numeric" data-optional data-for="${about}" min="1" max="${name === 'home_size' ? 100000 : 100000000}" value="${value}">`)).join(''),
    opening:
      field('opening-kind', d.buKind, `<select id="opening-kind" name="kind" data-optional><option value="">${esc(d.opAny)}</option>${kindIds.map((id) => `<option value="${id}"${id === examples.opening.input.kind ? ' selected' : ''}>${esc(kindNames(lang)[id])}</option>`).join('')}</select>`) +
      field('opening-place', d.opPlace, optional('opening-place', 'place', 'towns', examples.opening.input.place)),
    business:
      field('business-kind', d.buKind, `<select id="business-kind" name="kind" data-optional><option value="">${esc(d.buAll)}</option>${kindIds.map((id) => `<option value="${id}"${id === examples.business.input.kind ? ' selected' : ''}>${esc(kindNames(lang)[id])}</option>`).join('')}</select>`) +
      field('business-governorate', d.buArea, `<select id="business-governorate" name="governorate" data-optional><option value="">${esc(d.buTunisia)}</option>${governorates.map(({ fr, ar }) => `<option value="${esc(fr)}">${esc(lang === 'ar' ? ar : fr)}</option>`).join('')}</select>`) +
      field('business-order', d.buOrder, pickText('business-order', 'order', (['most', 'least'] as const).map((id) => [id, d.buOrders[id]]), examples.business.input.order)),
    places:
      field('search', d.search, text('search', 'cities', examples.places.input.search)) +
      field('place-to', d.distanceTo, `<input id="place-to" name="to" list="cities" minlength="2" maxlength="80" dir="auto" autocomplete="off" data-optional>`),
  };
  const options = (list: string[]) => [...new Set(list)].map((name) => `<option value="${esc(name)}">`).join('');
  return `<section class="section demo wrap" id="demo" aria-labelledby="demo-title">
  <div><h2 id="demo-title">${esc(d.title)}</h2><p class="intro">${esc(d.intro)}</p></div>
  <div class="chat"><div class="chat-head"><div class="tabs" role="tablist" aria-labelledby="demo-title">${toolIds.map((id, i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${!i}"${i ? ' tabindex="-1"' : ''}>${esc(t.tools.list[id].name)}</button>`).join('')}</div></div>
  ${toolIds.map((id, i) => {
    const { input, answer } = example(id, lang);
    const recorded = id === 'day' || id === 'ramadan' || id === 'tv' || id === 'cheap' || id === 'check' || id === 'events' || id === 'changed' || id === 'trip' || id === 'pharmacy' || id === 'cuts' || id === 'history' || id === 'strikes' || id === 'jobs' || id === 'paycheck' || id === 'complain' || id === 'rumour' || id === 'visit' || id === 'farm' || id === 'opening' || id === 'newyear' || id === 'business' || id === 'food' || id === 'university' || id === 'school' || id === 'student' || id === 'banks' || id === 'plans' || id === 'customs' || id === 'places' || id === 'louage' || id === 'metro' || id === 'coaches' || id === 'bills' || id === 'car' ? examples[id].recorded : examples.recorded;
    return `<form class="turn" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" data-tool="${id}" data-name="${toolNames[id]}"${i ? ' hidden' : ''}>
    <button type="submit" class="run">${again}<span>${esc(d.check)}</span></button>
    <p class="q">${ask(id, input, lang, t)}</p>
    <details class="edit"><summary>${esc(d.edit)}${down}</summary><div class="fields">${forms[id]}</div></details>
    <details class="call"><summary><code>${toolNames[id]}</code>${down}</summary><pre dir="ltr">${callText(input)}</pre></details>
    <p class="problem" role="status" hidden></p>
    <div class="answer" aria-live="polite">${draw(id, answer, lang, t)}</div>
    <p class="src"><span class="state">${esc(d.saved)}</span><a href="${esc(answer.source.url)}">${esc(t.tools.list[id].source)}</a><time datetime="${recorded}">${esc(day(lang, recorded, { day: 'numeric', month: 'short', year: 'numeric' }))}</time></p>
    <p class="note">${esc(d.notes[id])}</p></form>`;
  }).join('\n  ')}</div>
  <datalist id="towns">${options(towns.map((place) => (lang === 'ar' ? place.ar : place.name)))}</datalist>
  <datalist id="cities">${options(governorates.flatMap((governorate) => [governorate, ...governorate.cities]).map((item) => (lang === 'ar' ? item.ar : item.fr)))}</datalist>
  <datalist id="louage-towns">${options(louageTowns.map(([fr, ar]) => (lang === 'ar' ? ar : fr)))}</datalist>
  <datalist id="metro-stops">${options(stopNames.map(([fr, ar]) => (lang === 'ar' ? ar : fr)))}</datalist>
  <datalist id="metro-lines">${options(allLines.map(({ kind, line, line_ar }) => (kind === 'metro' ? `metro ${line}` : lang === 'ar' ? line_ar : line)))}</datalist>
  <datalist id="coach-towns">${options(coachTowns.map(([fr, ar]) => (lang === 'ar' ? ar : fr)))}</datalist>
  <datalist id="programmes">${options(Object.values(programmes).map(([fr, en, ar]) => ({ fr, en, ar })[lang]))}</datalist>
  <datalist id="stations">${options(timetable.stations.map((station) => (lang === 'ar' ? station.ar : station.fr)))}</datalist>
  <script type="application/json" id="words">${JSON.stringify({ lang, t: { demo: t.demo, sky: t.sky } }).replace(/</g, '\\u003c')}</script>
</section>`;
}

function home(view: View) {
  const { lang, t } = view;
  const main = questions['weather-umbrella'];
  const stations = new Set(timetable.stations.map((station) => station.id)).size;
  const metrics = [[toolIds.length, t.metrics.lookups], [stations, t.metrics.stations], [rateInput.shape.currency.options.length, t.metrics.currencies]];
  return shell(view, '', t.title, `
<section class="hero wrap"><div class="pitch"><h1>${esc(t.h1[0])} <span>${esc(t.h1[1])}</span></h1><p class="lead">${esc(t.intro)}</p>
  <ul class="facts">${t.facts.map((fact) => `<li>${check}${esc(fact)}</li>`).join('')}</ul>
  <p class="metrics">${metrics.map(([count, label]) => `<span><b>${count}</b> ${esc(label)}</span>`).join('')}</p></div>
  ${setupBox(view)}</section>
${iftarBanner(lang, base(lang))}
${demo(view)}
<section class="section wrap" id="tools"><h2>${esc(t.tools.title)}</h2><p class="intro">${esc(t.tools.intro)}</p>
  <ul class="rows">${toolIds.map((id) => {
    const tool = t.tools.list[id];
    return `<li><a href="${base(lang)}docs/${id}/"><code dir="ltr">${toolNames[id]}</code></a><span>${esc(tool.short)}</span><small><b data-kind="${id}">${esc(tool.status)}</b> ${esc(tool.covers)}</small></li>`;
  }).join('')}</ul></section>
<section class="section wrap" id="derja"><h2>${esc(t.derja.title)}</h2><p class="intro">${esc(t.derja.intro)}</p>
  <ul class="rows forms">${(['derja', 'arabizi', 'msa', 'fr', 'en'] as const).map((form) => `<li><small>${esc(t.derja.forms[form])}</small>${say('span', main[form])}</li>`).join('')}</ul>
  <dl class="columns"><div>${say('dt', main.derja)}<dd>${esc(t.derja.trap)}</dd></div>${t.derja.traps.map(([id, why]) => {
    const item = questions[id as keyof typeof questions];
    return `<div>${say('dt', lang === 'ar' ? item.derja : item.arabizi)}<dd>${esc(why)}</dd></div>`;
  }).join('')}</dl>
  <p class="after">${esc(t.derja.status)} <a href="${repo}/tree/main/bench">${esc(t.derja.link)}</a></p></section>
<section class="section wrap" id="faq"><h2>${esc(t.faq.title)}</h2><dl class="columns">${t.faq.list.map(([question, answer]) => `<div><dt>${esc(question)}</dt><dd>${esc(answer)}</dd></div>`).join('')}</dl></section>`);
}

function docsPage(view: View, page: string, title: string, lead: string, parts: [id: string, title: string, html: string][]) {
  const { lang, t } = view;
  const link = (id: string, label: string) => `<a href="${base(lang)}${id}"${id === page ? ' aria-current="page"' : ''}>${esc(label)}</a>`;
  return shell(view, page, `${title} · TunisiaData`, `<div class="docs">
  <nav class="side" aria-label="${esc(t.nav.docs)}"><p>${esc(t.docs.start)}</p>${link('docs/', t.docs.setup)}<p>${esc(t.nav.tools)}</p>${toolIds.map((id) => link(`docs/${id}/`, t.tools.list[id].name)).join('')}</nav>
  <article><p class="eyebrow">${esc(page === 'docs/' ? t.docs.start : t.nav.tools)}</p><h1>${esc(title)}</h1><p class="lead">${esc(lead)}</p>
  ${parts.map(([id, heading, html]) => `<section><h2 id="${id}">${esc(heading)}</h2>${html}</section>`).join('\n  ')}</article>
  <nav class="onpage" aria-label="${esc(t.docs.onPage)}"><p>${esc(t.docs.onPage)}</p>${parts.map(([id, heading]) => `<a href="#${id}">${esc(heading)}</a>`).join('')}</nav></div>`);
}

function docsSetup(view: View) {
  const { t, origin } = view;
  return docsPage(view, 'docs/', t.docs.title, t.docs.intro, [
    ...apps(`${origin}/mcp`, t).map((app): [string, string, string] => [app.id, app.name, `<p>${esc(app.step)}</p>${codeBox(app.code, t)}<p class="small">${esc(app.tested ? t.setup.tested : t.setup.untested)}${app.guide ? ` · <a href="${app.guide}">${esc(t.setup.guide)}<span class="sr">: ${esc(app.name)}</span></a>` : ''}</p>`]),
    ['check', t.docs.check, `<p>${esc(t.docs.checkText)}</p>${say('p', t.setup.question, ' class="said"')}`],
    ['trouble', t.docs.trouble, `<p>${esc(t.docs.troubleText)}</p>`],
    ['own', t.docs.own, `<p>${esc(t.docs.ownText)} <a href="${repo}#run-it-on-your-computer">${esc(t.docs.repo)}</a></p>`],
    ['learn', t.docs.learn, `<p>${esc(t.docs.learnText)} <a href="${repo}/blob/main/docs/HOW-IT-WORKS.md">${esc(t.docs.guide)}</a></p>`],
  ]);
}

/** Every code, by governorate and city, for people who would rather browse than ask. */
function directory({ lang, t }: View) {
  const name = (item: { fr: string; ar: string }) => esc(lang === 'ar' ? item.ar : item.fr);
  const digits = (code: string, main: string | null) => `<bdi dir="ltr">${code === main ? `<b>${code}</b>` : code}</bdi>`;
  return `<p>${esc(t.docs.allCodesText)}</p>${governorates.map((governorate) => `<details class="codes"><summary><span>${name(governorate)}</span><bdi dir="ltr">${governorate.main}</bdi>${down}</summary>
  ${placeFacts(about(governorate), lang, t)}${governorate.cities.map((city) => `<table class="postal"><caption>${name(city)} <small><bdi dir="ltr">${number(lang, city.population_2024, 0)}</bdi> ${esc(t.docs.people)} · <bdi dir="ltr">${number(lang, Math.round(city.area_km2), 0)} km²</bdi> · ${mapLink(city, t)}</small></caption><thead class="sr"><tr><th scope="col">${esc(t.demo.code)}</th><th scope="col">${esc(t.demo.areas)}</th></tr></thead><tbody>${Object.entries(city.codes).map(([code, places]) => `<tr><td>${digits(code, city.main)}</td><td><bdi>${esc(places.join(', '))}</bdi></td></tr>`).join('') || `<tr><td colspan="2">${esc(t.demo.noCode)}</td></tr>`}<tr><td colspan="2"><small>${esc(t.demo.imadas)}: ${esc(city.imadas.map(([fr, ar]) => (lang === 'ar' ? ar : fr)).join(lang === 'ar' ? '، ' : ', '))}</small></td></tr></tbody></table>`).join('')}</details>`).join('')}`;
}

/** Every line of every official list, for people who would rather browse than ask. */
function allFares({ lang, t }: View) {
  const names = (list: string[]) => list.map((name) => governorates.find(({ fr }) => fr === name)!).map(({ fr, ar }) => esc(lang === 'ar' ? ar : fr)).join(lang === 'ar' ? '، ' : ', ');
  const end = (item: Record<string, unknown>, what: 'from' | 'to') => esc(lang === 'ar' ? item[`${what}_ar`] : item[what]);
  return `<p>${esc(t.docs.allFaresText)}</p>${byList.map(({ governorates: list, url, rows }) => `<details class="codes"><summary><span>${names(list)}</span><small>${rows.length} ${esc(t.docs.lines)}</small>${down}</summary><p class="small"><a href="${esc(url)}">${esc(t.docs.list)}</a></p>
  ${fares(rows.map((item) => ({ name: `${end(item, 'from')} – ${end(item, 'to')}`, item, official: [item.official_2020], now: [item.estimated_now] })), lang, t)}</details>`).join('')}`;
}

/** Every city line of the posters, by the station where it starts. */
function cityDirectory({ lang, t }: View) {
  const rail = allLines.filter(({ kind }) => kind !== 'bus');
  const stations = Map.groupBy(allLines.filter(({ kind }) => kind === 'bus'), ({ centre_end, centre_end_ar }) => (lang === 'ar' ? centre_end_ar : centre_end) ?? '');
  // The big stations first. The lines that start alone somewhere go together at the end.
  const big = [...stations].filter(([name, list]) => name && list.length > 2).sort(([, a], [, b]) => b.length - a.length);
  const rest = [...stations].filter(([name, list]) => !(name && list.length > 2)).flatMap(([, list]) => list);
  const group = (name: string, list: typeof allLines) => `<details class="codes"><summary><span>${esc(name)}</span><small>${list.length} ${esc(t.docs.lines)}</small>${down}</summary>
  ${cityLines(list, lang, t)}<details class="stops"><summary>${esc(t.demo.allStops)}${down}</summary>${list.map((item) => `<p class="small"><b><bdi dir="ltr">${esc(lang === 'ar' ? item.line_ar : item.line)}</bdi></b> ${item.stops.length ? esc(item.stops.map(([fr, ar]) => (lang === 'ar' ? ar : fr)).join(lang === 'ar' ? '، ' : ', ')) : esc(t.docs.noStops)}</p>`).join('')}</details></details>`;
  return `<p>${esc(t.docs.allLinesText)}</p>${group(t.tools.list.metro.name.split(/ ?[&,]| et | و(?=الحافلات)/)[0]! + (lang === 'ar' ? '' : ', TGM'), rail)}${big.map(([name, list]) => group(name, list)).join('')}${group(t.docs.startUnknown, rest)}`;
}

/** Every SNTRI departure, by the town where it starts. */
function coachDirectory({ lang, t }: View) {
  return `<p>${esc(t.docs.allCoachesText)}</p>${[...Map.groupBy(allCoaches, (item) => (lang === 'ar' ? item.from_ar : item.from))].map(([name, list]) => `<details class="codes"><summary><span>${esc(name)}</span><small>${list.length}</small>${down}</summary><table class="rides"><thead><tr>${[t.demo.departs, t.demo.to, t.demo.arrives, t.demo.line].map((head) => `<th scope="col">${esc(head)}</th>`).join('')}</tr></thead><tbody>${list.map((item) => `<tr><td><bdi dir="ltr">${item.departs}</bdi></td><td>${esc(lang === 'ar' ? item.to_ar : item.to)}</td><td><bdi dir="ltr">${item.arrives}</bdi></td><td><bdi dir="ltr">${esc(item.line)}</bdi></td></tr>`).join('')}</tbody></table></details>`).join('')}`;
}

function docsTool(view: View, id: ToolId) {
  const { t, lang } = view;
  const tool = t.tools.list[id];
  const { input, answer } = example(id, lang);
  // What is required comes from the tool itself, so the page cannot drift from it.
  const required = new Set(z.toJSONSchema(inputs[id], { io: 'input' }).required ?? []);
  return docsPage(view, `docs/${id}/`, tool.name, tool.about, [
    ['asks', t.docs.asks, tool.asks.map((text) => say('p', text, ' class="said"')).join('')],
    ...(id === 'places' ? [['governorates', t.docs.compare, `<p>${esc(t.docs.compareText)}</p>${compare(governorates.map(about), lang, t)}`], ['all', t.docs.allCodes, directory(view)]] as [string, string, string][] : []),
    ...(id === 'louage' ? [['all', t.docs.allFares, allFares(view)]] as [string, string, string][] : []),
    ...(id === 'metro' ? [['all', t.docs.allLines, cityDirectory(view)]] as [string, string, string][] : []),
    ...(id === 'coaches' ? [['all', t.docs.allCoaches, coachDirectory(view)]] as [string, string, string][] : []),
    ['inputs', t.docs.inputs, `<table class="inputs"><thead><tr><th scope="col">${esc(t.docs.input)}</th><th scope="col">${esc(t.docs.meaning)}</th><th scope="col">${esc(t.docs.needed)}</th></tr></thead><tbody>${tool.inputs.map(([name, meaning]) => `<tr><td><code>${name.replaceAll('_', '_<wbr>')}</code></td><td>${esc(meaning)}</td><td>${esc(required.has(name) ? t.docs.required : t.docs.optional)}</td></tr>`).join('')}</tbody></table>`],
    ['example', t.docs.example, `<p>${esc(t.docs.exampleText)}</p><div class="chat"><div class="turn"><p class="q">${ask(id, input, lang, t)}</p><details class="call" open><summary><code>${toolNames[id]}</code>${down}</summary><pre dir="ltr" tabindex="0">${callText(input)}</pre></details><div class="answer">${draw(id, answer, lang, t)}</div><details class="call"><summary><code>JSON</code>${down}</summary><pre dir="ltr" tabindex="0">${callText(answer)}</pre></details></div></div>`],
    ['limits', t.docs.limits, `<ul>${tool.limits.map((limit) => `<li>${esc(limit)}</li>`).join('')}</ul>`],
    ['source', t.docs.source, `<p><a href="${esc(answer.source.url)}">${esc(tool.source)}</a>. ${esc(tool.kind)}.</p>`],
  ]);
}

/** The page at a path, the path to redirect to, or a 404 page. */
export function site(pathname: string, origin: string): { status: 200 | 404; html: string } | { redirect: string } {
  const [, code, rest = ''] = /^\/(?:(fr|ar)(?=\/|$)\/?)?(.*)$/.exec(pathname) ?? [];
  const lang = (code ?? 'en') as Lang;
  const view = { lang, t: strings[lang], origin };
  const page = rest && !rest.endsWith('/') ? `${rest}/` : rest;
  if (pages.includes(page)) {
    const right = base(lang) + page;
    if (pathname !== right) return { redirect: right };
    const html = page === '' ? home(view) : page === 'iftar/' ? shell(view, page, `${iftarWords[lang].page} · TunisiaData`, iftarBody(lang)) : page === 'docs/' ? docsSetup(view) : docsTool(view, page.split('/')[1] as ToolId);
    return { status: 200, html };
  }
  const { missing, footer } = view.t;
  return { status: 404, html: shell(view, rest, missing.title, `<div class="wrap missing"><h1>${esc(missing.title)}</h1><p>${esc(missing.text)}</p><a href="${base(lang)}">${esc(footer.home)}</a></div>`) };
}
/** Every page address, for the sitemap and the preview. */
export const addresses = langs.flatMap((lang) => pages.map((page) => base(lang) + page));
