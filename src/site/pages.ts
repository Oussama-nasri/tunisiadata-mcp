import * as z from 'zod';
import { callText, day, draw, esc } from '../../public/render.js';
import { places } from '../places.ts';
import { timetable } from '../timetable.ts';
import { input as rateInput } from '../tools/exchange-rate.ts';
import { input as trainInput } from '../tools/trains.ts';
import { input as weatherInput } from '../tools/weather.ts';
import { door } from './door.ts';
import examples from './examples.json' with { type: 'json' };
import questions from './questions.json' with { type: 'json' };
import { langNames, langs, strings, toolIds, toolNames, type Lang, type Strings, type ToolId } from './strings.ts';

const repo = 'https://github.com/Oussama-nasri/tunisiadata-mcp';
const inputs = { rates: rateInput, weather: weatherInput, trains: trainInput };
const pages = ['', 'docs/', ...toolIds.map((id) => `docs/${id}/`)];

interface View { lang: Lang; t: Strings; origin: string }
const base = (lang: Lang) => (lang === 'en' ? '/' : `/${lang}/`);

/** Which script a line is in decides its direction, not the language of the page. */
const say = (tag: string, text: string, more = '') => `<${tag} dir="auto"${more}>${esc(text)}</${tag}>`;

function shell({ lang, t, origin }: View, page: string, title: string, body: string) {
  const known = pages.includes(page);
  const here = known ? page : '';
  const home = base(lang);
  const nav = [[`${home}#setup`, t.nav.setup], [`${home}#demo`, t.nav.demo], [`${home}#tools`, t.nav.tools], [`${home}#derja`, t.nav.derja], [`${home}docs/`, t.nav.docs]];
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
<link rel="stylesheet" href="/site.css">
<script type="module" src="/site.js"></script>
</head>
<body>
<a class="skip" href="#main">${esc(t.skip)}</a>
<header class="top"><div class="wrap">
  <a class="brand" href="${home}"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 32V15a12 12 0 0 1 24 0v17z"/><path class="seam" d="M16 3v29"/></svg><bdi>TunisiaData</bdi></a>
  <nav class="menu">${nav.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join('')}</nav>
  <nav class="langs">${langs.map((other) => `<a href="${base(other)}${here}" lang="${other}" hreflang="${other}"${other === lang ? ' aria-current="true"' : ''}>${langNames[other]}</a>`).join('')}</nav>
</div></header>
<main id="main">${body}</main>
<footer><div class="wrap">
  <div><b><bdi>TunisiaData</bdi></b><p>${esc(t.footer.about)}</p><p>${esc(t.footer.independent)}</p></div>
  <div><b>${esc(t.footer.data)}</b><ul>
    <li><a href="https://frankfurter.dev/providers/bct/"><bdi>Banque Centrale de Tunisie, Frankfurter</bdi></a></li>
    <li><a href="https://open-meteo.com/"><bdi>Weather data by Open-Meteo.com</bdi></a> <bdi>(CC BY 4.0)</bdi></li>
    <li><a href="https://github.com/mohamedelhafi/thniya"><bdi>SNCFT, Thniya</bdi></a> <bdi>(ODbL)</bdi></li></ul></div>
  <div><b>${esc(t.docs.title)}</b><ul><li><a href="${home}docs/">${esc(t.nav.docs)}</a></li><li><a href="${repo}">${esc(t.footer.code)}</a></li></ul><p>${esc(t.footer.licence)}</p></div>
</div></footer>
</body>
</html>`;
}

function apps(url: string, t: Strings) {
  const { steps } = t.setup;
  return [
    { id: 'claude', name: 'Claude', step: steps.claude, code: url, guide: 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp' },
    { id: 'claude-code', name: 'Claude Code', step: steps.command, code: `claude mcp add --transport http tunisiadata ${url}`, guide: 'https://code.claude.com/docs/en/mcp' },
    { id: 'chatgpt', name: 'ChatGPT', step: steps.chatgpt, code: url, guide: 'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt' },
    { id: 'codex', name: 'Codex', step: steps.command, code: `codex mcp add tunisiadata --url ${url}`, guide: 'https://learn.chatgpt.com/docs/extend/mcp?surface=cli' },
    { id: 'vscode', name: 'VS Code', step: steps.vscode, code: url, guide: 'https://code.visualstudio.com/docs/agent-customization/mcp-servers' },
    { id: 'cursor', name: 'Grok Build (Cursor)', step: steps.cursor, code: JSON.stringify({ mcpServers: { tunisiadata: { url } } }, null, 2), guide: 'https://docs.grok.com/build/agents-window/mcp' },
    { id: 'other', name: t.setup.other, step: steps.other, code: url, guide: '' },
  ];
}
const codeBox = (code: string, t: Strings) =>
  `<div class="code"><pre dir="ltr" tabindex="0"><code>${esc(code)}</code></pre><button type="button" class="copy" data-done="${esc(t.setup.copied)}" data-select="${esc(t.setup.select)}">${esc(t.setup.copy)}</button></div>`;

function setupBox({ t, origin }: View) {
  const list = apps(`${origin}/mcp`, t);
  return `<section class="setup" id="setup" aria-labelledby="setup-title">
  <h2 id="setup-title">${esc(t.setup.title)}</h2>
  <label for="app">${esc(t.setup.pick)}</label>
  <select id="app">${list.map((app) => `<option value="${app.id}">${esc(app.name)}</option>`).join('')}</select>
  ${list.map((app, i) => `<div class="app" data-app="${app.id}"${i ? ' hidden' : ''}><p>${esc(app.step)}</p>${codeBox(app.code, t)}${app.guide ? `<a href="${app.guide}">${esc(t.setup.guide)}</a>` : ''}</div>`).join('\n  ')}
  <p class="ask">${esc(t.setup.ask)} ${say('q', t.setup.question)}</p>
</section>`;
}

function demo({ lang, t }: View) {
  const d = t.demo;
  const field = (id: string, label: string, control: string) => `<div class="field"><label for="${id}">${esc(label)}</label>${control}</div>`;
  const currencies = [...new Set(['EUR', 'USD', 'LYD', 'DZD', 'GBP', 'SAR', ...rateInput.shape.currency.options])];
  const names = new Intl.DisplayNames([lang], { type: 'currency' });
  const span = timetable.lines[0]!;
  const forms: Record<ToolId, string> = {
    rates:
      field('amount', d.amount, `<input id="amount" name="amount" type="number" inputmode="decimal" min="0.001" max="1000000000" step="any" value="${examples.rates.input.amount}" required>`) +
      field('currency', d.currency, `<select id="currency" name="currency">${currencies.map((code) => `<option value="${code}">${code} · ${esc(names.of(code) ?? code)}</option>`).join('')}</select>`) +
      field('direction', d.direction, `<select id="direction" name="direction"><option value="to_tnd">${esc(d.toTnd)}</option><option value="from_tnd">${esc(d.fromTnd)}</option></select>`),
    weather: field('place', d.place, `<input id="place" name="place" list="towns" value="${examples.weather.input.place}" minlength="2" maxlength="80" dir="auto" autocomplete="off" required>`),
    trains:
      field('from', d.from, `<input id="from" name="from" list="stations" value="${examples.trains.input.from}" minlength="2" maxlength="80" dir="auto" autocomplete="off" required>`) +
      field('to', d.to, `<input id="to" name="to" list="stations" value="${examples.trains.input.to}" minlength="2" maxlength="80" dir="auto" autocomplete="off" required>`) +
      field('date', d.date, `<input id="date" name="date" type="date" min="${span.valid_from}" max="${span.valid_to}" value="${examples.trains.input.date}" required>`),
  };
  const notes: Record<ToolId, string> = { rates: d.rateNote, weather: d.weatherNote, trains: d.trainNote };
  const options = (list: string[]) => [...new Set(list)].map((name) => `<option value="${esc(name)}">`).join('');
  return `<section class="demo" id="demo" aria-labelledby="demo-title"><div class="wrap">
  <h2 id="demo-title">${esc(d.title)}</h2><p class="lead">${esc(d.intro)}</p>
  <div class="tabs" role="tablist" aria-labelledby="demo-title">${toolIds.map((id, i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${!i}"${i ? ' tabindex="-1"' : ''}>${esc(t.tools.list[id].name)}</button>`).join('')}</div>
  ${toolIds.map((id, i) => `<div class="panel" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" data-tool="${id}" data-name="${toolNames[id]}"${i ? ' hidden' : ''}>
    <div><form>${forms[id]}<button type="submit">${esc(d.check)}</button></form>
    <p class="sends">${esc(d.sends)}</p><pre class="call" dir="ltr">${callText(toolNames[id], examples[id].input)}</pre></div>
    <div class="answer" aria-live="polite"><p class="state">${esc(d.saved)} ${esc(day(lang, examples.recorded))}</p><p class="problem" hidden></p>
    <div class="result">${draw(id, examples[id].answer, lang, t)}</div>
    <p class="note">${esc(notes[id])}<br>${esc(d.source)}: <a href="${esc(examples[id].answer.source.url)}">${esc(t.tools.list[id].source)}</a></p></div>
  </div>`).join('\n  ')}
  <datalist id="towns">${options(places.map((place) => (lang === 'ar' ? place.ar : place.name)))}</datalist>
  <datalist id="stations">${options(timetable.stations.map((station) => (lang === 'ar' ? station.ar : station.fr)))}</datalist>
  <script type="application/json" id="words">${JSON.stringify({ lang, t: { demo: t.demo, sky: t.sky } }).replace(/</g, '\\u003c')}</script>
</div></section>`;
}

function home(view: View) {
  const { lang, t } = view;
  const main = questions['weather-umbrella'];
  return shell(view, '', t.title, `
<section class="hero"><div class="wrap">
  <div class="words"><h1>${esc(t.h1)}</h1><p>${esc(t.intro)}</p><ul>${t.facts.map((fact) => `<li>${esc(fact)}</li>`).join('')}</ul></div>
  <div class="arch">${door}${setupBox(view)}</div>
</div></section>
${demo(view)}
<section class="tools" id="tools"><div class="wrap"><h2>${esc(t.tools.title)}</h2><p class="lead">${esc(t.tools.intro)}</p>
  ${toolIds.map((id) => {
    const tool = t.tools.list[id];
    return `<article><h3>${esc(tool.name)}</h3><div><p class="big">${esc(tool.short)}</p><p>${say('q', tool.asks[0]!)}</p></div><div><p>${esc(tool.source)}<br>${esc(tool.kind)}</p><p>${esc(tool.limits[0]!)}</p><a href="${base(lang)}docs/${id}/">${esc(t.tools.more)}<span class="sr">: ${esc(tool.name)}</span></a></div></article>`;
  }).join('\n  ')}
</div></section>
<section class="derja" id="derja"><div class="wrap"><h2>${esc(t.derja.title)}</h2><p class="lead">${esc(t.derja.intro)}</p>
  <div class="cols"><div><dl>${(['derja', 'arabizi', 'msa', 'fr', 'en'] as const).map((form) => `<div><dt>${esc(t.derja.forms[form])}</dt>${say('dd', main[form])}</div>`).join('')}</dl><p class="trap">${esc(t.derja.trap)}</p></div>
  <div>${t.derja.traps.map(([id, why]) => {
    const item = questions[id as keyof typeof questions];
    return `<div class="other">${say('p', lang === 'ar' ? item.derja : item.arabizi, ' class="big"')}<p>${esc(why)}</p></div>`;
  }).join('')}<p><b>${esc(t.derja.status)}</b></p><a class="button" href="${repo}/tree/main/bench">${esc(t.derja.link)}</a></div></div>
</div></section>
<section class="faq" id="faq"><div class="wrap"><h2>${esc(t.faq.title)}</h2><div>${t.faq.list.map(([question, answer]) => `<details><summary>${esc(question)}</summary><p>${esc(answer)}</p></details>`).join('')}</div></div></section>`);
}

function docsPage(view: View, page: string, title: string, body: string) {
  const { lang, t } = view;
  const root = `${base(lang)}docs/`;
  const links = [['docs/', t.docs.back, root], ...toolIds.map((id) => [`docs/${id}/`, t.tools.list[id].name, `${root}${id}/`])];
  return shell(view, page, `${title} · TunisiaData`, `<div class="wrap docs">
  <nav aria-label="${esc(t.nav.docs)}">${links.map(([id, label, href]) => `<a href="${href}"${id === page ? ' aria-current="page"' : ''}>${esc(label!)}</a>`).join('')}</nav>
  <article><h1>${esc(title)}</h1>${body}</article></div>`);
}

function docsSetup(view: View) {
  const { t, origin } = view;
  return docsPage(view, 'docs/', t.docs.title, `<p class="lead">${esc(t.docs.intro)}</p>
  ${apps(`${origin}/mcp`, t).map((app) => `<h2 id="${app.id}">${esc(app.name)}</h2><p>${esc(app.step)}</p>${codeBox(app.code, t)}${app.guide ? `<p><a href="${app.guide}">${esc(t.setup.guide)}<span class="sr">: ${esc(app.name)}</span></a></p>` : ''}`).join('\n  ')}
  <p>${esc(t.setup.note)}</p>
  <h2 id="check">${esc(t.docs.check)}</h2><p>${esc(t.docs.checkText)}</p>${say('blockquote', t.setup.question)}
  <h2 id="trouble">${esc(t.docs.trouble)}</h2><p>${esc(t.docs.troubleText)}</p>
  <h2 id="own">${esc(t.docs.own)}</h2><p>${esc(t.docs.ownText)} <a href="${repo}#run-it-on-your-computer">${esc(t.docs.repo)}</a></p>
  <h2 id="learn">${esc(t.docs.learn)}</h2><p>${esc(t.docs.learnText)} <a href="${repo}/blob/main/docs/HOW-IT-WORKS.md">${esc(t.docs.guide)}</a></p>`);
}

function docsTool(view: View, id: ToolId) {
  const { t, lang } = view;
  const tool = t.tools.list[id];
  // What is required comes from the tool itself, so the page cannot drift from it.
  const required = new Set(z.toJSONSchema(inputs[id], { io: 'input' }).required ?? []);
  return docsPage(view, `docs/${id}/`, tool.name, `<p class="lead">${esc(tool.about)}</p><p><code dir="ltr">${toolNames[id]}</code></p>
  <h2>${esc(t.docs.asks)}</h2>${tool.asks.map((ask) => say('blockquote', ask)).join('')}
  <h2>${esc(t.docs.inputs)}</h2><table class="inputs"><thead><tr><th scope="col">${esc(t.docs.input)}</th><th scope="col">${esc(t.docs.meaning)}</th><th scope="col">${esc(t.docs.needed)}</th></tr></thead><tbody>${tool.inputs.map(([name, meaning]) => `<tr><td><code>${name}</code></td><td>${esc(meaning)}</td><td>${esc(required.has(name) ? t.docs.required : t.docs.optional)}</td></tr>`).join('')}</tbody></table>
  <h2>${esc(t.docs.example)}</h2><p>${esc(t.docs.exampleText)}</p><pre dir="ltr" tabindex="0">${callText(toolNames[id], examples[id].input)}</pre><div class="answer"><div class="result">${draw(id, examples[id].answer, lang, t)}</div></div>
  <details><summary>JSON</summary><pre dir="ltr" tabindex="0">${esc(JSON.stringify(examples[id].answer, null, 2))}</pre></details>
  <h2>${esc(t.docs.limits)}</h2><ul>${tool.limits.map((limit) => `<li>${esc(limit)}</li>`).join('')}</ul>
  <h2>${esc(t.docs.source)}</h2><p><a href="${esc(examples[id].answer.source.url)}">${esc(tool.source)}</a>. ${esc(tool.kind)}.</p>`);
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
    const html = page === '' ? home(view) : page === 'docs/' ? docsSetup(view) : docsTool(view, page.split('/')[1] as ToolId);
    return { status: 200, html };
  }
  const { missing, footer } = view.t;
  return { status: 404, html: shell(view, rest, missing.title, `<div class="wrap missing"><h1>${esc(missing.title)}</h1><p>${esc(missing.text)}</p><a class="button" href="${base(lang)}">${esc(footer.home)}</a></div>`) };
}
/** Every page address, for the sitemap and the preview. */
export const addresses = langs.flatMap((lang) => pages.map((page) => base(lang) + page));
