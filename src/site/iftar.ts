import { calendar, monthTable, nameOf, pictureSize, rowsOf } from '../../public/iftar.js';
import { day, esc } from '../../public/render.js';
import { tunisNow } from '../core.ts';
import data from '../data/iftar.json' with { type: 'json' };
import type { Lang } from './strings.ts';

type Town = [name: string, ar: string, times: string];
export const iftarTowns = data.towns as unknown as Record<string, Town>;
const year = data.from.slice(0, 4);
const first = 'tunis';
const safeMinutes = 5; // the most that our times lay on the safe side of INM's, checked in 31 towns

export const iftarWords = {
  en: {
    title: `Ramadan ${year}`, page: `Iftar times, Ramadan ${year}`, day: 'Day', fast: 'Fast begins', iftar: 'Iftar', eventIftar: 'Iftar', eventFast: 'Fast begins',
    lead: 'Choose your town. Save the timetable as a picture for your family, or put every iftar in your phone’s calendar.',
    expected: 'Expected dates: the Mufti announces the first day on the evening before.', safe: `Times are calculated, up to ${safeMinutes} minutes on the safe side.`, wait: 'For iftar, wait for the call to prayer.',
    town: 'Town', picture: 'Picture', save: 'Save the picture', share: 'Share', calendar: 'Calendar', add: 'Add to my calendar', beforeIftar: 'Reminder before iftar', beforeFast: 'Alarm before the fast begins', none: 'none', minutes: '{n} min before', exact: 'at the exact time',
    help: ['iPhone: open the file and choose “Add all”.', 'Android: if the phone cannot open the file, import it on a computer at calendar.google.com. Google Calendar may use its own reminders instead of these.', 'If the first day changes, the times of each date stay right. Only delete the day that is not fasted.'],
    alt: 'Timetable of iftar for {town}, as a picture', over: `Ramadan ${year} is over. These times are old.`, failed: 'The picture could not be made on this device.', banner: 'Iftar times for your town, as a picture and a calendar', month: 'The whole month',
  },
  fr: {
    title: `Ramadan ${year}`, page: `Heures d’iftar, ramadan ${year}`, day: 'Jour', fast: 'Début du jeûne', iftar: 'Iftar', eventIftar: 'Iftar', eventFast: 'Début du jeûne',
    lead: 'Choisissez votre ville. Enregistrez le calendrier en image pour votre famille, ou mettez chaque iftar dans l’agenda de votre téléphone.',
    expected: 'Dates prévues : le Mufti annonce le premier jour la veille au soir.', safe: `Heures calculées, avec jusqu’à ${safeMinutes} minutes de prudence.`, wait: 'Pour l’iftar, attendez l’appel à la prière.',
    town: 'Ville', picture: 'Image', save: 'Enregistrer l’image', share: 'Partager', calendar: 'Agenda', add: 'Ajouter à mon agenda', beforeIftar: 'Rappel avant l’iftar', beforeFast: 'Alarme avant le début du jeûne', none: 'aucun', minutes: '{n} min avant', exact: 'à l’heure exacte',
    help: ['iPhone : ouvrez le fichier et choisissez « Tout ajouter ».', 'Android : si le téléphone n’ouvre pas le fichier, importez-le sur un ordinateur à calendar.google.com. Google Agenda peut utiliser ses propres rappels à la place.', 'Si le premier jour change, les heures de chaque date restent justes. Supprimez seulement le jour non jeûné.'],
    alt: 'Calendrier de l’iftar pour {town}, en image', over: `Le ramadan ${year} est terminé. Ces heures sont anciennes.`, failed: 'L’image n’a pas pu être créée sur cet appareil.', banner: 'Les heures d’iftar de votre ville, en image et dans l’agenda', month: 'Tout le mois',
  },
  ar: {
    title: `رمضان ${year}`, page: `مواقيت الإفطار، رمضان ${year}`, day: 'اليوم', fast: 'بداية الصيام', iftar: 'الإفطار', eventIftar: 'الإفطار', eventFast: 'بداية الصيام',
    lead: 'اختر مدينتك. احفظ الإمساكية صورة لعائلتك، أو ضع كل مواعيد الإفطار في مفكرة هاتفك.',
    expected: 'تواريخ متوقعة: يعلن المفتي عن أول يوم في المساء الذي يسبقه.', safe: `المواقيت محسوبة مع احتياط يصل إلى ${safeMinutes} دقائق.`, wait: 'للإفطار انتظر الأذان.',
    town: 'المدينة', picture: 'الصورة', save: 'احفظ الصورة', share: 'شارك', calendar: 'المفكرة', add: 'أضف إلى مفكرتي', beforeIftar: 'تذكير قبل الإفطار', beforeFast: 'منبه قبل بداية الصيام', none: 'بدون', minutes: 'قبل {n} دقيقة', exact: 'في الوقت نفسه',
    help: ['آيفون: افتح الملف واختر «إضافة الكل».', 'أندرويد: إن لم يفتح الهاتف الملف، استورده من حاسوب عبر calendar.google.com. قد يستعمل تقويم Google تذكيراته الخاصة بدل هذه.', 'إن تغير أول يوم، تبقى أوقات كل تاريخ صحيحة. احذف فقط اليوم الذي لا صيام فيه.'],
    alt: 'إمساكية {town} في صورة', over: `انتهى رمضان ${year}. هذه المواقيت قديمة.`, failed: 'تعذر إنشاء الصورة على هذا الجهاز.', banner: 'مواقيت الإفطار في مدينتك، صورة وفي المفكرة', month: 'الشهر كله',
  },
} satisfies Record<Lang, Record<string, string | string[]>>;

