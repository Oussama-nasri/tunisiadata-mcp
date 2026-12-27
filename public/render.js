// Draws a tool's answer. The Worker uses it for the saved example, and the page for a live one,
// so both always look the same.
// @ts-check

/** @typedef {import('../src/site/strings.ts').Strings} Strings */

/** Everything from outside goes through here before it joins HTML. @param {unknown} value */
export const esc = (value) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** ar-TN writes Western digits and Tunisian month names, as people do. @param {string} lang */
const locale = (lang) => ({ en: 'en-GB', fr: 'fr-FR', ar: 'ar-TN' })[lang] ?? lang;

/** @param {string} lang @param {string} iso @param {Intl.DateTimeFormatOptions} [options] */
export const day = (lang, iso, options = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale(lang), { timeZone: 'UTC', ...options });

/** @param {string} lang @param {number} value @param {number} digits */
const number = (lang, value, digits) => value.toLocaleString(locale(lang), { minimumFractionDigits: digits, maximumFractionDigits: digits });
/** Keeps figures and Latin names in order inside Arabic text. @param {string} html */
const ltr = (html) => `<bdi dir="ltr">${html}</bdi>`;

/** @param {any} answer @param {string} lang @param {Strings} t */
function rates(answer, lang, t) {
  const digits = answer.to === 'TND' ? 3 : 2;
  return `<p class="figure">${ltr(`${esc(number(lang, answer.converted, digits))} <small>${esc(answer.to)}</small>`)}</p>
  <p class="equation">${ltr(`${esc(number(lang, answer.amount, Number.isInteger(answer.amount) ? 0 : 2))} ${esc(answer.from)} = ${esc(number(lang, answer.converted, digits))} ${esc(answer.to)}`)}</p>
  <p>${esc(t.demo.rateDate)} ${esc(day(lang, answer.rate_date))} · ${ltr(`1 ${esc(answer.from === 'TND' ? answer.to : answer.from)} = ${esc(number(lang, answer.rate, 4))} TND`)}</p>`;
}

const wet = /rain|drizzle|shower|thunder/;
/** @param {string} sky */
function icon(sky) {
  const sun = '<circle cx="24" cy="22" r="10" class="sun"/>';
  const cloud = '<path d="M14 38a8 8 0 0 1 1-16 11 11 0 0 1 21 3 7 7 0 0 1-1 13z" class="cloud"/>';
  const drops = '<path d="M18 42l-2 5M26 42l-2 5M34 42l-2 5" class="drops"/>';
  const body = wet.test(sky) ? cloud + drops : /clear/.test(sky) ? sun : /partly/.test(sky) ? sun + cloud : cloud;
  return `<svg viewBox="0 0 48 50" aria-hidden="true">${body}</svg>`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function weather(answer, lang, t) {
  /** @param {string} sky */
  const say = (sky) => esc(t.sky[sky] ?? sky);
  /** @param {number} value */
  const degrees = (value) => ltr(`${esc(number(lang, Math.round(value), 0))}°`);
  return `<p class="figure">${degrees(answer.current.temperature_c)} <small>${esc(answer.place)}</small></p>
  <p>${esc(t.demo.now)} · ${say(answer.current.conditions)} · ${esc(t.demo.wind)} ${ltr(`${esc(Math.round(answer.current.wind_kmh))} km/h`)}</p>
  <ol class="days">${answer.days
    .map(
      (/** @type {any} */ item) => `<li><b>${esc(day(lang, item.date, { weekday: 'short', day: 'numeric' }))}</b>${icon(item.conditions)}
      <span class="range">${degrees(item.max_c)} <i>${degrees(item.min_c)}</i></span><span>${say(item.conditions)}</span>${item.rain_mm ? `<span>${esc(t.demo.rain)} ${ltr(`${esc(number(lang, item.rain_mm, 1))} mm`)}</span>` : ''}</li>`,
    )
    .join('')}</ol>`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function trains(answer, lang, t) {
  /** @param {any} ride */
  const row = (ride) =>
    `<tr><td class="time">${ltr(esc(ride.departs))}</td><td class="time">${ltr(esc(ride.arrives))}${ride.arrives_next_day ? ` <small>${esc(t.demo.nextDay)}</small>` : ''}</td>
    <td>${ltr(`${Math.floor(ride.duration_min / 60)} h ${String(ride.duration_min % 60).padStart(2, '0')}`)}</td><td>${ltr(esc(ride.train))}</td></tr>`;
  const next = answer.next_service;
  const rides = answer.trains.length ? answer.trains : next ? [next.first_train] : [];
  const title = rides.length ? `<p class="route">${ltr(`${esc(rides[0].from)} → ${esc(rides[0].to)}`)}</p>` : '';
  return `${title}<p>${esc(day(lang, answer.date, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
  ${answer.trains.length ? '' : `<p><b>${esc(t.demo.noTrain)}</b>${next ? ` ${esc(t.demo.nextTrain)} ${esc(day(lang, next.date, { weekday: 'long', day: 'numeric', month: 'long' }))}` : ''}</p>`}
  ${rides.length ? `<table class="board"><thead><tr><th scope="col">${esc(t.demo.departs)}</th><th scope="col">${esc(t.demo.arrives)}</th><th scope="col">${esc(t.demo.duration)}</th><th scope="col">${esc(t.demo.train)}</th></tr></thead><tbody>${rides.map(row).join('')}</tbody></table>` : ''}
  ${answer.more_trains ? `<p>+ ${esc(answer.more_trains)} ${esc(t.demo.more)}</p>` : ''}`;
}

const drawers = { rates, weather, trains };
/** @param {'rates'|'weather'|'trains'} tool @param {any} answer @param {string} lang @param {Strings} t */
export const draw = (tool, answer, lang, t) => drawers[tool](answer, lang, t);
/** @param {string} name @param {object} input */
export const callText = (name, input) => esc(`${name}\n${JSON.stringify(input, null, 2)}`);
