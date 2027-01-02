// Draws a tool's answer. The Worker uses it for the saved example, and the page for a live one,
// so both always look the same.
// @ts-check

/** @typedef {import('../src/site/strings.ts').Strings} Strings */
/** @typedef {import('../src/site/strings.ts').ToolId} ToolId */

/** Everything from outside goes through here before it joins HTML. @param {unknown} value */
export const esc = (value) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** ar-TN writes Western digits and Tunisian month names, as people do. @param {string} lang */
const locale = (lang) => ({ en: 'en-GB', fr: 'fr-FR', ar: 'ar-TN' })[lang] ?? lang;

/** @param {string} lang @param {string} iso @param {Intl.DateTimeFormatOptions} [options] */
export const day = (lang, iso, options = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale(lang), { timeZone: 'UTC', ...options });

/** @param {string} lang @param {number} value @param {number} digits */
export const number = (lang, value, digits) => value.toLocaleString(locale(lang), { minimumFractionDigits: digits, maximumFractionDigits: digits });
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
function myDay(answer, lang, t) {
  /** @param {number} value */
  const degrees = (value) => ltr(`${esc(number(lang, Math.round(value), 0))}°`);
  /** @param {any} item */
  const name = (item) => (lang === 'en' ? item.name : item[`name_${lang}`]);
  const count = new Intl.RelativeTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : lang, { numeric: 'auto' });
  const { weather: sky, prayers, day_off: off, cuts: planned, ramadan: fast } = answer;
  const names = /** @type {const} */ (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
  /** @param {string} text @param {string} value Already escaped. */
  const fill = (text, value) => esc(text).replace(/\{\w+\}/, () => value);
  /** @param {any} next */
  const left = (next) => `${esc(next.what === 'iftar' ? t.demo.iftar : t.demo.rmFast)} · ${ltr(`${esc(Math.floor(next.in_minutes / 60))} h ${esc(String(next.in_minutes % 60).padStart(2, '0'))}`)} ${esc(t.demo.rmNext)}`;
  /** @type {[string, string][]} */
  const suhoor = answer.fast_tomorrow ? [[t.demo.ryTomorrow, ltr(esc(answer.fast_tomorrow))]] : [];
  /** What Ramadan changes: hours, the last metro, zakat. */
  const extra = () => `<p class="line"><b>${esc(t.demo.ryOpen)}</b> <small>${fill(t.demo.rmFrom, esc(fast.year))}</small></p>${fast.open.length ? facts(fast.open.map((/** @type {any} */ one) => [t.demo.rmWhere[/** @type {keyof Strings['demo']['rmWhere']} */ (one.where)], ltr(`${esc(one.opens)} – ${esc(one.closes)}`)])) : `<p class="line">${esc(t.demo.ryClosed)}</p>`}
  ${fast.metro.length ? `<p class="line"><b>${esc(t.demo.ryMetro)}</b> <small>${fill(t.demo.rmFrom, esc(fast.year))}</small></p>${table([t.demo.rmLine, t.demo.ryOut, t.demo.ryBack], fast.metro.map((/** @type {any} */ one) => `<tr><td>${ltr(esc(one.line))} · ${esc(lang === 'ar' ? one.end_ar : one.end)}</td><td>${ltr(esc(one.to_suburbs))}</td><td>${ltr(esc(one.to_centre))}</td></tr>`).join(''), 'compare')}<p class="line"><small>${esc(t.demo.ryEarly)}</small></p>` : ''}
  ${fast.zakat_fitr ? facts([[t.demo.rmFitr, `${ltr(`${esc(fast.zakat_fitr)} TND`)} <small>${fill(t.demo.rmFrom, esc(fast.year))}</small>`]]) : ''}`;
  return `${fast ? `<p class="figure">${ltr(esc(fast.iftar))} <small>${esc(t.demo.iftar)} · ${esc(answer.place)}</small></p>
  <p class="line"><b>${fill(t.demo.rmDay, esc(fast.number))}</b>${fast.next ? ` · ${left(fast.next)}` : ''}${fast.announced ? '' : ` · <small>${esc(t.demo.expected)}</small>`}</p>` : `<p class="figure">${sky ? degrees(sky.now_c ?? sky.max_c) : ''} <small>${esc(answer.place)}</small></p>`}
  <p class="line">${sky ? [...(fast && sky.now_c !== null ? [`<b>${degrees(sky.now_c)}</b>`] : []), esc(t.sky[sky.conditions] ?? sky.conditions), `${degrees(sky.min_c)} – ${degrees(sky.max_c)}`, ...(sky.rain_mm ? [`${esc(t.demo.rain)} ${ltr(`${esc(number(lang, sky.rain_mm, 1))} mm`)}`] : [])].join(' · ') : esc(answer.too_far ? t.demo.ryFar : t.demo.noWeather)}</p>
  <p class="line">${esc(day(lang, answer.date, { weekday: 'long', day: 'numeric', month: 'long' }))} · ${off ? `<b>${esc(t.demo.dayOff)}: ${esc(name(off))}</b>` : esc(t.demo.working)}</p>
  ${planned?.notices.length ? `<p class="line"><b>${esc(t.demo.cutsPlanned)}</b></p><div class="wide next">${facts(planned.notices.map((/** @type {any} */ item) => cutRow(item, lang, t)))}</div>` : answer.too_far ? '' : `<p class="line">${esc(planned ? t.demo.noCutsPlanned : t.demo.cutsUnread)}</p>`}
  ${answer.too_far ? '' : strikesThen(answer.strikes, lang, t)}
  ${facts([...names.map((one) => /** @type {[string, string]} */ ([`${fast && one === 'maghrib' ? t.demo.iftar : t.demo.prayers[one]}${one === prayers.next ? ` · ${t.demo.nextPrayer}` : ''}`, one === prayers.next ? `<b>${ltr(esc(prayers[one]))}</b>` : ltr(esc(prayers[one]))])), ...suhoor])}
  ${fast ? extra() : ''}
  ${answer.coming_up.length ? `<p class="line"><b>${esc(t.demo.comingUp)}</b></p><div class="wide next">${facts(answer.coming_up.map((/** @type {any} */ item) => [name(item), `${esc(day(lang, item.date))} <small>${esc(item.days_left < 0 ? t.demo.late : count.format(Number(item.days_left), 'day'))}${item.estimated ? ` · ${esc(t.demo.expected)}` : ''}</small>`]))}</div>` : ''}`;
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

/** One label and one value a line. @param {[label: string, value: string][]} rows Values are HTML already. */
const facts = (rows) => `<table class="pairs"><tbody>${rows.map(([label, value]) => `<tr><th scope="row">${esc(label)}</th><td>${value}</td></tr>`).join('')}</tbody></table>`;
/** @param {string} lang @param {number} value */
const dinars = (lang, value) => ltr(`${esc(number(lang, value, 3))} TND`);

/** @param {any} answer @param {string} lang @param {Strings} t */
function prayer(answer, lang, t) {
  const names = /** @type {const} */ (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
  return `<p class="figure">${ltr(esc(answer.maghrib))} <small>${esc(answer.ramadan ? t.demo.iftar : t.demo.prayers.maghrib)} · ${esc(answer.place)}</small></p>
  <p class="line">${esc(day(lang, answer.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))} · ${esc(answer.official ? t.demo.official : t.demo.calculated)}</p>
  ${facts(names.map((name) => [t.demo.prayers[name], ltr(esc(answer[name]))]))}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function salary(answer, lang, t) {
  const { social_security, income_tax, solidarity_contribution } = answer.monthly_deductions;
  return `<p class="figure">${ltr(`${esc(number(lang, answer.net_monthly, 3))} <small>TND</small>`)} <small>${esc(t.demo.net)}</small></p>
  ${facts([[`${t.demo.gross} · ${answer.year}`, dinars(lang, answer.gross_monthly)], [t.demo.social, dinars(lang, -social_security)], [t.demo.tax, dinars(lang, -income_tax)], [t.demo.solidarity, dinars(lang, -solidarity_contribution)]])}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function jobs(answer, lang, t) {
  const d = t.demo;
  /** @param {number} value */
  const money = (value) => ltr(esc(number(lang, Math.round(value), 0)));
  /** @param {number} gross @param {number} net */
  const cell = (gross, net) => `<td><b>${money(gross)}</b><br><small>${esc(d.jbNetFrom)} ${money(net)}</small></td>`;
  if (!answer.job) {
    const named = (/** @type {any} */ job) => esc(d.jbJobs[/** @type {keyof typeof d.jbJobs} */ (job.id)] ?? job.name);
    const known = answer.jobs.filter((/** @type {any} */ job) => job.gross);
    const floors = answer.jobs.filter((/** @type {any} */ job) => job.private_minimum).sort((/** @type {any} */ a, /** @type {any} */ b) => b.private_minimum.gross.start - a.private_minimum.gross.start);
    const rest = answer.jobs.filter((/** @type {any} */ job) => !job.gross && !job.private_minimum && !job.market);
    const priced = answer.jobs.filter((/** @type {any} */ job) => job.market && (job.market.highest || job.sector === 'private')).sort((/** @type {any} */ a, /** @type {any} */ b) => (b.market.highest ?? 0) - (a.market.highest ?? 0));
    return `<p class="line"><b>${esc(d.jbPublic)}</b></p><p class="line"><small>${esc(d.jbLeft)}</small></p><div class="wide">${table([d.jbJob, d.jbFrom, d.jbTo], known.map((/** @type {any} */ job) => `<tr><td>${named(job)}</td>${cell(job.gross.start, job.net.start)}${cell(job.gross.top, job.net.top)}</tr>`).join(''), 'compare')}</div>
  <p class="line"><b>${esc(d.jbPrivate)}</b></p><p class="line"><small>${esc(d.jbPrivateLeft)}</small></p>
  <div class="wide">${table([d.jbJob, d.jbFrom, d.jbTo], floors.map((/** @type {any} */ job) => `<tr><td>${named(job)}</td>${cell(job.private_minimum.gross.start, job.private_minimum.net.start)}${cell(job.private_minimum.gross.top, job.private_minimum.net.top)}</tr>`).join(''), 'compare')}</div>
  <p class="line"><b>${esc(d.jbMarket)}</b></p><p class="line"><small>${esc(d.jbMarketLeft)}</small></p>
  <div class="wide">${table([d.jbJob, d.jbLowest, d.jbExperienced, d.jbHighest], priced.map((/** @type {any} */ job) => `<tr><td>${named(job)}<br><small>${job.market.highest ? esc(d.jbPay[/** @type {keyof typeof d.jbPay} */ (job.market.pay)]) : `${esc(d.jbMedianAsked)} ${money(job.market.median_asked)}`}</small></td><td><b>${job.market.lowest === null ? '–' : money(job.market.lowest)}</b></td><td>${job.market.experienced ? `<b>${money(job.market.experienced.low)}</b><br><small>${ltr(`– ${esc(number(lang, job.market.experienced.high, 0))}`)}</small>` : '–'}</td><td><b>${job.market.highest === null ? '–' : money(job.market.highest)}</b></td></tr>`).join(''), 'compare')}</div>
  <p class="line"><small>${esc(d.jbUnpaid)}: ${rest.map(named).join(' · ')}</small></p>`;
  }
  const { hours } = answer;
  /** @type {[string, string][]} */
  const about = [];
  if (hours?.after_20_years) about.push([d.jbAfter, ltr(`${esc(hours.after_20_years)} · ${esc(hours.after_25_years)}`)]);
  for (const one of answer.averages_2025) about.push([`${d.jbAverage} ${one.category}`, dinars(lang, one.gross)]);
  const local = lang === 'en' ? '' : `_${lang}`;
  const only = !answer.ranks.length && (answer.private.length || answer.survey_2022.length || (answer.market && !answer.averages_2025.length && !hours));
  const firms = answer.private.map((/** @type {any} */ one) => {
    const plus = [...new Set(one.levels.map((/** @type {any} */ level) => level.allowances).filter(Boolean))];
    return `<p class="line"><b>${esc(one[`sector${local}`])}</b><br><small>${esc(d.jbTable)} ${esc(day(lang, one.table_since))}${one.weekly_hours ? ` · ${ltr(esc(one.weekly_hours))} ${esc(d.jbHours)}` : ''}${plus.length ? ` · + ${plus.map((/** @type {any} */ value) => money(value)).join(' / ')} ${esc(d.jbPlus)}` : ''}</small></p>
  <div class="wide">${table([d.jbLevel, d.jbFirst, d.jbLast], one.levels.map((/** @type {any} */ level) => `<tr><td><span dir="auto">${esc(lang === 'ar' ? level.level_ar : level.level)}</span>${level.minimum_wage_applies ? `<br><small>${esc(d.jbSmig)}</small>` : ''}</td>${cell(level.base.first_step, level.net.first_step)}${cell(level.base.last_step, level.net.last_step)}</tr>`).join(''), 'compare')}</div>`;
  });
  /** @param {any} one */
  const between = (one) => (one ? ltr(`${esc(number(lang, one.low, 0))}${one.high === null ? '' : ` – ${esc(number(lang, one.high, 0))}`}`) + (one.high === null ? ` ${esc(d.jbMore)}` : '') : '–');
  /** @param {number} value */
  const roughly = (value) => ltr(`${esc(number(lang, value, 0))} TND`);
  /** @param {any} market */
  const onMarket = (market) => {
    const { asked } = market;
    const pay = d.jbPay[/** @type {keyof typeof d.jbPay} */ (market.pay)];
    /** @type {[string, string][]} */
    const lines = [];
    if (market.lowest !== null) lines.push([`${d.jbLowest} (${pay})`, roughly(market.lowest)]);
    if (market.experienced) lines.push([`${d.jbExperienced} (${pay})`, between(market.experienced)]);
    if (market.highest !== null) lines.push([`${d.jbHighest} (${pay})`, roughly(market.highest)]);
    if (asked) lines.push([`${d.jbMedianAsked}: ${asked[`who${local}`]}`, roughly(asked.median)]);
    if (asked) lines.push([d.jbHalf, between({ low: asked.quarter, high: asked.three_quarters })]);
    if (asked?.by_experience) lines.push([d.jbYears, ltr([asked.by_experience.under_1_year, asked.by_experience.from_1_to_5, asked.by_experience.over_5].map((value) => esc(number(lang, value, 0))).join(' · '))]);
    return `<p class="line"><b>${esc(d.jbMarket)}</b></p><p class="line"><small>${esc(d.jbMarketLeft)}</small></p>${facts(lines)}
  ${market.ranges.map((/** @type {any} */ one) => `<p class="line"><b>${esc(one[`role${local}`])}</b> <small>${esc(pay)}</small></p>${facts([[d.jbStarting, between(one.starting)], [d.jbExperienced, between(one.experienced)], [d.jbSenior, between(one.senior)]])}`).join('')}`;
  };
  const inFirms = `${answer.market ? onMarket(answer.market) : ''}${firms.length ? `<p class="line"><b>${esc(d.jbPrivate)}</b></p><p class="line"><small>${esc(d.jbPrivateLeft)}</small></p>${firms.join('')}` : ''}
  ${only && !firms.length ? `<p class="line"><b>${esc(d.jbNoTable)}</b></p>${facts([[d.jbFloor, dinars(lang, answer.minimum_wage.hours_48)]])}` : ''}
  ${answer.survey_2022.length ? `<p class="line"><b>${esc(d.jbSurvey)}</b></p><p class="line"><small>${esc(d.jbSurveyLeft)}</small></p><div class="wide">${table(['', d.jbAverageOne, d.jbMedian], answer.survey_2022.map((/** @type {any} */ one) => `<tr><td>${esc(one[`group${local}`])}</td><td><b>${money(one.average)}</b></td><td><b>${money(one.median)}</b></td></tr>`).join(''), 'compare')}</div>` : ''}`;
  if (only) return inFirms;
  return `${hours ? `<p class="figure">${ltr(esc(hours.weekly))} <small>${esc(hours.kind === 'teaching' ? d.jbTeach : d.jbWork)}</small></p>` : ''}
  ${answer.ranks.length ? `<p class="line"><small>${esc(d.jbLeft)}</small></p><div class="wide">${table([d.jbRank, d.jbFrom, d.jbTo], answer.ranks.map((/** @type {any} */ rank) => `<tr><td><span dir="auto">${esc(lang === 'ar' ? rank.rank_ar : rank.rank)}</span></td>${cell(rank.gross.first_step, rank.net.first_step)}${cell(rank.gross.last_step, rank.net.last_step)}</tr>`).join(''), 'compare')}</div>` : `<p class="line"><b>${esc(d.jbNone)}</b></p>`}
  ${about.length ? facts(about) : ''}${inFirms}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function paycheck(answer, lang, t) {
  const d = t.demo;
  /** @type {any} */
  const words = d;
  const local = lang === 'en' ? '' : `_${lang}`;
  const { overtime } = answer;
  /** @param {number} value */
  const money = (value) => ltr(esc(number(lang, Math.round(value), 0)));
  const wage = answer.minimum_wage;
  /** @type {[string, string][]} */
  const lines = [
    [d.pcCompared, answer.approximate ? `${esc(d.pcAbout)} ${ltr(`${esc(number(lang, Math.round(answer.gross_monthly), 0))} TND`)}` : dinars(lang, answer.gross_monthly)],
    ...(answer.base === null ? [] : [/** @type {[string, string]} */ ([d.pcBaseGiven, dinars(lang, answer.base)])]),
    [d.pcLeast, dinars(lang, wage.least)],
    [d.pcOvertime, overtime.rates.map((/** @type {any} */ rate) => esc((rate.over === null ? d.pcOverContract : d.pcOver).replace('{percent}', rate.percent).replace('{hours}', rate.over))).join('<br>')],
  ];
  if (overtime.hours_a_week) lines.push([d.pcOwed.replace('{hours}', number(lang, overtime.hours_a_week, 0)), dinars(lang, overtime.at_least)]);
  const tables = answer.tables.map((/** @type {any} */ one) => `<p class="line"><b>${esc(one[`sector${local}`])}</b><br><small>${esc(d.jbTable)} ${esc(day(lang, one.table_since))}${one.table_since < '2024-01-01' ? ` · ${esc(d.pcOld)}` : ''}</small></p>
  <div class="wide">${table([d.jbLevel, d.pcFirst, d.pcLast], one.levels.map((/** @type {any} */ level) => `<tr><td><span dir="auto">${esc(lang === 'ar' ? level.level_ar : level.level)}</span><br><small>${esc(words.pcResults[level.result])}</small></td><td><b>${money(level.first_step)}</b></td><td><b>${money(level.last_step)}</b></td></tr>`).join(''), 'compare')}</div>`);
  return `<p class="line"><b>${esc(words.pcVerdicts[answer.verdict])}</b>${answer.missing ? `<br>${esc(d.pcMissing).replace('{money}', () => ltr(`${esc(number(lang, Math.floor(answer.missing), 0))} TND`))}` : ''}</p>
  ${facts(lines)}
  ${tables.length ? `<p class="line"><small>${esc(answer.base === null ? d.pcWhole : d.pcBaseOnly)}</small></p>${tables.join('')}` : `<p class="line"><small>${esc(d.pcNoTable)}</small></p>`}
  <p class="line"><b>${esc(d.pcWhatNow)}</b></p><ol class="papers">${d.pcSteps.map((/** @type {string} */ step) => `<li>${esc(step)}</li>`).join('')}</ol>`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function holidays(answer, lang, t) {
  /** @param {string} date */
  const short = (date) => day(lang, date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
  /** @param {any} item */
  const name = (item) => (lang === 'en' ? item.name : item[`name_${lang}`]);
  const { ramadan } = answer;
  return `<p class="line"><b>${esc(answer.is_holiday ? t.demo.holiday : t.demo.noHoliday)}</b></p>
  ${facts(answer.holidays.map((/** @type {any} */ item) => [name(item), `${esc(short(item.from))}${item.days > 1 ? ` · ${ltr(esc(item.days))} ${esc(t.demo.days)}` : ''}${item.estimated ? ` <small>${esc(t.demo.expected)}</small>` : ''}`]))}
  ${ramadan ? `<p class="line">${esc(t.demo.ramadan)}: ${esc(day(lang, ramadan.from))} <small>${esc(t.demo.expected)}</small></p>` : ''}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function fuel(answer, lang, t) {
  const [first] = answer.fuels;
  /** @param {any} item */
  const name = (item) => t.demo.fuels[/** @type {keyof Strings['demo']['fuels']} */ (item.fuel)] ?? item.name;
  return `${first.cost === undefined ? '' : `<p class="figure">${ltr(`${esc(number(lang, first.cost, 3))} <small>TND</small>`)}</p>`}
  ${facts([...answer.fuels.map((/** @type {any} */ item) => [`${name(item)} · ${t.demo.perLitre}`, dinars(lang, item.dinars_per_litre)]), [t.demo.gas, dinars(lang, answer.gas_bottle_13kg)]])}
  <p class="line">${esc(t.demo.confirmed)} ${esc(day(lang, answer.confirmed_on))}</p>`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function bills(answer, lang, t) {
  /** @param {any} item */
  const name = (item) => t.demo.billLines[/** @type {keyof Strings['demo']['billLines']} */ (item.item)] ?? item.item;
  const { cheaper } = answer;
  return `<p class="figure">${ltr(`${esc(number(lang, answer.total, 3))} <small>TND</small>`)}</p>
  <p class="line">${ltr(`${esc(answer.used)} ${esc(answer.unit)}`)} × ${dinars(lang, answer.price_per_unit)}</p>
  ${facts(answer.lines.map((/** @type {any} */ item) => [name(item), dinars(lang, item.dinars)]))}
  ${cheaper ? `<p class="line"><b>${esc(t.demo.stayUnder)} ${ltr(`${esc(cheaper.use_at_most)} ${esc(answer.unit)}`)}</b> ${esc(t.demo.toPay)} ${dinars(lang, cheaper.total)} <small>(${ltr(`−${esc(number(lang, cheaper.saves, 3))}`)})</small></p>` : ''}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function car(answer, lang, t) {
  /** @param {any} item */
  const name = (item) => t.demo.carLines[/** @type {keyof Strings['demo']['carLines']} */ (item.item)] ?? item.item;
  /** @param {any} one */
  const insured = (one) => one === null ? t.demo.aYear : t.demo.classes[/** @type {keyof Strings['demo']['classes']} */ (one)] ?? `${t.demo.classes.any} ${one}`;
  /** @param {any} item */
  const when = (item) => item.plate ? `${t.demo.payBy} (${t.demo.plates[/** @type {keyof Strings['demo']['plates']} */ (item.plate)] ?? item.plate})` : t.demo.payBy;
  return `<p class="figure">${ltr(`${esc(number(lang, answer.vignette.total, Number.isInteger(answer.vignette.total) ? 0 : 3))} <small>TND</small>`)} <small>${esc(t.demo.vignette)}</small></p>
  ${facts([
    ...answer.vignette.lines.map((/** @type {any} */ item) => [name(item), dinars(lang, item.dinars)]),
    ...answer.vignette.due.map((/** @type {any} */ item) => [when(item), `<b>${esc(day(lang, item.date))}</b>`]),
  ])}
  ${answer.insurance.length ? `<p class="line"><b>${esc(t.demo.insurance)}</b></p>${facts(answer.insurance.map((/** @type {any} */ item) => [insured(item.bonus_class), dinars(lang, item.total)]))}` : ''}
  <p class="line"><b>${esc(t.demo.inspection)}</b></p>${facts([
    [t.demo.byBooking, dinars(lang, answer.inspection.price)],
    .../** @type {[string, string][]} */ (answer.inspection.next ? [[t.demo.nextOne, `<b>${esc(day(lang, answer.inspection.next.date))}</b>`]] : []),
  ])}
  ${answer.transfer ? `<p class="line"><b>${esc(t.demo.transfer)}</b></p>${facts([
    [t.demo.toAttt, dinars(lang, answer.transfer.registration)],
    .../** @type {[string, string][]} */ (answer.transfer.older_car_tax ? [[t.demo.olderCar, dinars(lang, answer.transfer.older_car_tax)]] : []),
    [t.demo.identified, dinars(lang, answer.transfer.identification)],
  ])}` : ''}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function paperwork(answer, lang, t) {
  /** @type {[string, string][]} */
  const rows = answer.fees.map((/** @type {any} */ fee) => [`${t.demo.fee} · ${fee.who}`, ltr(`${esc(number(lang, fee.dinars, 0))} TND`)]);
  if (!rows.length) rows.push([t.demo.fee, esc(t.demo.unknown)]);
  rows.push([t.demo.time, esc(answer.time ?? t.demo.unknown)], [t.demo.where, esc(answer.where)]);
  if (answer.abroad) rows.push([t.demo.abroad, esc(answer.abroad)]);
  if (answer.online) rows.push([t.demo.online, `${esc(answer.online.how)} <a href="${esc(answer.online.url)}">${ltr(esc(new URL(answer.online.url).host))}</a>`]);
  return `<p class="line"><b>${esc(answer.title)}</b></p>
  <ul class="papers">${answer.documents.map((/** @type {string} */ item) => `<li>${esc(item)}</li>`).join('')}</ul>
  <div class="wide">${facts(rows)}</div>
  <p class="line">${esc(t.demo.lastRead)} ${esc(day(lang, answer.checked_on))}</p>`;
}

/** Which door to knock on, in order. @param {any} answer @param {string} lang @param {Strings} t */
function complain(answer, lang, t) {
  /** Numbers to tap. @param {string[]} phones */
  const calls = (phones) => phones.map((phone) => `<a href="tel:${esc(phone.replace(/\s/g, ''))}">${ltr(esc(phone))}</a>`).join(' · ');
  /** @param {any} item */
  const from = (item) => (item.source_url ? `${esc(t.demo.coSource)}: <a href="${esc(item.source_url)}">${ltr(esc(new URL(item.source_url).host.replace('www.', '')))}</a>` : esc(t.demo.coOwn));
  /** @param {any} step */
  const reach = (step) => [step.phones.length ? calls(step.phones) : '', step.email ? `<a href="mailto:${esc(step.email)}">${ltr(esc(step.email))}</a>` : '', step.online ? `${esc(t.demo.online)}: <a href="${esc(step.online)}">${ltr(esc(new URL(step.online).host.replace('www.', '')))}</a>` : ''].filter(Boolean).join(' · ');
  return `<p class="line"><b>${esc(answer.title)}</b></p>
  ${answer.urgent ? `<p class="line"><b>${esc(t.demo.coFirst)}:</b> ${esc(answer.urgent.say)} · <b>${calls(answer.urgent.phones)}</b></p>` : ''}
  <ol class="papers">${answer.steps.map((/** @type {any} */ step) => `<li><b>${esc(step.who)}</b><br>${esc(step.how)}${reach(step) ? `<br>${reach(step)}` : ''}<br><small>${from(step)}</small></li>`).join('')}</ol>
  ${answer.time_limits.length ? `<p class="line"><b>${esc(t.demo.coLimits)}</b></p><ul class="papers">${answer.time_limits.map((/** @type {any} */ limit) => `<li>${esc(limit.rule)} <small>${from(limit)}</small></li>`).join('')}</ul>` : ''}
  <p class="line"><b>${esc(t.demo.coBring)}</b></p>
  <ul class="papers">${answer.bring.map((/** @type {string} */ item) => `<li>${esc(item)}</li>`).join('')}</ul>
  <p class="line">${esc(t.demo.lastRead)} ${esc(day(lang, answer.checked_on))}</p>`;
}

/** A visit home, from the papers to the way back. @param {any} answer @param {string} lang @param {Strings} t */
function visit(answer, lang, t) {
  const d = t.demo;
  /** @type {any} */
  const words = d;
  const { money, during, strikes, help } = answer;
  const year = answer.days_in_a_year;
  /** @param {string} date */
  const when = (date) => esc(day(lang, date));
  /** @param {any} item */
  const span = (item) => (item.from === item.to ? when(item.from) : `${when(item.from)} – ${when(item.to)}`) + (item.estimated ? ` <small>(${esc(d.hmMoon)})</small>` : '');
  /** @param {string} phone */
  const call = (phone) => `<a href="tel:${esc(phone.replace(/\s/g, ''))}">${ltr(esc(phone))}</a>`;
  /** @type {[string, string][]} */
  const rows = answer.dates.map((/** @type {any} */ item) => [words.hmDates[item.what], when(item.date)]);
  if (money) rows.unshift([d.hmMoney, money.dinars === null ? esc(d.hmNoRate) : ltr(`${esc(number(lang, money.dinars, 0))} TND`)]);
  if (year) rows.push([d.hmYear, `${esc(year.total)} <small>${esc(d.hmOf.replace('{most}', year.most))}</small>`]);
  rows.push([d.hmOffice, `${esc(during.office_days)}${during.summer_hours ? `<br><small>${esc(d.hmSummer)}</small>` : ''}`]);
  if (during.ramadan) rows.push([d.hmRamadan, span(during.ramadan)]);
  if (during.holidays.length) rows.push([d.hmHolidays, during.holidays.map((/** @type {any} */ item) => `${esc(item.name)}: ${span(item)}`).join('<br>')]);
  /** @param {any} step */
  const one = (step) => `<li><b>${esc(step.title)}</b>${step.by ? ` <small>${esc(d.hmBy)} ${when(step.by)}</small>` : ''}<br>${esc(step.do)}<br><small>${/^https:\/\//.test(step.source_url ?? '') ? `${esc(d.coSource)}: <a href="${esc(step.source_url)}">${ltr(esc(new URL(step.source_url).host.replace('www.', '')))}</a>` : esc(d.coOwn)}</small></li>`;
  const parts = Object.entries(d.hmMoments).map(([id, name]) => ({ name, steps: answer.steps.filter((/** @type {any} */ step) => step.when === id) })).filter(({ steps }) => steps.length);
  /** @param {any} item */
  const strike = (item) => `<li>${/^https:\/\//.test(item.link) ? `<a href="${esc(item.link)}" dir="auto">${esc(item.title)}</a>` : esc(item.title)}${item.status === 'called_off' ? ` <b>${esc(d.hmCalled)}</b>` : ''} <small>· ${ltr(esc(item.paper))} · ${when(item.published)}</small></li>`;
  return `${answer.warnings.length ? `<p class="line"><b>${esc(d.hmWatch)}</b></p><ul class="papers">${answer.warnings.map((/** @type {string} */ text) => `<li><b>${esc(text)}</b></li>`).join('')}</ul>` : `<p class="line"><b>${esc(d.hmFine)}</b></p>`}
  <div class="wide">${facts(rows)}</div>
  ${strikes ? (strikes.list.length ? `<p class="line"><b>${esc(d.hmStrikes)}</b></p><ul class="papers">${strikes.list.map(strike).join('')}</ul>` : `<p class="line">${esc(d.hmNoStrike)}</p>`) : ''}
  ${parts.map(({ name, steps }, i) => `<details class="stage"${i ? '' : ' open'}><summary><span>${esc(name)}</span><small>${steps.length}</small></summary><ol class="papers">${steps.map(one).join('')}</ol></details>`).join('')}
  <details class="stage"><summary><span>${esc(d.hmBring)}</span><small>${answer.bring.length}</small></summary><ul class="papers">${answer.bring.map((/** @type {string} */ item) => `<li>${esc(item)}</li>`).join('')}</ul></details>
  <p class="line"><b>${esc(d.hmHelp)}</b>: ${esc(help.name)}, ${call(help.free_in_tunisia)} (${esc(d.hmFree)}), ${call(help.from_abroad)} (${esc(d.hmAbroad)}). ${esc(help.desks.join(' '))}</p>
  <p class="line">${esc(d.lastRead)} ${when(answer.checked_on)}</p>`;
}

/** A field: measured rain, hours to spray, cold, water and prices. @param {any} answer @param {string} lang @param {Strings} t */
function farm(answer, lang, t) {
  const d = t.demo;
  /** @type {any} */
  const words = d;
  const { rain, weather, water, cold, dams } = answer;
  const local = lang === 'en' ? '' : `_${lang}`;
  /** @param {number} value */
  const mm = (value) => ltr(`${esc(number(lang, value, value % 1 ? 1 : 0))} mm`);
  /** @param {string} text @param {Record<string, unknown>} values */
  const fill = (text, values) => esc(text.replace(/\{(\w+)\}/g, (_, name) => String(values[name])));
  /** @param {any} spell */
  const sum = (spell) => `${mm(spell.mm)}${spell.days_unknown ? '&nbsp;+' : ''}`;
  let html = '';
  const season = rain?.season;
  if (season) {
    const past = season.same_day_before;
    const most = Math.max(1, season.mm, ...past.map((/** @type {any} */ one) => one.mm));
    /** @param {string} name @param {number} value @param {boolean} [now] */
    const bar = (name, value, now) => `<tr${now ? ' class="now"' : ''}><th scope="row">${now ? esc(name) : ltr(esc(name))}</th><td><svg aria-hidden="true" height="10"><rect height="10" width="${Number(((value * 100) / most).toFixed(1))}%"/></svg></td><td>${mm(value)}</td></tr>`;
    html += `<p class="line"><b>${esc(d.fmSeason)}</b> · ${fill(d.fmAt, { station: lang === 'ar' ? season.station_ar : season.station, km: number(lang, season.km, 0) })}</p>
    <p class="figure">${season.days_unknown ? `<small>${esc(d.fmLeast)}</small> ` : ''}${mm(season.mm)}</p>
    <div class="wide">${facts([...(season.median_before === null ? [] : [/** @type {[string, string]} */ ([d.fmMiddle.replace('{count}', past.length), mm(season.median_before)])]), [d.fmYear, mm(season.normal_year_mm)]])}</div>
    ${past.length >= 5 ? `<p class="line">${fill(season.wetter_than ? d.fmRank : d.fmDriest, { less: season.wetter_than, count: past.length })}</p><p class="line"><b>${esc(d.fmSeasons)}</b></p><table class="seasons"><tbody>${past.map((/** @type {any} */ one) => bar(one.season, one.mm)).join('')}${bar(d.fmNow, season.mm, true)}</tbody></table>` : ''}`;
  }
  if (rain?.stations.length) html += `<div class="wide">${table([d.fmGauge, d.fmLast, d.fmWeek, d.fmMonth], rain.stations.map((/** @type {any} */ one) => `<tr><th scope="row">${esc(lang === 'ar' ? one.name_ar : one.name)} <small>${ltr(`${esc(number(lang, one.km, 0))} km`)}</small></th><td>${one.latest ? `${mm(one.latest.mm)} <small>${esc(day(lang, one.latest.date, { day: 'numeric', month: 'short' }))}</small>` : '–'}</td><td>${sum(one.week)}</td><td>${sum(one.month)}</td></tr>`).join(''), 'rides field')}</div><p class="line"><small>${esc(d.fmMissing)}</small></p>`;
  if (!rain) html += `<p class="line">${esc(d.fmNoRain)}</p>`;
  if (weather) {
    html += `<p class="line"><b>${esc(d.fmNext)}</b></p><div class="wide">${table([d.fmDay, d.fmTemp, d.fmRain, d.fmWind, d.fmSpray], weather.days.map((/** @type {any} */ one) => `<tr><th scope="row">${esc(day(lang, one.date, { weekday: 'short', day: 'numeric' }))}${one.risks.length ? `<br><small><b>${one.risks.map((/** @type {string} */ risk) => esc(words.fmRisks[risk])).join(', ')}</b></small>` : ''}</th><td>${ltr(`${esc(number(lang, one.min_c, 0))}–${esc(number(lang, one.max_c, 0))} °C`)}</td><td>${mm(one.rain_mm)}</td><td>${ltr(`${esc(number(lang, one.wind_max_kmh, 0))} km/h`)}</td><td>${one.spray_hours === null ? esc(d.fmUnknown) : one.spray_hours.map((/** @type {any} */ hours) => ltr(`${esc(hours.from)}–${esc(hours.to)}`)).join('<br>') || esc(d.fmNoHours)}</td></tr>`).join(''), 'rides field')}</div><p class="line"><small>${esc(d.fmSpray)}: ${esc(d.fmLimits)}</small></p>`;
  } else html += `<p class="line">${esc(d.fmNoSky)}</p>`;
  if (water) html += `<p class="line"><b>${fill(d.fmWater, { days: water.days_counted })}</b></p><div class="wide">${facts(water.needs.map((/** @type {any} */ need) => [words.fmStages[need.stage], `${mm(need.uses_mm)} <small>· ${esc(d.fmAfter)}: ${mm(need.after_rain_mm)}, ${ltr(esc(number(lang, need.m3_per_hectare, 0)))} ${esc(d.fmHectare)}</small>`]))}</div>`;
  if (cold) html += `<p class="line"><b>${fill(d.fmCold, { lowest: number(lang, cold.lowest_c, 1) })}</b></p><div class="wide">${facts(cold.limits.map((/** @type {any} */ one) => [words.fmParts[one.part], `${esc(words.fmStatus[one.status])} <small>· ${esc(d.fmFrom)} ${ltr(`${esc(number(lang, one.damage_from_c, 1))} °C`)}</small>`]))}</div>`;
  if (answer.prices.length) html += `<p class="line"><b>${esc(d.fmPrices)}</b></p><ul class="papers">${answer.prices.map((/** @type {any} */ one) => {
    const over = one.premium_until && one.premium_until < (weather?.days[0].date ?? rain?.last_sheet ?? '');
    const when = one.kind === 'state' ? day(lang, one.date) : day(lang, `${one.date}-01`, { month: 'long', year: 'numeric' });
    return `<li><b>${ltr(`${esc(number(lang, one.dinars, one.dinars % 1 ? 3 : 0))} TND`)}</b> ${esc(words.fmPer[one.unit])} · ${esc(one[`what${local}`])}${over ? `<br>${fill(d.fmWithout, { dinars: `${number(lang, one.without_premium, 0)} TND`, date: day(lang, one.premium_until) })}` : ''}<br><small>${esc(one.kind === 'state' ? d.fmState : d.fmWholesale)}, ${/^https:\/\//.test(one.link) ? `<a href="${esc(one.link)}">${esc(when)}</a>` : esc(when)}</small></li>`;
  }).join('')}</ul>`;
  if (dams) html += `<p class="line"><b>${fill(d.fmDams, { date: day(lang, dams.date) })}</b>: ${/^https:\/\//.test(dams.link) ? `<a href="${esc(dams.link)}">${fill(d.fmDam, dams)}</a>` : fill(d.fmDam, dams)}</p>`;
  return html;
}

/** What changed on 1 January 2027 for one kind of person. @param {any} answer @param {string} lang @param {Strings} t */
function newyear(answer, lang, t) {
  const d = t.demo;
  /** @type {any} */
  const words = d;
  const { yours } = answer;
  /** @param {number} value */
  const money = (value) => number(lang, value, yours.per === 'once' ? 0 : 3);
  /** @param {any} item */
  const one = (item) => `<li><b>${esc(item.title)}</b>${words.nyStatus[item.status] ? ` <small>· ${esc(words.nyStatus[item.status])}</small>` : ''}
    ${item.before ? `<br><small>${esc(d.nyBefore)}:</small> ${esc(item.before)}` : ''}<br><small>${esc(d.nyNow)}:</small> ${esc(item.after)}${item.todo ? `<br>→ ${esc(item.todo)}` : ''}
    <br><small>${item.deadline ? `<b>${esc(d.nyUntil)} ${esc(day(lang, item.deadline))}${item.days_left < 0 ? ` (${esc(d.nyLate)})` : ''}</b> · ` : ''}${item.articles ? `${esc(d.nyArticle)} ${ltr(esc(item.articles))} · ` : ''}${/^https:\/\//.test(item.source_url) ? `<a href="${esc(item.source_url)}">${ltr(esc(new URL(item.source_url).host.replace('www.', '')))}</a>` : ''}</small></li>`;
  /** @param {string} name @param {any[]} items @param {(item: any) => string} draw */
  const part = (name, items, draw) => (items.length ? `<details class="stage"><summary><span>${esc(name)}</span><small>${items.length}</small></summary><ul class="papers">${items.map(draw).join('')}</ul></details>` : '');
  const sum = yours && words.nyYours[yours.what].replace('{after}', money(yours.after)).replace('{diff}', `${yours.after > yours.before ? '+' : '−'}${money(Math.abs(yours.after - (yours.before ?? 0)))}`);
  return `<p class="line"><b>${esc(words.nyPeople[answer.who] ?? answer.who)}</b></p>${answer.started ? '' : `<p class="line">${esc(d.nySoon)}</p>`}
  ${yours ? `<p class="figure">${ltr(`${esc(money(yours.after))} TND`)}</p><p class="line">${esc(sum)}</p>` : ''}
  <ul class="papers">${answer.changes.map(one).join('')}</ul>
  ${part(d.nyEveryone, answer.for_everyone, one)}
  ${part(d.nySame, answer.unchanged, (item) => `<li>${esc(item.text)}${/^https:\/\//.test(item.source_url) ? ` <small><a href="${esc(item.source_url)}">${ltr(esc(new URL(item.source_url).host.replace('www.', '')))}</a></small>` : ''}</li>`)}
  <p class="line">${esc(d.nyPrices)}</p>
  <p class="line">${esc(d.lastRead)} ${esc(day(lang, answer.checked_on))}</p>`;
}

/** Whether a kind of business is rare or common in a town. @param {any} answer @param {string} lang @param {Strings} t */
function opening(answer, lang, t) {
  const d = t.demo;
  /** @type {any} */
  const names = d.buNames;
  const { kind, place, here } = answer;
  /** @param {any} one */
  const name = (one) => (lang === 'ar' ? one.name_ar : one.name);
  /** @param {string} text @param {Record<string, unknown>} values */
  const fill = (text, values) => esc(text.replace(/\{(\w+)\}/g, (_, key) => String(values[key])));
  /** @param {any} one @param {boolean} [region] */
  const label = (one, region) => `${esc(one.whole_governorate ? d.opWhole.replace('{place}', name(one)) : name(one))}${region ? `<br><small>${esc(lang === 'ar' ? one.governorate_ar : one.governorate)}</small>` : ''}`;
  /** @param {any} one */
  const level = (one) => esc(/** @type {any} */ (d.opLevels)[one.level] ?? '–');
  /** @param {string} head @param {any[]} rows @param {(one: any) => string} first */
  const rows = (head, rows, first) => `<div class="wide">${table([head, d.opListed, d.opUsual], rows.map((one) => `<tr><th scope="row">${first(one)}</th><td>${esc(number(lang, one.listed, 0))}</td><td>${esc(number(lang, one.usual, 0))}</td></tr>`).join(''), 'rides field spots')}</div>`;
  /** @param {string} title @param {{ fewer: any[], more: any[] }} lists @param {(one: any) => string} first */
  const both = (title, lists, first) => /** @type {const} */ ([['fewer', d.opFewer], ['more', d.opMore]]).map(([side, words]) => `<p class="line"><b>${esc(title)} · ${esc(words)}</b></p>${lists[side].length ? rows(title, lists[side], first) : `<p class="line">${esc(d.opNone)}</p>`}`).join('');
  let html = '';
  if (place) html += here
    ? `<p class="line"><b>${esc(names[kind.id] ?? kind.name)} · ${esc(name(place))}</b></p><p class="figure">${level(here)}</p><p class="line">${fill(d.opHere, { place: name(place), listed: number(lang, here.listed, 0), usual: number(lang, here.usual, 0) })}</p>`
    : `<p class="line"><b>${esc(name(place))}</b></p>`;
  else if (kind) html += `<p class="line"><b>${esc(names[kind.id] ?? kind.name)} · ${esc(d.buTunisia)}</b></p>`;
  if (place) html += `<p class="line">${fill(d.opPeople, { people: number(lang, place.people, 0), all: number(lang, place.businesses_listed, 0) })}</p>`;
  const around = [...(answer.governorate ? [answer.governorate] : []), ...answer.nearby];
  if (around.length) html += `<p class="line"><b>${esc(d.opNear)}</b></p>${rows(d.opResult, around, (one) => `${label(one)}<br><small>${level(one)}</small>`)}`;
  if (answer.governorates) html += both(d.opGovernorates, answer.governorates, (one) => esc(name(one)));
  if (answer.towns) html += both(d.opTowns, answer.towns, (one) => label(one, true));
  if (answer.kinds) html += both(d.opKinds, answer.kinds, (one) => esc(names[one.id] ?? one.name));
  if (kind) html += `<p class="line"><b>${esc(d.opPermit)}</b></p><p class="line">${esc(/** @type {any} */ (d.opRules)[kind.permit.id] ?? kind.permit.text)}${/^https:\/\//.test(kind.permit.link) ? ` <small><a href="${esc(kind.permit.link)}">${esc(d.opLaw)}</a></small>` : ''}</p>`;
  return `${html}<p class="line">${esc(d.opWalk)}</p>`;
}

/** Which kinds of business have a website, as bars. @param {any} answer @param {string} lang @param {Strings} t */
function business(answer, lang, t) {
  const d = t.demo;
  /** @type {any} */
  const names = d.buNames;
  const { chosen, ranking, all_kinds: all } = answer;
  const area = answer.area.name === 'Tunisia' ? d.buTunisia : lang === 'ar' ? answer.area.name_ar : answer.area.name;
  /** @param {string} text @param {Record<string, unknown>} values */
  const fill = (text, values) => esc(text.replace(/\{(\w+)\}/g, (_, name) => String(values[name])));
  /** @param {any} list */
  const bars = (list) => `<table class="seasons kinds"><tbody>${list.map((/** @type {any} */ one) => `<tr${one.now ? ' class="now"' : ''}><th scope="row">${esc(one.name)}</th><td><svg aria-hidden="true" height="10"><rect height="10" width="${Number(one.value) || 0}%"/></svg></td><td>${ltr(`${esc(number(lang, one.value, 0))}%`)}</td></tr>`).join('')}</tbody></table>`;
  let html = '';
  if (chosen) {
    const about = { kind: names[chosen.id] ?? chosen.name, area, own: number(lang, chosen.own_website, 0), listed: number(lang, chosen.listed, 0) };
    html += chosen.own_website_pct === null
      ? `<p class="line"><b>${esc(about.kind)}, ${esc(area)}</b></p><p class="line">${fill(d.buFew, about)}</p>`
      : `<p class="figure">${ltr(`${esc(number(lang, chosen.own_website_pct, 0))}%`)} <small>${esc(d.buOwn)}</small></p><p class="line">${fill(d.buOf, about)}</p><p class="line"><b>${fill(d.buRank, { place: chosen.place_in_ranking, count: answer.kinds_ranked })}</b></p>`;
  }
  const rows = ranking.map((/** @type {any} */ one) => ({ name: names[one.id] ?? one.name, value: one.own_website_pct, place: one.place, now: one.id === chosen?.id }));
  if (chosen?.place_in_ranking && !rows.some((/** @type {any} */ one) => one.now)) rows.push({ name: names[chosen.id] ?? chosen.name, value: chosen.own_website_pct, now: true });
  if (all.own_website_pct !== null) rows.push({ name: d.buEvery, value: all.own_website_pct });
  html += `<p class="line"><b>${esc(d.buKinds)} · ${esc(area)}</b></p>${bars(rows)}`;
  if (chosen && answer.area.name === 'Tunisia' && chosen.by_governorate.length > 1) html += `<p class="line"><b>${esc(d.buRegions)}</b></p>${bars(chosen.by_governorate.map((/** @type {any} */ one) => ({ name: lang === 'ar' ? one.governorate_ar : one.governorate, value: one.own_website_pct })))}`;
  const past = answer.history;
  if (past?.months.length > 1) {
    const last = past.same_businesses.at(-1);
    /** @param {string} date */
    const when = (date) => day(lang, date, { day: 'numeric', month: 'short', year: 'numeric' });
    html += `<p class="line"><b>${esc(d.buMonths)} · ${esc(d.buTunisia)}</b></p><div class="wide">${table([d.buMonth, d.buShare, d.buListed], past.months.slice(-12).map((/** @type {any} */ one) => `<tr><th scope="row">${esc(when(one.release))}</th><td>${one.own_website_pct === null ? '–' : ltr(`${esc(number(lang, (one.own_website * 100) / one.listed, 1))}%`)}</td><td>${esc(number(lang, one.listed, 0))}</td></tr>`).join(''), 'rides field')}</div>
    ${last ? `<p class="line">${fill(d.buSame, { businesses: number(lang, last.businesses, 0), then: number(lang, last.with_website_then, 0), now: number(lang, last.with_website_now, 0), since: when(last.since), to: when(last.to) })}</p>` : ''}`;
  }
  return `${html}<p class="line"><b>${esc(d.buSelling)}</b></p><ul class="papers">${answer.selling_online.map((/** @type {any} */ one) => `<li><b>${ltr(esc(number(lang, one.value, one.value % 1 ? 1 : 0)))}</b>${one.id === 'named_pct' ? '' : ' '}${esc(/** @type {any} */ (d.buFacts)[one.id])} ${/^https:\/\//.test(one.link) ? `<small><a href="${esc(one.link)}">${esc(day(lang, one.reported))}</a></small>` : ''}</li>`).join('')}</ul>`;
}

/** What fact-checkers already said on a near subject. @param {any} answer @param {string} lang @param {Strings} t */
function rumour(answer, lang, t) {
  /** @param {any} item */
  const title = (item) => (/^https:\/\//.test(item.link) ? `<a href="${esc(item.link)}" dir="auto">${esc(item.title)}</a>` : esc(item.title));
  /** @param {any} item */
  const verdict = (item) => (item.verdict ? `<b>${esc(t.demo.ruVerdicts[/** @type {keyof Strings['demo']['ruVerdicts']} */ (item.verdict)])}</b>` : esc(t.demo.ruInTitle));
  return `${answer.found ? `<p class="line"><b>${esc(t.demo.ruChecks)}</b><br><small>${esc(t.demo.ruRead)}</small></p>
  <ul class="papers">${answer.checks.map((/** @type {any} */ item) => `<li>${title(item)}<br>${verdict(item)} <small>· ${ltr(esc(item.by))} · ${esc(day(lang, item.date))}</small></li>`).join('')}</ul>` : `<p class="line"><b>${esc(t.demo.ruNone)}</b></p>`}
  ${answer.signs.length ? `<p class="line"><b>${esc(t.demo.ruSigns)}</b></p><ul class="papers">${answer.signs.map((/** @type {any} */ item) => `<li>${esc(t.demo.ruSign[/** @type {keyof Strings['demo']['ruSign']} */ (item.sign)])}</li>`).join('')}</ul><p class="line"><small>${esc(t.demo.ruSignProof)}</small></p>` : ''}
  ${answer.headlines.length ? `<p class="line"><b>${esc(t.demo.ruPapers)}</b></p><ul class="papers">${answer.headlines.map((/** @type {any} */ item) => `<li>${title(item)} <small>· ${ltr(esc(item.paper))} · ${esc(day(lang, item.date))}</small></li>`).join('')}</ul>` : ''}
  ${answer.not_read.length ? `<p class="line"><small>${esc(t.demo.ruMissing)} ${ltr(esc(answer.not_read.join(', ')))}</small></p>` : ''}`;
}

/** Where a place is, on the open map. @param {{ lat: number, lon: number }} item @param {Strings} t */
export const mapLink = (item, t) => `<a href="https://www.openstreetmap.org/?mlat=${esc(item.lat)}&amp;mlon=${esc(item.lon)}#map=11/${esc(item.lat)}/${esc(item.lon)}">${esc(t.demo.map)}</a>`;
/** What to know about a governorate or a city. @param {any} item @param {string} lang @param {Strings} t */
export function placeFacts(item, lang, t) {
  const change = (item.population_2024 / item.population_2014 - 1) * 100;
  /** @type {[string, string][]} */
  const rows = [
    [t.demo.population, `${ltr(esc(number(lang, item.population_2024, 0)))} <small>${ltr(`${change > 0 ? '+' : ''}${esc(number(lang, change, 1))}%`)} ${esc(t.demo.since2014)}</small>`],
    [t.demo.area, `${ltr(`${esc(number(lang, Math.round(item.area_km2), 0))} km²`)} · ${mapLink(item, t)}`],
    [t.demo.density, `${ltr(esc(number(lang, item.people_per_km2, 0)))} ${esc(t.demo.perKm2)}`],
  ];
  if (item.region)
    rows.push([t.demo.region, esc(t.demo.regions[item.region] ?? item.region)], [t.demo.neighbours, esc((lang === 'ar' ? item.neighbours_ar : item.neighbours).join(lang === 'ar' ? '، ' : ', '))], [t.demo.phone, ltr(esc(item.phone_prefix))]);
  return `<div class="wide">${facts(rows)}</div>`;
}
/** The governorates side by side, the most people first. @param {any[]} list @param {string} lang @param {Strings} t */
export const compare = (list, lang, t) =>
  table([t.demo.governorate, t.demo.population, t.demo.since2014, 'km²', t.demo.code], [...list].sort((a, b) => b.population_2024 - a.population_2024).map((item) => `<tr><td>${esc(lang === 'ar' ? item.governorate_ar : item.governorate)}</td><td>${ltr(esc(number(lang, item.population_2024, 0)))}</td><td>${ltr(`${item.population_2024 > item.population_2014 ? '+' : ''}${esc(number(lang, (item.population_2024 / item.population_2014 - 1) * 100, 1))}%`)}</td><td>${ltr(esc(number(lang, Math.round(item.area_km2), 0)))}</td><td>${ltr(esc(item.main_code))}</td></tr>`).join(''), 'compare');

/** @param {any} answer @param {string} lang @param {Strings} t */
function places(answer, lang, t) {
  if (answer.distance) {
    const { from, to, km, direction } = answer.distance;
    /** @param {any} item */
    const end = (item) => esc(lang === 'ar' ? item.name_ar : item.name);
    return `<p class="figure">${ltr(`${[from, to].some((item) => item.position !== 'town') ? '≈ ' : ''}${esc(number(lang, km, km < 10 ? 1 : 0))} km`)} <small>${end(from)} ${lang === 'ar' ? '←' : '→'} ${end(to)}</small></p><p class="line">${esc(t.demo.straight)} · ${esc(t.demo.winds[direction] ?? direction)}</p>`;
  }
  if (answer.matched === 'country') return compare(answer.governorates, lang, t);
  /** @param {any} item @param {'city' | 'governorate'} what */
  const name = (item, what) => esc(lang === 'ar' ? item[`${what}_ar`] : item[what]);
  /** @param {any} city @param {string} code */
  const mark = (city, code) => ltr(code === city.main_code ? `<b>${esc(code)}</b>` : esc(code));
  const [first] = answer.cities;
  const whole = answer.matched === 'governorate';
  const title = answer.main_code ? `<p class="figure">${ltr(esc(answer.main_code))} <small>${name(first, whole ? 'governorate' : 'city')} · ${esc(t.demo.centre)}</small></p>` : '';
  if (whole)
    return `${title}${placeFacts(answer.governorates[0], lang, t)}${table([t.demo.city, t.demo.population, t.demo.codes], answer.cities.map((/** @type {any} */ city) => `<tr><td>${name(city, 'city')}</td><td>${ltr(esc(number(lang, city.population_2024, 0)))}</td><td>${city.codes.map((/** @type {any} */ item) => mark(city, item.code)).join(' · ')}</td></tr>`).join(''), 'postal cities')}`;
  return `${title}${answer.cities.map((/** @type {any} */ city) => `<p class="line"><b>${name(city, 'city')}</b> · ${name(city, 'governorate')}</p>
  ${answer.matched === 'city' ? placeFacts(city, lang, t) : ''}${city.imadas.length ? `<p class="line">${esc(t.demo.imadas)}: ${esc(city.imadas.map((/** @type {any} */ item) => (lang === 'ar' ? item.imada_ar : item.imada)).join(lang === 'ar' ? '، ' : ', '))}</p>` : ''}${city.codes.length ? table([t.demo.code, t.demo.areas], city.codes.map((/** @type {any} */ item) => `<tr><td>${mark(city, item.code)}</td><td><bdi>${esc(item.places.join(', '))}</bdi>${item.more_places && answer.matched !== 'place' ? ` <small>+ ${esc(item.more_places)} ${esc(t.demo.others)}</small>` : ''}</td></tr>`).join(''), 'postal') : `<p class="line">${esc(t.demo.noCode)}</p>`}`).join('')}
  ${answer.nearest.length ? `<p class="line">${esc(t.demo.nearest)}: ${answer.nearest.map((/** @type {any} */ item) => `${name(item, 'city')} ${ltr(`${esc(number(lang, item.km, item.km < 10 ? 1 : 0))} km`)}`).join(lang === 'ar' ? '، ' : ', ')}</p>` : ''}
  ${answer.more_codes ? `<p class="line">+ ${esc(answer.more_codes)} ${esc(t.demo.others)}</p>` : ''}`;
}

/** Towns and roads a line passes. The tool names roads in English. @param {any} item @param {string} lang @param {Strings} t */
const passing = (item, lang, t) => item.via.map((/** @type {string} */ name, /** @type {number} */ i) => esc(name === 'motorway' ? t.demo.motorway : name === 'main road' ? t.demo.mainRoad : name.startsWith('road ') ? `${t.demo.road} ${name.slice(5)}` : lang === 'ar' ? item.via_ar[i] : name)).join(lang === 'ar' ? '، ' : ', ');
/** Louage lines, with the official fare and the estimate. @param {{ name: string, item: any, official: number[], now: number[] }[]} rows Names are HTML already. @param {string} lang @param {Strings} t */
export const fares = (rows, lang, t) =>
  table([t.demo.line, t.demo.fare2020, `≈ ${t.demo.estimated}`], rows.map(({ name, item, official, now }) => `<tr><td>${name}${item.via?.length ? ` <small>${esc(t.demo.via)} ${passing(item, lang, t)}</small>` : ''}</td>${[official, now].map((list) => `<td>${ltr(list.map((value) => esc(number(lang, value, 3))).join(' / '))}</td>`).join('')}</tr>`).join(''), 'fares');

/** @param {any} answer @param {string} lang @param {Strings} t */
function louage(answer, lang, t) {
  const arrow = lang === 'ar' ? '←' : '→';
  /** @param {any} item @param {string} what */
  const name = (item, what) => esc(lang === 'ar' ? item[`${what}_ar`] : item[what]);
  if (!answer.fares.length)
    return `<p class="line"><b>${esc(t.demo.noLine)}</b></p>${answer.with_change.length ? fares(answer.with_change.map((/** @type {any} */ item) => ({ name: `${esc(t.demo.changeAt)} ${name(item, 'at')}`, item, official: [item.official_2020], now: [item.estimated_now] })), lang, t) : `<p class="line">${esc(t.demo.noChange)}</p>`}`;
  const [first] = answer.fares;
  const ends = new Set(answer.fares.map((/** @type {any} */ item) => item.to));
  const one = ends.size === 1 && answer.fares.every((/** @type {any} */ item) => item.from === first.from);
  const all = answer.fares.flatMap((/** @type {any} */ item) => item.prices.map((/** @type {any} */ price) => price.estimated_now));
  const range = [...new Set([Math.min(...all), Math.max(...all)])];
  const rows = answer.fares.map((/** @type {any} */ item) => ({ name: `${name(item, 'from')} ${arrow} ${name(item, 'to')}`, item, official: item.prices.map((/** @type {any} */ price) => price.official_2020), now: item.prices.map((/** @type {any} */ price) => price.estimated_now) }));
  return `${one ? `<p class="figure">${ltr(`≈ ${range.map((value) => esc(number(lang, value, 3))).join(' – ')} <small>TND</small>`)} <small>${esc(t.demo.estimated)}</small></p>` : ''}
  ${fares(rows, lang, t)}${answer.more_fares ? `<p class="line">+ ${esc(answer.more_fares)} ${esc(t.demo.moreLines)}</p>` : ''}`;
}

/** The minutes between two at peak times. @param {any} item @param {Strings} t */
const wait = (item, t) => (item.peak_minutes ? esc(t.demo.every).replace('{n}', ltr(esc(item.peak_minutes))) : '–');
/** @param {any} item @param {string} lang */
const badge = (item, lang) => ltr(`<b>${esc(lang === 'ar' ? item.line_ar : item.line)}</b>`);
/** Metro, TGM and bus lines, one row a direction: the first and last one, and how often. @param {any[]} items @param {string} lang @param {Strings} t */
export const cityLines = (items, lang, t) => {
  const arrow = lang === 'ar' ? '←' : '→';
  /** @param {any} item @param {string} what */
  const name = (item, what) => esc((lang === 'ar' ? item[`${what}_ar`] : item[what]) ?? '…');
  /** @param {any} times */
  const cells = (times) => [times.first, times.last].map((time) => `<td>${time ? ltr(esc(time)) : '–'}</td>`).join('');
  return table([t.demo.line, t.demo.first, t.demo.last, t.demo.peak], items.map((item) =>
    item.board
      ? `<tr><td>${badge(item, lang)} ${name(item, 'board')} ${arrow} ${name(item, 'alight')} <small>${ltr(esc(item.stops_on_the_way))} ${esc(t.demo.stops)}</small></td>${cells(item[item.way])}<td>${wait(item, t)}</td></tr>`
      : `<tr><td>${badge(item, lang)} ${name(item, 'centre_end')} ${arrow} ${name(item, 'outer_end')}</td>${cells(item.from_centre)}<td rowspan="2">${wait(item, t)}</td></tr><tr><td>${name(item, 'outer_end')} ${arrow} ${name(item, 'centre_end')}</td>${cells(item.to_centre)}</tr>`).join(''), 'city');
};

/** @param {any} answer @param {string} lang @param {Strings} t */
function metro(answer, lang, t) {
  const comma = lang === 'ar' ? '، ' : ', ';
  const more = answer.more_lines ? `<p class="line">+ ${esc(answer.more_lines)} ${esc(t.demo.moreLines)}</p>` : '';
  if (answer.lines.length) {
    const [only, ...others] = answer.lines;
    const stops = others.length ? [] : lang === 'ar' ? only.stops_ar : only.stops;
    return `${cityLines(answer.lines, lang, t)}${stops.length ? `<p class="line">${esc(t.demo.allStops)}: ${esc(stops.join(comma))}</p>` : ''}${more}`;
  }
  if (answer.direct.length) return `${cityLines(answer.direct, lang, t)}${more}`;
  if (!answer.with_change.length) return `<p class="line"><b>${esc(t.demo.noWay)}</b></p>`;
  return answer.with_change.map((/** @type {any} */ way) => `<p class="line"><b>${esc(t.demo.changeAt)} ${esc((lang === 'ar' ? way.change_at_ar : way.change_at).join(comma))}</b></p>${cityLines(way.legs, lang, t)}`).join('');
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function coaches(answer, lang, t) {
  const next = answer.next_service;
  const list = answer.coaches.length ? answer.coaches : next ? [next.first_coach] : [];
  const long = /** @type {const} */ ({ weekday: 'long', day: 'numeric', month: 'long' });
  /** @param {any} item @param {string} what */
  const name = (item, what) => esc(lang === 'ar' ? item[`${what}_ar`] : item[what]);
  /** @param {any} item */
  const row = (item) => `<tr><td>${ltr(esc(item.departs))}</td><td>${ltr(esc(item.arrives))}${item.arrives_next_day ? ` <small>${esc(t.demo.nextDay)}</small>` : ''}</td>
    <td>${ltr(`${Math.floor(item.duration_min / 60)} h ${String(item.duration_min % 60).padStart(2, '0')}`)}</td><td>${ltr(esc(item.line))}</td></tr>`;
  const [first] = list;
  return `<p class="line">${first ? `<b>${name(first, 'from')} ${lang === 'ar' ? '←' : '→'} ${name(first, 'to')}</b> · ` : ''}${esc(day(lang, answer.date, long))}</p>
  ${answer.coaches.length ? '' : `<p class="line">${esc(t.demo.noCoach)}${next ? ` ${esc(t.demo.nextTrain)} ${esc(day(lang, next.date, long))}` : ''}</p>`}
  ${first ? `${table([t.demo.departs, t.demo.arrives, t.demo.duration, t.demo.line], list.map(row).join(''), 'rides')}<p class="line">${esc(t.demo.ticket)} ${ltr(`${esc(number(lang, first.price_about, 1))} TND`)} · ${ltr(`${esc(first.km)} km`)}</p>` : ''}
  ${answer.more_coaches ? `<p class="line">+ ${esc(answer.more_coaches)} ${esc(t.demo.more)}</p>` : ''}`;
}

/** One row for each way to travel, then the stops and the later departures. @param {any} answer @param {string} lang @param {Strings} t */
function trip(answer, lang, t) {
  const d = t.demo;
  const ways = /** @type {Record<string, string>} */ (d.ways);
  const long = /** @type {const} */ ({ weekday: 'long', day: 'numeric', month: 'long' });
  /** @param {any} price */
  const cost = (price) => ltr(`${[...new Set([price.dinars, price.up_to])].map((value) => esc(number(lang, value, value % 1 ? 1 : 0))).join(' – ')} TND`);
  /** @param {number} minutes */
  const time = (minutes) => ltr(`${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`);
  const { shortest } = answer;
  /** @param {any} item */
  const row = (item) => {
    const [first] = item.departures;
    return `<tr><th scope="row">${esc(ways[item.mode])}${answer.cheapest === item.mode ? ` <small>${esc(d.cheapest)}</small>` : ''}</th>
    <td>${first ? `${ltr(`${esc(first.departs)} → ${esc(first.arrives)}`)}${item.date === answer.date ? '' : ` <small>${esc(day(lang, item.date, { day: 'numeric', month: 'short' }))}</small>`}${first.arrives_next_day ? ` <small>${esc(d.nextDay)}</small>` : ''}` : esc(d.whenFull)}</td>
    <td>${first ? time(first.duration_min) : '–'}</td><td>${item.price ? cost(item.price) : esc(d.noPrice)}</td></tr>`;
  };
  /** @param {any} item */
  const more = (item) => {
    const later = item.departures.slice(1).map((/** @type {any} */ one) => ltr(esc(one.departs)));
    const parts = [`<bdi>${esc(item.from)}</bdi> ${lang === 'ar' ? '←' : '→'} <bdi>${esc(item.to)}</bdi>`, ...(later.length ? [`${esc(d.also)} ${later.join(', ')}${item.more_departures ? ` ${ltr(`+${esc(item.more_departures)}`)}` : ''}`] : []), ...(item.night_departures ? [`${ltr(`+${esc(item.night_departures)}`)} ${esc(d.nightRides)}`] : []), ...(item.change_at ? [`${esc(d.changeAt)} ${esc(item.change_at)}`] : [])];
    return [ways[item.mode], parts.join(' · ')];
  };
  const reasons = /** @type {Record<string, string>} */ (d.noWays);
  return `<p class="line"><b>${ltr(`${esc(answer.from)} → ${esc(answer.to)}`)}</b> · ${esc(day(lang, answer.date, long))}</p>
  ${strikesThen(answer.strikes, lang, t)}
  ${table([d.way, d.departs, d.duration, d.about], answer.options.map(row).join(''), 'ways')}
  ${shortest ? `<p class="line">${esc(d.shortest)} <b>${esc(ways[shortest.mode])}, ${ltr(esc(shortest.departs))}</b> · ${time(shortest.duration_min)}${shortest.date === answer.date ? '' : ` · ${esc(day(lang, shortest.date, { day: 'numeric', month: 'short' }))}`}</p>` : ''}
  <div class="wide next">${facts([...answer.options.map(more), ...answer.unavailable.map((/** @type {any} */ item) => [ways[item.mode], esc(reasons[item.reason])])])}</div>`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function pharmacy(answer, lang, t) {
  /** Digits only, so nothing else can get into the link. @param {any} phone */
  const call = (phone) => (phone ? `<a href="tel:${String(phone).replace(/[^+\d]/g, '')}">${ltr(esc(String(phone).replace(/^\+216(\d{2})(\d{3})(\d{3})$/, '$1 $2 $3')))}</a>` : esc(t.demo.noPhone));
  const [first] = answer.pharmacies;
  /** @param {any} item @returns {[string, string]} */
  const row = (item) => [item.name, `<b>${call(item.phone)}</b> <small><span dir="auto">${esc(item.address ?? item.area)}</span>${item.km === null ? '' : ' · ' + ltr(`${esc(number(lang, item.km, 1))} km`)}</small>`];
  return `<p class="line"><b>${esc(t.demo.openNow[/** @type {'night' | 'duty' | 'day'} */ (answer.service)])} · ${esc(answer.place)}</b>${first?.open_until ? ` · ${esc(t.demo.until)} ${ltr(esc(first.open_until))}` : ''}</p>
  <div class="wide next">${facts(answer.pharmacies.map(row))}</div>
  <p class="line">${answer.more ? `+ ${esc(answer.more)} ${esc(t.demo.others)} · ` : ''}${esc(t.demo.siteChecked)} ${ltr(esc(answer.site_checked))}</p>`;
}

/** One notice of a cut: what and when, then the article. @param {any} item @param {string} lang @param {Strings} t @returns {[string, string]} */
function cutRow(item, lang, t) {
  const d = t.demo;
  const short = /** @type {const} */ ({ day: 'numeric', month: 'short' });
  /** @param {string} url */
  const safe = (url) => (/^https:\/\//.test(url) ? esc(url) : '#');
  return [
    `${d.supplies[/** @type {'water' | 'power' | 'both'} */ (item.kind)]} · ${day(lang, item.published, short)}`,
    `<a href="${safe(item.link)}"><span dir="auto">${esc(item.title)}</span></a><br><small>${[...(item.places.length ? [`<span dir="auto">${esc(item.places.join(', '))}</span>`] : [esc(d.cutsElsewhere)]), ...(item.last_day_named ? [`${esc(d.cutLast)} ${esc(day(lang, item.last_day_named, short))}${item.day_passed ? ` <b>(${esc(d.cutPassed)})</b>` : ''}`] : []), esc(item.paper)].join(' · ')}</small>`,
  ];
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function cuts(answer, lang, t) {
  const d = t.demo;
  /** @param {string} number */
  const call = (number) => `<a href="tel:${number}">${ltr(number.replace(/(\d{2})(\d{3})(\d{3})/, '$1 $2 $3'))}</a>`;
  const rows = [...answer.notices.slice(0, 5), ...answer.elsewhere.slice(0, 2)];
  return `${answer.found ? '' : `<p class="line"><b>${esc(d.noCuts)}</b></p>`}
  ${rows.length ? `<div class="wide next">${facts(rows.map((item) => cutRow(item, lang, t)))}</div>` : ''}
  <p class="line">${esc(d.cutNow)} ${ltr(`SONEDE ${call('80100319')}`)} · ${ltr(`STEG ${call('80100444')}`)} · <a href="https://winodhaw.com/coupures">${esc(d.cutMap)}</a></p>`;
}

/** @param {any} item @param {string} lang @param {Strings} t @returns {[string, string]} */
function strikeRow(item, lang, t) {
  const d = t.demo;
  /** @param {string} date */
  const short = (date) => esc(day(lang, date, { day: 'numeric', month: 'short' }));
  const when = item.first_day ? `${short(item.first_day)}${item.last_day === item.first_day ? '' : ` – ${short(item.last_day)}`}` : esc(d.stNoDay);
  return [d.stSectors[/** @type {keyof Strings['demo']['stSectors']} */ (item.sector)], `<b>${when}</b>${item.status === 'called_off' ? ` · <b>${esc(d.stOff)}</b>` : ''}<br><a href="${/^https:\/\//.test(item.link) ? esc(item.link) : '#'}"><span dir="auto">${esc(item.title)}</span></a><br><small>${[...(item.places.length ? [`<span dir="auto">${esc(item.places.join(', '))}</span>`] : []), `<bdi>${esc(item.paper)}</bdi>`, short(item.published)].join(' · ')}</small>`];
}

/** @param {any} answer @param {string} lang @param {Strings} t */
const strikes = (answer, lang, t) => `${answer.found ? '' : `<p class="line"><b>${esc(t.demo.stNone)}</b></p>`}
  ${answer.strikes.length ? `<div class="wide next">${facts(answer.strikes.slice(0, 6).map((/** @type {any} */ item) => strikeRow(item, lang, t)))}</div>` : ''}`;

/** The strikes of one day, inside another answer. @param {any} read @param {string} lang @param {Strings} t */
const strikesThen = (read, lang, t) => (read?.list.length ? `<p class="line"><b>${esc(t.demo.stTitle)}</b></p><div class="wide next">${facts(read.list.map((/** @type {any} */ item) => strikeRow(item, lang, t)))}</div>` : `<p class="line">${esc(read ? t.demo.stDay : t.demo.stUnread)}</p>`);

/** @param {any} answer @param {string} lang @param {Strings} t */
function history(answer, lang, t) {
  const d = t.demo;
  const short = /** @type {const} */ ({ day: 'numeric', month: 'short', year: 'numeric' });
  /** @param {number} value */
  const count = (value) => ltr(esc(number(lang, value, 0)));
  /** @param {any} item */
  const row = (item) => `<tr><td>${esc(day(lang, `${item.month}-01`, { month: 'long', year: 'numeric' }))}<br><small>${item.read_in.length ? `<bdi>${esc(item.read_in.join(', '))}</bdi>` : esc(d.htPart)}</small></td><td>${count(item.water)}</td><td>${count(item.power)}</td></tr>`;
  const where = answer.governorate ? `<bdi>${esc(answer.naming_place === null ? answer.place : answer.governorate)}</bdi>` : esc(d.htAll);
  return `<p class="figure">${count(answer.announced)} <small>${esc(d.htAnnounced)}</small></p>
  <p class="line">${where} · ${esc(day(lang, answer.from, short))} – ${esc(day(lang, answer.to, short))}${answer.naming_place === null ? '' : ` · <b>${count(answer.naming_place)}</b> ${esc(d.htNaming)} (<bdi>${esc(answer.place)}</bdi>)`}</p>
  ${answer.announced ? table([d.htMonth, d.supplies.water, d.supplies.power], answer.by_month.map(row).join(''), 'scores') : `<p class="line"><b>${esc(d.htNone)}</b></p>`}
  ${answer.by_governorate.length ? table([d.htGovernorate, d.htAnnounced], answer.by_governorate.slice(0, 6).map((/** @type {any} */ item) => `<tr><td><bdi>${esc(item.governorate)}</bdi></td><td>${count(item.announced)}</td></tr>`).join(''), 'scores') : ''}
  ${answer.latest.length ? `<p class="line"><b>${esc(d.htLatest)}</b></p><div class="wide next">${facts(answer.latest.slice(0, 4).map((/** @type {any} */ item) => cutRow(item, lang, t)))}</div>` : ''}
  <p class="line">${answer.papers.map((/** @type {any} */ one) => `<bdi>${esc(one.paper)}</bdi> · ${esc(day(lang, one.since, short))} – ${esc(day(lang, one.read, short))}`).join('<br>')}</p>`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function university(answer, lang, t) {
  const d = t.demo;
  const own = answer.results.some((/** @type {any} */ item) => item.your_score !== null);
  const several = new Set(answer.results.map((/** @type {any} */ item) => item.programme)).size > 1;
  /** @param {number | null} value */
  const score = (value) => (value === null ? '' : ltr(esc(number(lang, value, 2))));
  /** @param {any} item */
  const row = (item) => {
    const name = esc(item[`programme${lang === 'en' ? '' : `_${lang}`}`]);
    const only = item.for ? ` (${esc(item.for === 'women' ? d.womenOnly : d.menOnly)})` : '';
    const institute = esc(lang === 'ar' ? item.institute_ar : item.institute);
    return `<tr><td>${several ? `<b>${name}</b>${only}<br><small>${institute}</small>` : `${institute}${only}`} <small>${ltr(esc(item.code))}</small></td><td>${item.last_score === null ? `<small>${esc(d.placesLeft)}</small>` : `<b>${score(item.last_score)}</b>`}</td><td>${score(item.last_score_before)}</td>${own ? `<td>${score(item.your_score)}</td>` : ''}</tr>`;
  };
  const shown = answer.results.slice(0, 8);
  const rest = answer.results.length - shown.length + answer.more;
  return `<table class="scores"><thead><tr><th scope="col">${several ? esc(d.study) : `<bdi>${esc(answer.results[0][`programme${lang === 'en' ? '' : `_${lang}`}`])}</bdi>`}</th><th scope="col">${esc(answer.year)}</th><th scope="col">${esc(answer.year - 1)}</th>${own ? `<th scope="col">${esc(d.yourScore)}</th>` : ''}</tr></thead><tbody>${shown.map(row).join('')}</tbody></table>
  ${rest ? `<p class="line">+ ${esc(rest)} ${esc(d.moreChoices)}</p>` : ''}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function school(answer, lang, t) {
  const d = t.demo;
  const short = /** @type {const} */ ({ weekday: 'short', day: 'numeric', month: 'short' });
  /** @param {any} item @param {string} what */
  const name = (item, what) => (lang === 'en' ? item[what] : item[`${what}_${lang}`]);
  /** @param {string} from @param {string} to */
  const span = (from, to) => `${esc(day(lang, from, short))}${to === from ? '' : ` – ${esc(day(lang, to, short))}`}`;
  if (answer.bac_timetable) {
    const days = [...new Set(answer.bac_timetable.map((/** @type {any} */ item) => item.date))];
    return `<p class="line"><b>${esc(d.bacPapers)}</b> · ${esc(d.toConfirm)}</p><div class="wide">${facts(days.map((date) => [day(lang, date, short), answer.bac_timetable.filter((/** @type {any} */ item) => item.date === date).map((/** @type {any} */ item) => `${esc(name(item, 'subject'))} <small>${ltr(`${esc(item.starts)}–${esc(item.ends)}`)}</small>`).join('<br>')]))}</div>`;
  }
  // Schools have many dates of their own: the public holidays have their own lookup.
  const list = answer.coming.filter((/** @type {any} */ item) => answer.who === 'university' || item.kind !== 'public_holiday');
  const status = d.schoolDays[/** @type {keyof typeof d.schoolDays} */ (answer.that_day)];
  return `<p class="line"><b>${esc(status)}</b>${answer.back_on ? ` ${esc(d.backOn)} ${esc(day(lang, answer.back_on, short))}.` : ''}</p>
  <div class="wide">${facts(list.slice(0, 12).map((/** @type {any} */ item) => [name(item, 'name'), `${span(item.from, item.to)}${item.confirmed ? '' : ` <small>${esc(d.toConfirm)}</small>`}`]))}</div>
  ${list.length > 12 ? `<p class="line">+ ${esc(list.length - 12)}</p>` : ''}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function student(answer, lang, t) {
  const d = t.demo;
  /** @param {number} value @param {number} [digits] */
  const dinars = (value, digits = 0) => ltr(`${esc(number(lang, value, digits))} TND`);
  const { income_check: check, apply, housing, meals, office } = answer;
  /** @type {[string, string][]} */
  const rows = [];
  for (const item of answer.scholarships) {
    rows.push([answer.scholarships.length > 1 ? d.studyYears[/** @type {keyof typeof d.studyYears} */ (item.year_of_study)] : d.grant, `<b>${dinars(item.per_year)}</b> ${esc(d.yearly)} <small>${dinars(item.per_month)} ${esc(d.aMonth)}</small>`]);
    if (item.loan_per_year !== null) rows.push([d.loan, `${dinars(item.loan_per_year)} ${esc(d.yearly)}`]);
  }
  if (check) rows.push([d.countedIncome, `${dinars(check.counted)} <small>/ ${dinars(check.limit)}</small>`]);
  if (apply) rows.push([d.applyBy, esc(day(lang, apply.online_until))], [d.fileBy, esc(day(lang, apply.post_until))]);
  rows.push([d.aBed, `${dinars(housing.per_month)} ${esc(d.aMonth)}`], [d.restaurant, `${dinars(meals.meal, 3)} ${esc(d.aMeal)}`]);
  if (office) rows.push([d.office, `${esc(lang === 'ar' ? office.name_ar : office.name)} <small>${ltr(esc(office.phone))}</small>`]);
  return `${check ? `<p class="line"><b>${esc(d.incomeResults[/** @type {keyof typeof d.incomeResults} */ (check.result)])}</b></p>` : ''}<div class="wide">${facts(rows)}</div>`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function banks(answer, lang, t) {
  const d = t.demo;
  return answer.fees.map((/** @type {any} */ item) => {
    /** @param {number} value */
    const price = (value) => ltr(`${esc(number(lang, value, Number.isInteger(value) ? 0 : 3))} ${item.unit === 'percent' ? '%' : 'TND'}`);
    const after = item.unit === 'dinars_a_year' ? ` <small>${esc(d.perYear)}</small>` : '';
    const before = item.kind === 'maximum' ? `<small>${esc(d.upTo)}</small> ` : '';
    /** @param {any} bank */
    const cell = (bank) => {
      if (bank.fee !== null) return `${before}<b>${price(bank.fee)}</b>${after}`;
      const declared = String(bank.text).split(' ')[0] ?? '';
      return declared.endsWith('%') ? `<b>${ltr(esc(declared))}</b> <small>${esc(d.ofAmount)}</small>` : `${ltr(`${esc(declared)} TND`)} <small>${esc(d.notRanked)}</small>`;
    };
    const rows = item.banks.map((/** @type {any} */ bank) => [lang === 'ar' ? bank.name_ar : bank.name, cell(bank)]);
    if (item.rank) rows.push([d.lowerElsewhere, esc(item.rank.cheaper)], [d.atNoBank, `${price(item.rank.lowest)} – ${price(item.rank.highest)}`]);
    const none = item.not_declared.length ? `<p class="line"><small>${esc(d.notDeclared)}: ${esc(item.not_declared.join(', '))}</small></p>` : '';
    return `<p class="line"><b>${esc(d.bankServices[/** @type {keyof typeof d.bankServices} */ (item.service)])}</b> <small>${esc(item.kind === 'maximum' ? d.dearestOnly : '')} ${esc(d.beforeTax)}</small></p><div class="wide">${facts(rows)}</div>${none}`;
  }).join('');
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function plans(answer, lang, t) {
  const d = t.demo;
  if (!answer.plans.length) return `<p class="line"><b>${esc(d.noPlan)}</b></p>`;
  /** @param {number} value */
  const price = (value) => ltr(`${esc(number(lang, value, Number.isInteger(value) ? 0 : Math.abs(value * 10 - Math.round(value * 10)) < 1e-6 ? 1 : 2))} TND`);
  /** @param {any} plan */
  const details = (plan) => {
    if (plan.type === 'bundle') return `${esc(plan.gigabytes)} ${esc(d.gb)} · ${price(plan.pay_at_once)} ${esc(d.paidAtOnce)} · ${esc(plan.days)} ${esc(d.forDays)}`;
    const size = plan.type === 'contract' ? `${esc(plan.gigabytes)} ${esc(d.gb)} · ${esc(d.contractCalls)}` : '';
    const fee = plan.connection_fee === null ? '' : `${esc(d.connection)} ${price(plan.connection_fee)}`;
    const offer = plan.promotion ? `${esc(d.planUntil)} ${esc(day(lang, plan.promotion.until))}, ${esc(d.thenPrice)} ${price(plan.promotion.normal_per_month)}` : '';
    return [size, `${esc(plan.commitment_months)} ${esc(d.planMonths)}`, fee, offer].filter(Boolean).join(' · ');
  };
  const rows = answer.plans.map((/** @type {any} */ plan) => [
    `${lang === 'ar' ? plan.operator_ar : plan.operator}${plan.checked === 'search' ? ' *' : ''}`,
    `<b>${price(plan.per_month)}</b> ${esc(d.aMonthShort)}${plan.mbps === null ? '' : ` · ${ltr(esc(plan.name))}`}<br><small>${details(plan)}</small>`,
  ]);
  if (answer.more) rows.push([d.morePlans, esc(answer.more)]);
  const star = answer.plans.some((/** @type {any} */ plan) => plan.checked === 'search') ? `<p class="line"><small>${esc(d.quoted)}</small></p>` : '';
  return `<div class="wide">${facts(rows)}</div>${star}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function customs(answer, lang, t) {
  const d = t.demo;
  /** @type {any} */
  const words = d;
  /** @param {number} value */
  const dinars = (value) => ltr(`${esc(number(lang, value, 0))} TND`);
  /** @type {[string, string][]} */
  const rows = [];
  if (answer.tax_free_up_to !== null) rows.push([d.cusFree, dinars(answer.tax_free_up_to)]);
  if (answer.above_it) rows.push([d.cusOver, dinars(answer.above_it)]);
  for (const item of answer.choices)
    rows.push([item.choice === 'total' ? d.cusTotal : d.cusPartial, `<b>${ltr(item.pay_percent === null ? '25–30%' : `${esc(item.pay_percent)}%`)}</b> ${esc(d.cusOfDuties)}<br><small>${esc(item.can_sell ? d.cusSale : d.cusNoSale)}</small>`]);
  for (const item of answer.dates) rows.push([words.cusDates[item.what], esc(day(lang, item.date))]);
  if (answer.cash) {
    const { cash } = answer;
    rows.push([d.cusDeclare, `${dinars(cash.declare_from)}${cash.must_declare === null ? '' : `<br><small>${esc(cash.must_declare ? d.cusMust : d.cusNeedNot)}</small>`}`], [d.cusBack, dinars(cash.declare_to_take_back_over)], [d.cusMost, dinars(cash.take_back_most)]);
  }
  for (const [id, amount] of Object.entries(answer.allowed ?? {})) rows.push([words.cusAllowed[id], `${esc(amount)}${id.endsWith('grams') ? ` ${esc(d.cusGram)}` : id.endsWith('litres') ? ` ${esc(d.cusLitre)}` : ''}`]);
  /** @param {string} rule */
  const wording = (rule) => words.cusRules[`${rule}${answer.topic === 'household' ? '_home' : answer.topic === 'car' ? '_car' : ''}`] ?? words.cusRules[rule];
  const checks = answer.checks.map((/** @type {any} */ check) => [wording(check.rule), check.met === null ? `<small>${esc(d.cusAsk)}</small>` : `<b>${esc(check.met ? d.cusMet : d.cusNotMet)}</b>`]);
  return `${words.cusResults[answer.result] ? `<p class="line"><b>${esc(words.cusResults[answer.result])}</b></p>` : ''}${checks.length ? `<div class="wide">${facts(checks)}</div>` : ''}<div class="wide">${facts(rows)}</div>`;
}

/** @type {Record<string, [en: string, fr: string, ar: string]>} */
const extraFoods = { chicken: ['ready-to-cook chicken, 1 kg', 'poulet prêt à cuire, 1 kg', 'دجاج جاهز للطبخ، 1 كغ'], turkey: ['turkey escalope, 1 kg', 'escalope de dinde, 1 kg', 'شرائح الديك الرومي، 1 كغ'], beef: ['boneless beef, 1 kg', 'viande bovine sans os, 1 kg', 'لحم بقري دون عظم، 1 كغ'], water_05: ['a 0.5 L bottle of water', 'eau, 0,5 L', 'قارورة ماء 0.5 لتر'], water_1: ['a 1 L bottle of water', 'eau, 1 L', 'قارورة ماء 1 لتر'], water_15: ['a 1.5 L bottle of water', 'eau, 1,5 L', 'قارورة ماء 1.5 لتر'], water_2: ['a 2 L bottle of water', 'eau, 2 L', 'قارورة ماء 2 لتر'] };
/** @param {string} id @param {string} lang @param {Strings} t @returns {string} */
const foodName = (id, lang, t) => t.demo.foods[/** @type {keyof Strings['demo']['foods']} */ (id)] ?? extraFoods[id]?.[lang === 'fr' ? 1 : lang === 'ar' ? 2 : 0] ?? id;

/** @param {any} answer @param {string} lang @param {Strings} t */
function check(answer, lang, t) {
  const d = t.demo;
  /** @type {any} */
  const words = d;
  const { product, fixed, ceiling, margin, wholesale, announced } = answer;
  /** @param {string} iso */
  const date = (iso) => day(lang, iso, { day: 'numeric', month: 'long', year: 'numeric' });
  /** @param {string} iso */
  const month = (iso) => day(lang, `${iso}-01`, { month: 'long', year: 'numeric' });
  /** @param {number} value */
  const price = (value) => dinars(lang, value);
  /** @type {[string, string][]} */
  const rows = [];
  if (fixed) rows.push([d.ckFixed, `<b>${price(fixed.dinars)}</b><br><small>${fixed.confirmed ? `${esc(d.confirmed)} ${esc(month(fixed.confirmed))}` : esc(d.oldList)}</small>`]);
  if (ceiling) rows.push([d.ckMax, `<b>${price(ceiling.dinars)}</b><br><small>${esc(words.ckMaxWhen[ceiling.status].replace('{from}', date(ceiling.from)).replace('{until}', ceiling.until ? date(ceiling.until) : ''))}</small>`]);
  if (margin) {
    rows.push([d.ckMargin, `<b>${ltr(`${esc(number(lang, margin.percent, 0))}%`)}</b><br><small>${esc(d.ckMarginWhen.replace('{date}', date(margin.ordered)))}</small>`]);
    if (margin.most !== null) rows.push([d.ckMost, `<b>${price(margin.most)}</b>${margin.quoted_most === null ? '' : `<br><small>${esc(d.ckQuoted).replace('{price}', () => price(margin.quoted_most)).replace('{percent}', esc(margin.quoted_percent))}</small>`}`]);
    else rows.push([d.ckNeeds, `<b>${price(margin.trader_paid_at_least)}</b> ${esc(d.ckOrMore)}`]);
  }
  if (wholesale) rows.push([d.ckMarket, `${price(wholesale.dinars)} · ${esc(month(wholesale.month))}<br><small>${esc(d.ckWithMargin).replace('{price}', () => price(wholesale.with_margin))}</small>`]);
  if (announced) rows.push([d.ckSale, `${price(announced.dinars)}${announced.to === null ? '' : ` – ${price(announced.to)}`}<br><small>${esc(d.ckSaleOn.replace('{from}', date(announced.from)).replace('{until}', date(announced.until)))}</small>`]);
  const news = (answer.news ?? []).slice(0, 3).map((/** @type {any} */ one) => `<li><a href="${esc(one.url)}" rel="noopener" lang="fr"><bdi>${esc(one.title)}</bdi></a></li>`).join('');
  return `<p class="line"><b>${esc(d.foods[/** @type {keyof Strings['demo']['foods']} */ (product.id)] ?? (lang === 'en' ? product.name : product[`name_${lang}`]))}</b> · ${price(answer.paid)}</p>
  <p class="line"><b>${esc(words.ckVerdicts[answer.verdict])}</b>${answer.difference ? ` (${ltr(`${answer.difference > 0 ? '+' : '−'}${esc(number(lang, Math.abs(answer.difference), 3))}`)})` : ''}</p>
  <div class="wide">${facts(rows)}</div>
  <p class="line"><small>${esc(d.ckDo)}</small></p>${news ? `<p class="line"><small>${esc(d.ckNews)}</small></p><ul class="papers">${news}</ul>` : ''}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function changed(answer, lang, t) {
  const d = t.demo;
  /** @param {any} row */
  const name = (row) => (lang === 'en' ? row.name : row[`name_${lang}`]);
  /** Enough digits to see the difference, no more. @param {number} value @param {string} unit */
  const figure = (value, unit) => {
    const digits = unit === 'TND' && Math.abs(value) < 1000 ? 3 : unit === 'score 0-1' ? 2 : Number.isInteger(value) || unit.startsWith('TND') || Math.abs(value) >= 100 ? 0 : String(value).split('.')[1]?.length === 2 ? 2 : 1;
    const word = d.wcUnits[unit] ?? '';
    const sum = number(lang, value, digits);
    return unit.startsWith('TND') ? ltr(`${esc(sum)} TND`) : unit === '%' ? ltr(`${esc(sum)}%`) : `${ltr(esc(sum))}${word ? ` ${esc(word)}` : ''}`;
  };
  /** 2010-12 as a month, 2010 as it is, a full day as a day. @param {string} of */
  const time = (of) => (of.length === 4 ? of : of.length === 7 ? day(lang, `${of}-01`, { month: 'short', year: 'numeric' }) : day(lang, of, { day: 'numeric', month: 'short', year: 'numeric' }));
  /** @param {number} value @param {number} [digits] */
  const signed = (value, digits = 0) => `${value > 0 ? '+' : ''}${esc(number(lang, value, digits))}`;
  /** @param {any} row @param {any} change */
  const moved = (row, change) => {
    if (!change) return '';
    if (change.percent !== null) return ltr(`${signed(change.percent)}%`);
    const digits = row.unit === 'score 0-1' ? 2 : row.unit === 'rank' || Number.isInteger(change.difference) ? 0 : 1;
    return `${ltr(signed(change.difference, digits))}${row.unit.startsWith('%') ? ` ${esc(d.wcPoints)}` : ''}`;
  };
  /** The margin of error. @param {any} row @param {any} point */
  const range = (row, point) => (point.low === undefined ? '' : `<br>${ltr([point.low, point.high].map((edge) => esc(number(lang, edge, row.unit === 'score 0-1' ? 2 : 0))).join('–'))}`);
  /** @param {any} row */
  const reading = (row) => (row.reading ? ` · ${esc(d.wcReadings[/** @type {keyof Strings['demo']['wcReadings']} */ (row.reading)])}` : '');
  /** @param {any} row */
  const kind = (row) => (row.kind ? `<br><small>${esc(d.wcKinds[/** @type {keyof Strings['demo']['wcKinds']} */ (row.kind)])}</small>` : '');
  /** @param {any} row */
  const link = (row) => `<a href="${esc(row.source.url)}" rel="noopener">${esc(d.wcSource)}</a>`;
  /** @param {any} row */
  const whoOf = (row) => (lang === 'en' ? row.who : row[`who_${lang}`]);
  /** @param {any} row @param {any} point */
  const cell = (row, point) => (point ? `<b>${figure(point.value, row.unit)}</b><br><small>${esc(time(point.of))}${range(row, point)}</small>` : `<small>${esc(d.wcNone)}</small>`);
  /** @param {any} side */
  const when = (side) => d.wcDates[side.date] ?? time(side.date);
  const events = [answer.from, answer.to].filter((side) => d.wcWhat[side.date]).map((side) => `${esc(when(side))}: ${esc(d.wcWhat[side.date])}`).join('<br>');
  const intro = events ? `<p class="line"><small>${events}</small></p>` : '';
  /** @param {any} row */
  const noteOf = (row) => (lang === 'en' ? row.note : row[`note_${lang}`]);
  const cautions = answer.rows.filter(noteOf);
  /** @type {string[]} */
  const people = [...new Set(/** @type {string[]} */ (answer.rows.map(whoOf).filter(Boolean)))];
  if (answer.every_year === null)
    return `${intro}<div class="wide">${table(['', when(answer.from), when(answer.to)], answer.rows.map((/** @type {any} */ row) => `<tr><td>${esc(name(row))}${kind(row)}${row.change ? `<br><small>${moved(row, row.change)}${reading(row)}</small>` : ''}<br><small>${link(row)}</small></td><td>${cell(row, row.from)}${row.first_known ? `<br><small>${esc(d.wcFirst)}: <b>${figure(row.first_known.value, row.unit)}</b> ${esc(time(row.first_known.of))}</small>` : ''}</td><td>${cell(row, row.to)}</td></tr>`).join(''), 'compare then')}</div>${answer.rows.some(reading) ? `<p class="line"><small>${esc(d.wcScale)}</small></p>` : ''}${people.length ? `<details class="codes"><summary>${esc(d.wcWho)}</summary><ul class="papers">${people.map((text) => `<li>${esc(text)}</li>`).join('')}</ul></details>` : ''}${cautions.length ? `<details class="codes"><summary>${esc(d.wcNotes)}</summary><ul class="papers">${cautions.map((/** @type {any} */ row) => `<li><b>${esc(name(row))}</b>: ${esc(noteOf(row))}</li>`).join('')}</ul></details>` : ''}`;
  const [row] = answer.rows;
  const { check } = answer;
  const verdict = check
    ? `<p class="figure">${esc(d.wcVerdicts[/** @type {keyof Strings['demo']['wcVerdicts']} */ (check.verdict)])}</p>${check.real === null ? '' : `<p class="line">${esc(d.wcRealIs).replace('{said}', () => figure(check.said, row.unit)).replace('{real}', () => `<b>${figure(check.real, row.unit)}</b> (${esc(time(check.of))})`)}</p>`}${check.fits_years.length ? `<p class="line">${esc(d.wcFits.replace('{years}', check.fits_years.join(', ')))}</p>` : ''}`
    : '';
  const real = row.change?.after_inflation_percent;
  /** @param {number} minutes */
  const long = (minutes) => ltr(minutes < 60 ? `${esc(minutes)} min` : `${esc(Math.floor(minutes / 60))} h ${esc(String(minutes % 60).padStart(2, '0'))}`);
  const dates = answer.dates.map((/** @type {string} */ date, /** @type {number} */ n) => {
    const point = row.every_date[n];
    const minutes = row.minutes_of_work?.[n];
    return [d.wcDates[date] ?? date, point ? `<b>${figure(point.value, row.unit)}</b> <small>${esc(time(point.of))}${range(row, point).replace('<br>', ' · ')}</small>${minutes ? `<br><small>${long(minutes)} ${esc(d.wcWork)}</small>` : ''}` : `<small>${esc(d.wcNone)}</small>`];
  });
  const starts = (answer.other_starts ?? []).map((/** @type {any} */ one) => [one.from, moved(row, one)]);
  const note = noteOf(row);
  return `${verdict}<p class="line"><b>${esc(name(row))}</b>${kind(row)}</p>${row.change ? `<p class="${check ? 'line' : 'figure'}">${moved(row, row.change)} <small>${row.reading ? `${esc(d.wcReadings[/** @type {keyof Strings['demo']['wcReadings']} */ (row.reading)])} · ` : ''}${esc(when(answer.from))} → ${esc(when(answer.to))}</small></p>` : ''}${real === null || real === undefined ? '' : `<p class="line">${ltr(`${signed(real)}%`)} ${esc(d.wcReal)}</p>`}${intro}<div class="wide">${facts(dates)}</div>${starts.length ? `<p class="line"><b>${esc(d.wcStarts)}</b></p>${facts(starts)}` : ''}${[note, whoOf(row)].filter(Boolean).map((text) => `<p class="line"><small>${esc(text)}</small></p>`).join('')}<p class="line"><small><a href="${esc(row.source.url)}" rel="noopener"><span dir="ltr" lang="en">${esc(row.source.name)}</span></a></small></p>`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function events(answer, lang, t) {
  const d = t.demo;
  const ar = lang === 'ar';
  /** @param {string} iso */
  const date = (iso) => day(lang, iso, { day: 'numeric', month: 'long' });
  /** @param {any[]} list @param {string} [title] */
  const part = (list, title) => (!list.length ? '' : `${title ? `<p class="line"><b>${esc(title)}</b></p>` : ''}<div class="wide">${facts(list.map((one) => {
    const town = one.town === null ? esc(d.evTown) : `${esc(ar ? one.town_ar : one.town)}${one.km ? ` · ${ltr(`${esc(one.km)}\u00a0km`)}` : ''}`;
    const price = one.from_dinars === null ? '' : ` · ${esc(d.evFrom).replace('{price}', () => ltr(`${esc(number(lang, one.from_dinars, one.from_dinars % 1 ? 1 : 0))} TND`))}`;
    return [one.until ? d.evUntil.replace('{date}', date(one.until)) : `${date(one.date)}${one.time ? ` · ${one.time}` : ''}`, `<b><a href="${esc(one.url)}" rel="noopener"><span dir="auto">${esc(one.title)}</span></a></b><br><small><span dir="auto">${esc(one.venue)}</span> · ${town}${price}</small>`];
  }))}</div>`);
  const nights = answer.festivals.map((/** @type {any} */ one) => [
    ar ? one.town_ar : one.town,
    `<b>${esc(ar ? one.name_ar : one.name)}</b><br><small>${one.from ? `${esc(date(one.from))} – ${esc(date(one.until))}` : `${esc(d.evNotYet)} · ${esc(one.last_from ? d.evLast.replace('{from}', date(one.last_from)).replace('{until}', date(one.last_until)) : d.evSeen)}`}</small>`,
  ]);
  const news = (answer.news ?? []).slice(0, 4).map((/** @type {any} */ one) => `<li><a href="${esc(one.url)}" rel="noopener" lang="${one.from === 'webdo.tn' ? 'fr' : 'ar'}"><bdi>${esc(one.title)}</bdi></a></li>`).join('');
  return `${answer.tickets_read ? '' : `<p class="line">${esc(d.evUnread)}</p>`}${part(answer.events) || (answer.tickets_read ? `<p class="line">${esc(d.evNone)}</p>` : '')}${part(answer.elsewhere, d.evElsewhere)}${answer.not_shown ? `<p class="line"><small>${esc(d.evMore.replace('{n}', String(answer.not_shown)))}</small></p>` : ''}${part(answer.later, d.evLater)}${nights.length ? `<p class="line"><b>${esc(d.evFestivals)}</b></p><div class="wide">${facts(nights)}</div>` : ''}${news ? `<p class="line"><b>${esc(d.evNews)}</b></p><ul class="papers">${news}</ul>` : ''}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function cheap(answer, lang, t) {
  const d = t.demo;
  /** @type {any} */
  const words = d;
  const ar = lang === 'ar';
  /** @param {string} iso */
  const date = (iso) => day(lang, iso, { day: 'numeric', month: 'long' });
  const rows = answer.points.map((/** @type {any} */ one) => {
    const state = words.chStatus[one.status].replace('{date}', one.from ? date(one.from) : '');
    const until = one.until && one.until !== one.from ? d.chUntil.replace('{date}', date(one.until)) : '';
    const hours = one.opens ? ltr(`${esc(one.opens)} – ${esc(one.closes)}`) : '';
    const where = ar ? one.address_ar : one.address;
    const sold = one.sells.map((/** @type {string} */ id) => words.chSells[id]).join(ar ? '، ' : ', ');
    const prices = one.prices.map((/** @type {any} */ p) => `${esc(words.chItems[p.item])} <b>${ltr(esc(number(lang, p.dinars, 3)) + (p.to === null ? '' : ` – ${esc(number(lang, p.to, 3))}`))}</b>${p.unit === 'kg' ? '' : ` ${esc(p.unit === 'litre' ? d.chLitre : d.chPieces.replace('{n}', p.unit))}`}`).join(' · ');
    return [
      `${ar ? one.town_ar : one.town}${one.km ? ` · ${one.km}\u00a0km` : ''}`,
      `<b>${esc(state)}</b>${until ? ` · ${esc(until)}` : ''}${hours ? ` · ${hours}` : ''}${where ? `<br>${esc(where)}` : ''}${sold ? `<br><small>${esc(sold)}</small>` : ''}${prices ? `<br><small>${esc(d.chPrices.replace('{date}', date(one.prices_on)))}: ${prices}</small>` : ''}`,
    ];
  });
  const offers = answer.offers.map((/** @type {any} */ one) => `<li>${esc(one.id === 'dates_stands' ? d.chDates.replace('{date}', date(one.until)) : d.chOil)}</li>`).join('');
  const news = (answer.news ?? []).map((/** @type {any} */ one) => `<li><a href="${esc(one.url)}" rel="noopener" lang="fr"><bdi>${esc(one.title)}</bdi></a></li>`).join('');
  return `${rows.length ? `<div class="wide">${facts(rows)}</div>` : `<p class="line">${esc(d.chNone)}</p>`}${answer.farther ? `<p class="line"><small>${esc(d.chFar.replace('{n}', String(answer.farther)))}</small></p>` : ''}${offers ? `<ul class="papers">${offers}</ul>` : ''}${news ? `<p class="line"><b>${esc(d.chNews)}</b></p><ul class="papers">${news}</ul>` : ''}`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function tv(answer, lang, t) {
  const d = t.demo;
  /** @type {any} */
  const words = d;
  const ar = lang === 'ar';
  /** @param {string} name */
  const channel = (name) => esc(ar ? ({ 'Watania 1': 'الوطنية 1', 'Watania 2': 'الوطنية 2', 'El Hiwar Ettounsi': 'الحوار التونسي', 'Nessma El Jadida': 'نسمة الجديدة' })[name] ?? name : name);
  /** @param {any} one */
  const title = (one) => (ar ? one.title_ar : one.title);
  /** @param {string} text @param {[string, string][]} rows */
  const part = (text, rows) => `<p class="line"><b>${esc(text)}</b></p><div class="wide">${facts(rows)}</div>`;
  if (answer.topic === 'today') {
    const time = answer.asked_at.slice(11);
    return answer.channels
      .map((/** @type {any} */ one) => {
        const on = one.now.length ? one.now.map((/** @type {any} */ p) => `<bdi lang="ar">${esc(p.title)}</bdi>`).join(' / ') : `<small>${esc(d.tvNoNow)}</small>`;
        const later = one.programmes.filter((/** @type {any} */ p) => p.after_midnight || time < '06:00' || p.from > time);
        return `<p class="line"><b>${esc(ar ? one.name_ar : one.name)}</b> · ${esc(d.tvNow)}: <b>${on}</b></p>${part(d.tvLater, later.map((/** @type {any} */ p) => [p.from, `<bdi lang="ar">${esc(p.title)}</bdi>`]))}`;
      })
      .join('') + answer.not_read.map((/** @type {string} */ name) => `<p class="line">${channel(name)}: ${esc(d.tvNotRead)}</p>`).join('') +
      `<p class="line"><a href="${esc(answer.watch.live)}" rel="noopener">${esc(d.tvWatch)}</a></p>`;
  }
  const expected = answer.series.map((/** @type {any} */ one) => {
    const about = [words.tvKinds[one.kind], one.new_season ? d.tvNew : '', one.status === 'not_settled' ? d.tvUnsettled : '', one.time ?? ''].filter(Boolean).map(esc).join(' · ');
    const people = [one.director, ...one.cast].filter(Boolean).map((who) => esc(ar ? who.name_ar : who.name)).join(ar ? '، ' : ', ');
    return [title(one), `<b>${one.channel ? channel(one.channel) : esc(d.tvNoChannel)}</b> · ${about}${people ? `<br><small>${people}</small>` : ''}`];
  });
  const last = answer.last_year.map((/** @type {any} */ one) => [title(one), `<b>${ltr(esc(one.time))}</b> · ${channel(one.channel)}${one.days ? `<br><small>${esc(words.tvDays[one.days] ?? one.days)}</small>` : ''}`]);
  const heard = answer.radio.map((/** @type {any} */ one) => `<li>${esc(title(one))}</li>`).join('');
  return `<p class="line">${esc(d.tvNoTimes)}</p>${part(d.tvSeries, expected)}${part(d.tvLast, last)}<p class="line"><b>${esc(d.tvRadio)}</b></p><ul class="papers">${heard}</ul>`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function ramadan(answer, lang, t) {
  const d = t.demo;
  /** @type {any} */
  const words = d;
  const count = new Intl.RelativeTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : lang, { numeric: 'auto' });
  /** @param {string} iso */
  const short = (iso) => esc(day(lang, iso, { day: 'numeric', month: 'long' }));
  /** @param {string} text @param {Record<string, string>} values Already escaped. */
  const fill = (text, values) => esc(text).replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
  /** @param {number} minutes */
  const long = (minutes) => ltr(`${esc(Math.floor(minutes / 60))} h ${esc(String(minutes % 60).padStart(2, '0'))}`);
  /** @param {string} time */
  const at = (time) => ltr(esc(time));
  const { ramadan: when } = answer;
  const year = esc(answer.hours_year);
  if (answer.topic === 'day' || answer.topic === 'month') {
    const season = when.starts_in_days
      ? `${fill(d.rmBegins, { date: short(when.from) })} <small>${esc(count.format(Number(when.starts_in_days), 'day'))}</small>`
      : fill(d.rmStarted, { from: short(when.from), to: short(when.to) });
    if (answer.topic === 'month')
      return `<p class="line"><b>${esc(answer.month_place)}</b> · ${season}</p><p class="line"><small>${esc(d.calculated)}</small></p>${table(['', d.date, d.rmFast, d.iftar], answer.month.map((/** @type {any} */ one) => `<tr><td>${esc(one.number)}</td><td>${esc(day(lang, one.date, { weekday: 'short', day: 'numeric', month: 'short' }))}</td><td>${at(one.fast_begins)}</td><td><b>${at(one.iftar)}</b></td></tr>`).join(''), 'compare')}`;
    const one = answer.day;
    /** @type {[string, string][]} */
    const rows = [[d.rmFast, at(one.fast_begins)], [d.iftar, `<b>${at(one.iftar)}</b>`], [d.rmLasts, long(one.fast_minutes)], [d.rmLeft, esc(one.days_after)]];
    if (one.next) rows.unshift([`${one.next.what === 'iftar' ? d.iftar : d.rmFast} · ${d.rmNext}`, `<b>${long(one.next.in_minutes)}</b>`]);
    return `<p class="figure">${at(one.iftar)} <small>${esc(d.iftar)} · ${esc(one.place)}</small></p><p class="line">${esc(day(lang, one.date, { weekday: 'long', day: 'numeric', month: 'long' }))} · ${fill(d.rmDay, { n: esc(one.number) })}</p>${facts(rows)}<p class="line">${season}</p><p class="line"><small>${esc(one.official ? d.official : d.calculated)}</small></p>`;
  }
  if (answer.topic === 'travel') {
    const { travel } = answer;
    /** @param {any} one @param {string} none */
    const trip = (one, none) => {
      if (!one) return esc(none);
      const early = one.minutes_before_iftar;
      return `<b>${ltr(`${esc(one.departs)} → ${esc(one.arrives)}`)}</b><br><small>${Math.abs(early) >= 60 ? `${long(Math.abs(early))} ${esc(early < 0 ? d.rmPast : d.rmEarly)}` : `${esc(Math.abs(early))} ${esc(early < 0 ? d.rmLate : d.rmTight)}`}</small>`;
    };
    /** @type {[string, string][]} */
    const rows = travel.by.flatMap((/** @type {any} */ one) => [
      ...(travel.leave ? [[`${words.ways[one.mode]} · ${d.rmNextOne}`, trip(one.next, d.rmNoneLeft)]] : []),
      [`${words.ways[one.mode]} · ${d.rmLastOne}`, trip(one.last_in_time, d.rmNoneInTime)],
    ]);
    if (travel.road) rows.push([d.rmRoad, `${esc(d.rmLeaveBefore)} <b>${at(travel.road.leave_before)}</b>`]);
    return `<p class="figure">${at(travel.iftar)} <small>${esc(d.iftar)} · ${esc(travel.to)}</small></p><p class="line">${esc(day(lang, travel.date, { weekday: 'long', day: 'numeric', month: 'long' }))}</p><div class="wide">${facts(rows)}</div><p class="line"><small>${esc(d.rmNormal)}</small></p>`;
  }
  if (answer.topic === 'hours')
    return `<p class="line"><b>${fill(d.rmFrom, { year })}</b></p><div class="wide">${facts(answer.hours.map((/** @type {any} */ one) => [`${words.rmWhere[one.where]}${one.banks ? `: ${one.banks}` : ''}`, `<b>${at(`${one.opens} – ${one.closes}`)}</b><br><small>${esc(words.rmDays[one.days])}</small>`]))}</div>`;
  if (answer.topic === 'transport') {
    /** @param {any} pair @param {string} way */
    const cell = (pair, way) => `<td>${pair ? at(pair[way]) : '–'}</td>`;
    /** @param {any} one @param {string} way @param {string} end */
    const row = (one, way, end) => `<tr><td>${ltr(esc(one.line))} <small>${esc(end)}</small></td>${cell(one.last_before_iftar, way)}${cell(one.first_after_iftar, way)}${cell(one.last, way)}</tr>`;
    return `<p class="line"><b>${fill(d.rmFrom, { year })}</b></p><div class="wide">${table([d.rmLine, d.rmBefore, d.rmAfter, d.rmLast], answer.transport.map((/** @type {any} */ one) => row(one, 'to_suburbs', lang === 'ar' ? one.end_ar : one.end) + row(one, 'to_centre', d.rmCentre)).join(''), 'compare')}</div>`;
  }
  if (answer.topic === 'food') {
    /** @param {any} one */
    const cell = (one) => `<td><b>${ltr(`${one.percent > 0 ? '+' : ''}${esc(one.percent)}%`)}</b><br><small>${ltr(`${esc(number(lang, one.dinars_before, 2))} → ${esc(number(lang, one.dinars_during, 2))}`)}</small></td>`;
    return `<div class="wide">${table([d.rmProduct, ...['2025', '2026'].map((of) => d.rmChange.replace('{year}', of))], answer.food.map((/** @type {any} */ one) => `<tr><td>${esc(words.foods[one.id] ?? one.name)}</td>${cell(one.ramadan_2025)}${cell(one.ramadan_2026)}</tr>`).join(''), 'compare')}</div>`;
  }
  const { zakat } = answer;
  /** @param {number} value @param {number} [digits] */
  const money = (value, digits = 0) => ltr(`${esc(number(lang, value, digits))} TND`);
  /** @type {[string, string][]} */
  const sums = [[`${d.rmFitr} (${zakat.fitr_year})`, money(zakat.fitr_each)]];
  if (zakat.fitr_total !== null) sums.push([d.rmFitrAll, `<b>${money(zakat.fitr_total)}</b>`]);
  sums.push([d.rmNisab, money(zakat.nisab, 3)]);
  if (zakat.savings_due !== null) sums.push([d.rmDue, zakat.savings_due ? `<b>${money(zakat.savings_due, 3)}</b>` : esc(d.rmNone)]);
  return `<div class="wide">${facts(sums)}</div>`;
}

/** @param {any} answer @param {string} lang @param {Strings} t */
function food(answer, lang, t) {
  /** @param {string} month */
  const when = (month) => day(lang, `${month}-01`, { month: 'long', year: 'numeric' });
  /** @param {any} item */
  const one = (item) => {
    const name = t.demo.foods[/** @type {keyof Strings['demo']['foods']} */ (item.id)] ?? item.name;
    const unit = item.unit === 'kg' ? ' / kg' : item.unit === 'litre' ? ' / L' : '';
    const fixed = item.kind === 'fixed';
    /** @type {[string, string][]} */
    const rows = [];
    if (item.paid) rows.push([t.demo.youPaid, dinars(lang, item.paid.dinars)]);
    if (item.paid && fixed) rows.push([t.demo.sameAsFixed, `${ltr(`${item.paid.difference > 0 ? '+' : ''}${esc(number(lang, item.paid.difference, 3))} TND (${item.paid.percent > 0 ? '+' : ''}${esc(number(lang, item.paid.percent, 0))}%)`)}`]);
    if (!fixed) rows.push([`${t.demo.yearBefore} · ${when(`${Number(item.month.slice(0, 4)) - 1}${item.month.slice(4)}`)}`, dinars(lang, item.year_before)]);
    if (!fixed) for (const { month, dinars: price } of (item.history ?? []).slice(-7, -1).reverse()) if (month.slice(0, 4) === item.month.slice(0, 4)) rows.push([when(month), dinars(lang, price)]);
    return `<p class="line"><b>${esc(name)}</b></p>
    <p class="figure">${ltr(`${esc(number(lang, item.dinars, 3))} <small>TND${unit}</small>`)}</p>
    <p class="line">${fixed ? `${esc(t.demo.foodGroups.fixed)} · ${item.confirmed ? `${esc(t.demo.confirmed)} ${esc(when(item.confirmed))}` : esc(t.demo.oldList)}` : `${esc(t.demo.foodGroups.wholesale)} ${esc(when(item.month))}`}</p>
    ${rows.length ? facts(rows) : ''}`;
  };
  return answer.products.map(one).join('');
}

/** The question in the speech bubble, with the values of the form in it.
 * @param {ToolId} tool @param {any} input @param {string} lang @param {Strings} t */
export function ask(tool, input, lang, t) {
  const { asks } = t.demo;
  const text = tool === 'day' && input.date ? t.demo.ryAsk : tool === 'cheap' && !input.place ? t.demo.chAsk : tool === 'events' && !input.place ? t.demo.evAsk : tool === 'changed' && input.said !== undefined ? t.demo.wcSaidAsk : tool === 'tv' && input.topic !== 'ramadan' ? t.demo.tvAsk : tool === 'ramadan' && input.topic !== 'day' ? t.demo.rmAsks[/** @type {keyof Strings['demo']['rmAsks']} */ (input.topic)] : tool === 'rates' && input.direction === 'from_tnd' ? asks.ratesBack : tool === 'salary' && input.head_of_family ? asks.salaryFamily : tool === 'jobs' && !input.job ? asks.jobsAll : tool === 'food' && input.paid ? asks.foodPaid : tool === 'cuts' && !input.place ? asks.cutsAll : tool === 'strikes' && input.place ? asks.strikesIn : tool === 'history' && !input.place ? asks.historyAll : tool === 'plans' && input.kind === 'home' ? asks.homePlans : tool === 'banks' && input.bank ? asks.bankOne : tool === 'student' && input.income !== undefined ? asks.studentIncome : tool === 'school' && input.bac ? asks.schoolBac : tool === 'school' && input.who === 'university' ? asks.schoolStudents : tool === 'university' && !input.programme ? (input.where ? asks.universityAllIn : asks.universityAll) : tool === 'university' && input.where ? asks.universityIn : tool === 'places' && input.to ? asks.placesTo : tool === 'louage' && !input.to ? asks.louageFrom : tool === 'metro' && input.line ? asks.metroLine : tool === 'metro' && !(input.from && input.to) ? asks.metroFrom : asks[tool];
  if (tool === 'metro' && !input.from) input = { ...input, from: input.to };
  if (tool === 'customs') input = { ...input, topic: t.demo.cusTopics[/** @type {keyof Strings['demo']['cusTopics']} */ (input.topic)] };
  if (tool === 'bills') input = { ...input, unit: input.kind === 'electricity' ? 'kWh' : 'm³', kind: t.demo.billKinds[/** @type {keyof Strings['demo']['billKinds']} */ (input.kind)] };
  if (tool === 'changed') {
    const d = t.demo;
    input = { ...input, about: d.wcNames[input.about] ?? d.wcTopics[/** @type {keyof Strings['demo']['wcTopics']} */ (input.about)], from: d.wcDates[input.from] ?? input.from, to: d.wcDates[input.to] ?? input.to };
  }
  if (tool === 'strikes') input = { ...input, sector: t.demo.stSectors[/** @type {keyof Strings['demo']['stSectors']} */ (input.sector)] ?? t.demo.stAll };
  if (tool === 'jobs') input = { ...input, job: t.demo.jbJobs[/** @type {keyof Strings['demo']['jbJobs']} */ (input.job)] ?? input.job };
  if (tool === 'paycheck') input = { ...input, pay: number(lang, input.pay, Number.isInteger(input.pay) ? 0 : 3), per: t.demo.pcPers[/** @type {'month' | 'hour'} */ (input.per ?? 'month')], job: t.demo.jbJobs[/** @type {keyof Strings['demo']['jbJobs']} */ (input.job)] ?? input.job ?? ' ' };
  if (tool === 'history') input = { ...input, from: day(lang, input.from ?? '2026-09-22', { day: 'numeric', month: 'long', year: 'numeric' }) };
  if (tool === 'events') input = { ...input, when: t.demo.evWhen[/** @type {keyof Strings['demo']['evWhen']} */ (input.when)] };
  if (tool === 'check') input = { ...input, paid: number(lang, input.paid, 3), product: foodName(input.product, lang, t) };
  if (tool === 'food') input = { ...input, paid: input.paid && number(lang, input.paid, 3), product: t.demo.foods[/** @type {keyof Strings['demo']['foods']} */ (input.product)] ?? input.product };
  if (tool === 'car') input = { ...input, fuel: t.demo.carFuels[/** @type {keyof Strings['demo']['carFuels']} */ (input.fuel)] };
  if (tool === 'banks') input = { ...input, service: t.demo.bankServices[/** @type {keyof typeof t.demo.bankServices} */ (input.service)] };
  if (tool === 'student') input = { ...input, year: t.demo.studyYears[/** @type {keyof typeof t.demo.studyYears} */ (input.year_of_study)] };
  if (tool === 'university' || (tool === 'school' && input.bac)) input = { ...input, bac: t.demo.bacs[/** @type {keyof Strings['demo']['bacs']} */ (input.bac)] };
  if (tool === 'newyear') input = { who: t.demo.nyPeople[/** @type {keyof Strings['demo']['nyPeople']} */ (input.who)] };
  if (tool === 'opening') {
    const text = !input.kind ? t.demo.asks.openingKinds : input.place ? t.demo.asks.opening : t.demo.asks.openingWhere;
    input = { kind: /** @type {any} */ (t.demo.buNames)[input.kind] ?? input.kind, place: input.place };
    return esc(text).replace(/\{(\w+)\}/g, (_, key) => `<bdi>${esc(input[key])}</bdi>`);
  }
  if (tool === 'business') {
    const text = input.kind ? t.demo.asks.business : t.demo.asks.businessAll;
    input = { kind: /** @type {any} */ (t.demo.buNames)[input.kind] ?? input.kind, place: input.governorate || t.demo.buTunisia };
    return esc(text).replace(/\{(\w+)\}/g, (_, key) => `<bdi>${esc(input[key])}</bdi>`);
  }
  if (tool === 'farm' && !input.crop) return esc(t.demo.asks.farmField).replace('{place}', `<b>${esc(input.place)}</b>`);
  if (tool === 'farm') input = { ...input, crop: /** @type {any} */ (t.demo.fmCrops)[input.crop] ?? input.crop };
  if (tool === 'visit') input = { arrival: input.arrival && day(lang, input.arrival), departure: input.departure && day(lang, input.departure) };
  if (tool === 'rumour' && input.rumour?.length > 90) input = { rumour: `${input.rumour.slice(0, 90)}…` };
  if (tool === 'complain') input = { problem: t.demo.coNames[/** @type {keyof Strings['demo']['coNames']} */ (input.problem)] };
  if (tool === 'paperwork') input = { procedure: t.demo.papers[/** @type {keyof Strings['demo']['papers']} */ (input.procedure)] };
  return esc(text).replace(/\{(\w+)\}/g, (_, key) => (key === 'date' && input.date ? esc(day(lang, input.date, { day: 'numeric', month: 'long' })) : `<bdi>${esc(input[key] ?? '…')}</bdi>`));
}

const drawers = { day: myDay, ramadan, tv, cheap, check, changed, events, trip, pharmacy, cuts, history, strikes, rates, weather, trains, prayer, salary, jobs, paycheck, complain, rumour, holidays, fuel, food, paperwork, university, school, student, banks, plans, visit, customs, farm, opening, newyear, business, places, louage, metro, coaches, bills, car };
/** @param {ToolId} tool @param {any} answer @param {string} lang @param {Strings} t */
export const draw = (tool, answer, lang, t) => drawers[tool](answer, lang, t);
/** What the AI sends, as text. @param {object} input */
export const callText = (input) => esc(JSON.stringify(input, null, 2));