const isOver = () => tunisNow(new Date()).date > data.to;
const reminders = { iftar: [0, 10, 20, 30], fast: [20, 30, 45, 60, 90] };

/** The calendar file of a town, or null when the address is wrong. */
export function iftarCalendar(id: string, query: URLSearchParams): string | null {
  const town = Object.hasOwn(iftarTowns, id) ? iftarTowns[id]! : undefined;
  if (!town) return null;
  const asked = query.get('lang');
  const lang: Lang = asked === 'fr' || asked === 'ar' ? asked : 'en';
  const minutes = (name: 'iftar' | 'fast') => reminders[name].find((one) => String(one) === query.get(name));
  return calendar(id, town, rowsOf(data.from, town), lang, iftarWords[lang], { iftar: minutes('iftar'), fast: minutes('fast') });
}

/** A line on the front page, until Ramadan is over. */
export const iftarBanner = (lang: Lang, home: string) =>
  isOver() ? '' : `<p class="wrap season"><a href="${home}iftar/"><b>${esc(iftarWords[lang].title)}</b> ${esc(iftarWords[lang].banner)}</a></p>`;

export function iftarBody(lang: Lang): string {
  const w = iftarWords[lang];
  const town = iftarTowns[first]!;
  const select = (id: string, label: string, options: [string, string][], chosen: string) =>
    `<div><label for="${id}">${esc(label)}</label><select id="${id}" name="${id}">${options.map(([value, text]) => `<option value="${value}"${value === chosen ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select></div>`;
  const before = (list: number[]): [string, string][] => [['', w.none], ...list.map((n): [string, string] => [String(n), n ? w.minutes.replace('{n}', String(n)) : w.exact])];
  const dates = [data.from, data.to].map((date) => esc(day(lang, date))).join(' – ');
  return `<div class="wrap iftar" id="iftar">
  <h1>${esc(w.page)}</h1><p class="lead">${esc(w.lead)}</p>
  ${isOver() ? `<p class="problem">${esc(w.over)}</p>` : ''}
  <div class="split"><div>
    <div class="fields one">${select('town', w.town, Object.entries(iftarTowns).map(([id, one]) => [id, nameOf(lang, one)]), first)}</div>
    <h2>${esc(w.picture)}</h2>
    <p class="buttons"><button type="button" class="act" data-act="save">${esc(w.save)}</button><button type="button" class="act" data-act="share" hidden>${esc(w.share)}</button></p>
    <p class="problem" role="status" hidden></p>
    <h2>${esc(w.calendar)}</h2>
    <div class="fields">${select('before-iftar', w.beforeIftar, before(reminders.iftar), '10')}${select('before-fast', w.beforeFast, before(reminders.fast), '')}</div>
    <p class="buttons"><a class="act" data-act="add" href="/iftar/${first}.ics?lang=${lang}&amp;iftar=10" download>${esc(w.add)}</a></p>
    <ul class="hints">${w.help.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>
  </div>
  <canvas width="${pictureSize.width}" height="${pictureSize.height}" role="img" aria-label="${esc(w.alt.replace('{town}', nameOf(lang, town)))}"></canvas></div>
  <h2>${esc(w.month)}</h2>
  <p class="hints">${dates}. ${esc(`${w.expected} ${w.safe} ${w.wait}`)}</p>
  <div class="answer" aria-live="polite">${monthTable(rowsOf(data.from, town), lang, w)}</div>
  <script type="application/json" id="iftar-data">${JSON.stringify({ lang, from: data.from, towns: iftarTowns, w }).replace(/</g, '\\u003c')}</script>
</div>`;
}
