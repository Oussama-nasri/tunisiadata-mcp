// The iftar timetable of one town: its table, its picture and its calendar file.
// The Worker uses the table and the calendar, the page the table and the picture.
// @ts-check
import { day, esc } from './render.js';

/** @typedef {[name: string, ar: string, times: string]} Town */
/** @typedef {{ number: number, date: string, fast: string, iftar: string }} Row */
/** @typedef {{ title: string, day: string, fast: string, iftar: string, expected: string, safe: string, wait: string, eventIftar: string, eventFast: string }} Words */

/** @param {string} from First day @param {Town} town @returns {Row[]} */
export const rowsOf = (from, town) =>
  town[2].split(' ').map((times, i) => ({
    number: i + 1,
    date: new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10),
    fast: `${times.slice(0, 2)}:${times.slice(2, 4)}`,
    iftar: `${times.slice(4, 6)}:${times.slice(6)}`,
  }));

/** @param {string} lang @param {Town} town */
export const nameOf = (lang, town) => (lang === 'ar' ? town[1] : town[0]);
/** @param {string} lang @param {string} date */
const short = (lang, date) => day(lang, date, { weekday: 'short', day: 'numeric', month: 'short' });

/** @param {Row[]} rows @param {string} lang @param {Words} w */
export const monthTable = (rows, lang, w) =>
  `<table class="compare month"><thead><tr><th scope="col"><span class="sr">#</span></th><th scope="col">${esc(w.day)}</th><th scope="col">${esc(w.fast)}</th><th scope="col">${esc(w.iftar)}</th></tr></thead><tbody>${rows.map((row) => `<tr><td>${row.number}</td><td>${esc(short(lang, row.date))}</td><td><bdi dir="ltr">${row.fast}</bdi></td><td><b><bdi dir="ltr">${row.iftar}</bdi></b></td></tr>`).join('')}</tbody></table>`;

/** Lines of a calendar file are at most 75 bytes; longer ones go on after a space. @param {string} line */
function fold(line) {
  const size = new TextEncoder();
  let out = '';
  let used = 0;
  for (const char of line) {
    const bytes = size.encode(char).length;
    if (used + bytes > 74) { out += '\r\n '; used = 1; }
    out += char;
    used += bytes;
  }
  return out;
}

/** A calendar file with two events a day. Tunisia is one hour ahead of UTC all year.
 * @param {string} id @param {Town} town @param {Row[]} rows @param {string} lang @param {Words} w
 * @param {{ iftar?: number | undefined, fast?: number | undefined }} remind Minutes before. Undefined: no reminder. */
export function calendar(id, town, rows, lang, w, remind) {
  /** @param {string} text */
  const safe = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  /** @param {string} date @param {string} time @param {number} [more] minutes */
  const utc = (date, time, more = 0) => new Date(Date.parse(`${date}T${time}:00+01:00`) + more * 60_000).toISOString().replace(/[-:]|\.\d+/g, '');
  const name = nameOf(lang, town);
  /** @param {Row} row @param {'iftar' | 'fast'} what */
  const event = (row, what) => {
    const title = `${what === 'iftar' ? w.eventIftar : w.eventFast} · ${name}`;
    const minutes = remind[what];
    return [
      'BEGIN:VEVENT', `UID:${row.date}-${what}-${id}@tunisiadata-mcp`, 'DTSTAMP:20261230T000000Z',
      `DTSTART:${utc(row.date, row[what])}`, `DTEND:${utc(row.date, row[what], 15)}`,
      `SUMMARY:${safe(title)}`, `DESCRIPTION:${safe(`${w.expected} ${w.safe} ${w.wait}`)}`, 'TRANSP:TRANSPARENT',
      ...(minutes === undefined ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(title)}`, `TRIGGER:-PT${minutes}M`, 'END:VALARM']),
      'END:VEVENT',
    ];
  };
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TunisiaData//Iftar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${safe(`${w.title} · ${name}`)}`,
    ...rows.flatMap((row) => [...event(row, 'fast'), ...event(row, 'iftar')]),
    'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}

export const pictureSize = { width: 1080, height: 1920 };

/** Draws the month on a canvas in the size of a phone screen, always in the light colours.
 * @param {HTMLCanvasElement} canvas @param {Town} town @param {Row[]} rows @param {string} lang @param {Words} w */
export async function picture(canvas, town, rows, lang, w) {
  const family = "'Hanken Grotesk', 'IBM Plex Sans Arabic', system-ui, sans-serif";
  const text = `${w.title}${w.day}${w.fast}${w.iftar}${w.expected}${w.safe}${w.wait}${nameOf(lang, town)}${rows.map(({ date }) => short(lang, date)).join('')}0123456789:`;
  await Promise.all([400, 500, 600].map((weight) => document.fonts.load(`${weight} 30px ${family}`, text)));

  const { width, height } = pictureSize;
  const edge = 80;
  const rtl = lang === 'ar';
  canvas.width = width;
  canvas.height = height;
  const pen = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, width, height);
  pen.direction = rtl ? 'rtl' : 'ltr';
  /** `at` counts from the side where reading starts. @param {string} words @param {number} at @param {number} y @param {number} size @param {number} weight @param {string} color @param {boolean} [end] */
  const write = (words, at, y, size, weight, color, end = false) => {
    pen.font = `${weight} ${size}px ${family}`;
    pen.fillStyle = color;
    pen.textAlign = end ? 'end' : 'start';
    pen.fillText(words, rtl ? width - at : at, y);
  };
  /** @param {string} words @param {number} y @param {number} size @returns {number} */
  const paragraph = (words, y, size) => {
    let line = '';
    pen.font = `400 ${size}px ${family}`;
    for (const word of words.split(' ')) {
      if (line && pen.measureText(`${line} ${word}`).width > width - 2 * edge) { write(line, edge, y, size, 400, '#4d5563'); y += size * 1.4; line = word; }
      else line = line ? `${line} ${word}` : word;
    }
    write(line, edge, y, size, 400, '#4d5563');
    return y + size * 1.4;
  };
  const [ink, muted, accent] = ['#12161f', '#4d5563', '#d3271f'];
  const columns = [edge, edge + 70, 700, width - edge];

  pen.fillStyle = accent;
  pen.fillRect(rtl ? width - edge - 64 : edge, 96, 64, 6);
  write(nameOf(lang, town), edge - 4, 200, 92, 600, ink);
  write(w.title, edge, 258, 38, 500, muted);
  const top = 330;
  write(w.day, columns[1] ?? 0, top, 25, 500, muted);
  write(w.fast, columns[2] ?? 0, top, 25, 500, muted, true);
  write(w.iftar, columns[3] ?? 0, top, 25, 500, muted, true);
  const step = (1690 - top - 16) / rows.length;
  rows.forEach((row, i) => {
    const y = top + 16 + i * step;
    pen.fillStyle = '#e4e6ea';
    pen.fillRect(edge, y, width - 2 * edge, 1);
    const base = y + step * 0.7;
    write(String(row.number), columns[0] ?? 0, base, 27, 400, muted);
    write(short(lang, row.date), columns[1] ?? 0, base, 29, 400, ink);
    write(row.fast, columns[2] ?? 0, base, 29, 400, ink, true);
    write(row.iftar, columns[3] ?? 0, base, 32, 600, ink, true);
  });
  paragraph(`${w.expected} ${w.safe} ${w.wait}`, 1746, 25);
  write('TunisiaData', edge, 1868, 25, 600, accent);
}
