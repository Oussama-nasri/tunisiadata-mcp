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

/** @param {string[]} heads @param {string} rows @param {string} kind */
const table = (heads, rows, kind) => `<table class="${kind}"><thead><tr>${heads.map((head) => `<th scope="col">${esc(head)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;

/** @param {any} answer @param {string} lang @param {Strings} t */
function rates(answer, lang, t) {
  const foreign = answer.from === 'TND' ? answer.to : answer.from;
  return `<p class="figure">${ltr(`${esc(number(lang, answer.converted, answer.to === 'TND' ? 3 : 2))} <small>${esc(answer.to)}</small>`)}</p>
  ${table([t.demo.rate, t.demo.date], `<tr><td>${ltr(`1 ${esc(foreign)} = ${esc(number(lang, answer.rate, 4))} TND`)}</td><td>${esc(day(lang, answer.rate_date))}</td></tr>`, 'rate')}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function weather(answer, lang, t) {
  /** @param {string} sky */
  const say = (sky) => esc(t.sky[sky] ?? sky);
  /** @param {number} value */
  const degrees = (value) => ltr(`${esc(number(lang, Math.round(value), 0))}°`);
  const { current } = answer;
  return `<p class="figure">${degrees(current.temperature_c)} <small>${esc(answer.place)}</small></p>
  <p class="line">${esc(t.demo.now)} · ${say(current.conditions)} · ${esc(t.demo.wind)} ${ltr(`${esc(Math.round(current.wind_kmh))} km/h`)}</p>
  <table class="days"><tbody>${answer.days
    .map(
      (/** @type {any} */ item) => `<tr><th scope="row">${esc(day(lang, item.date, { weekday: 'short', day: 'numeric' }))}</th><td>${degrees(item.min_c)} – ${degrees(item.max_c)}</td><td>${say(item.conditions)}</td><td>${item.rain_mm ? `${esc(t.demo.rain)} ${ltr(`${esc(number(lang, item.rain_mm, 1))} mm`)}` : ''}</td></tr>`,
    )
    .join('')}</tbody></table>`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function trains(answer, lang, t) {
  /** @param {any} ride */
  const row = (ride) =>
    `<tr><td>${ltr(esc(ride.departs))}</td><td>${ltr(esc(ride.arrives))}${ride.arrives_next_day ? ` <small>${esc(t.demo.nextDay)}</small>` : ''}</td>
    <td>${ltr(`${Math.floor(ride.duration_min / 60)} h ${String(ride.duration_min % 60).padStart(2, '0')}`)}</td><td>${ltr(esc(ride.train))}</td></tr>`;
  const next = answer.next_service;
  const rides = answer.trains.length ? answer.trains : next ? [next.first_train] : [];
  const long = /** @type {const} */ ({ weekday: 'long', day: 'numeric', month: 'long' });
  return `<p class="line">${rides.length ? `<b>${ltr(`${esc(rides[0].from)} → ${esc(rides[0].to)}`)}</b> · ` : ''}${esc(day(lang, answer.date, long))}</p>
  ${answer.trains.length ? '' : `<p class="line">${esc(t.demo.noTrain)}${next ? ` ${esc(t.demo.nextTrain)} ${esc(day(lang, next.date, long))}` : ''}</p>`}
  ${rides.length ? table([t.demo.departs, t.demo.arrives, t.demo.duration, t.demo.train], rides.map(row).join(''), 'rides') : ''}
  ${answer.more_trains ? `<p class="line">+ ${esc(answer.more_trains)} ${esc(t.demo.more)}</p>` : ''}`;
}

/** The question in the speech bubble, with the values of the form in it.
 * @param {'rates'|'weather'|'trains'} tool @param {any} input @param {string} lang @param {Strings} t */
export function ask(tool, input, lang, t) {
  const text = tool === 'rates' && input.direction === 'from_tnd' ? t.demo.asks.ratesBack : t.demo.asks[tool];
  return esc(text).replace(/\{(\w+)\}/g, (_, key) => (key === 'date' && input.date ? esc(day(lang, input.date, { day: 'numeric', month: 'long' })) : `<bdi>${esc(input[key] ?? '…')}</bdi>`));
}

const drawers = { rates, weather, trains };
/** @param {'rates'|'weather'|'trains'} tool @param {any} answer @param {string} lang @param {Strings} t */
export const draw = (tool, answer, lang, t) => drawers[tool](answer, lang, t);
/** What the AI sends, as text. @param {object} input */
export const callText = (input) => esc(JSON.stringify(input, null, 2));
