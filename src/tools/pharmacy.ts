import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import { expectShape, getText, provenance, ToolError, tunisNow, type Deps } from '../core.ts';
import { clean } from '../text.ts';
import { holidayOn } from '../timetable.ts';
import { governorates, kilometres, point, type Point } from './places.ts';

const site = 'https://www.pharmaciedegarde.tn';
const provider = 'pharmaciedegarde.tn';

export const input = z.object({
  place: z.string().trim().min(2).max(80).describe('Town, delegation or neighbourhood where the user is, in any spelling: Sfax, صفاقس, sfa9es. Ask if unknown.'),
  limit: z.number().int().min(1).max(15).default(5),
});
const services = ['night', 'duty', 'day'] as const;
type Service = (typeof services)[number];
const output = z.object({
  place: z.string(),
  governorate: z.string(),
  service: z.enum(services).describe('night: pharmacies of the night. duty: "pharmacie de garde", the few that open on Saturday afternoon, Sunday and holidays. day: an ordinary working day'),
  date: z.string(),
  time: z.string().describe('Tunisian time of this answer'),
  pharmacies: z
    .array(
      z.object({
        name: z.string(),
        area: z.string(),
        address: z.string().nullable(),
        phone: z.string().nullable().describe('Always give it. Null: no number on the site that works, so opening cannot be confirmed'),
        open_until: z.string().nullable(),
        km: z.number().nullable().describe('Straight line from the middle of the place asked, not from the user. The road is longer. Null: the site puts it in a wrong place'),
        map: z.string().describe('Directions, or a search by name when position is not "map"'),
        position: z.enum(['map', 'area', 'unknown']).describe('area: its point on the site’s map is wrong, so km is for the middle of its area. Then tell the user to ask for the address by phone'),
      }),
    )
    .describe('Listed as open now, nearest first'),
  more: z.number().describe('Others open now in the governorate, further away'),
  site_checked: z.string().describe('When the site last checked which pharmacies are open, Tunisian time'),
  page: z.string().describe('Give this link to the user'),
  ...provenance,
});

const text = z.string().trim().max(200);
const hours = z.object({ dayOfWeek: z.union([z.string(), z.array(z.string())]).optional(), opens: z.string(), closes: z.string() });
/** Hours of one day only: how the site writes a duty. */
const special = hours.extend({ validFrom: z.iso.date(), validThrough: z.iso.date() });
const listed = z.object({
  name: text.min(1),
  url: z.string(),
  // Some are old numbers that start with 0, which nobody can call now.
  telephone: z.string().regex(/^(?:\+216)? ?[2-9][\d ]{7,10}$/).optional().catch(undefined),
  address: z.object({ addressLocality: text.optional(), streetAddress: text.optional() }),
  geo: z.object({ latitude: z.number().min(30).max(38), longitude: z.number().min(7).max(12) }).optional(),
  openingHoursSpecification: z.union([hours, z.array(hours)]).optional(),
  specialOpeningHoursSpecification: z.union([special, z.array(special)]).optional(),
});
const list = z.object({ '@type': z.literal('ItemList'), name: z.string(), itemListElement: z.array(z.object({ item: listed })) });

const months = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const plain = (words: string) => words.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const minutesOf = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Which pharmacies are meant to be open now, by the hours of the pharmacists' order: from 08:30 to 19:30, and in June, July and August from 08:00 to 20:00. */
export function serviceAt(date: string, minutes: number): Service {
  const summer = ['06', '07', '08'].includes(date.slice(5, 7));
  const [open, close, saturday] = summer ? [480, 1200, 810] : [510, 1170, 780];
  if (minutes < open! || minutes >= close!) return 'night';
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || holidayOn(date) || (day === 6 && minutes >= saturday!) ? 'duty' : 'day';
}

/** By day, the machine-readable list still holds the night pharmacies. The ones open now are only in the page, under their own heading. */
function openInPage(html: string): { service: Service; items: z.infer<typeof listed>[] } | undefined {
  const [, body = ''] = html.split('<h2 id="ouvertes">');
  const title = plain(clean(body.slice(0, body.indexOf('</h2>'))));
  const service = title.startsWith('pharmacies de jour') ? 'day' : title.startsWith('pharmacies de garde') ? 'duty' : undefined;
  if (!service) return;
  const [, opens, half = '00', closes, past = '00'] = plain(clean(html.match(/<p class="pastille[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '')).match(/de (\d{1,2}) h(?: (\d\d))? a (\d{1,2}) h(?: (\d\d))?/) ?? [];
  const openingHoursSpecification = opens && closes ? { opens: `${opens.padStart(2, '0')}:${half}`, closes: `${closes.padStart(2, '0')}:${past}` } : undefined;
  let area: string | undefined;
  const items = [];
  for (const [part, heading, id, card] of body.matchAll(/<span class="nom-secteur">([\s\S]*?)<\/span>|<h3 class="lieu">[\s\S]*?<\/a>|<li class="ph" id="([a-z]+)-\d+"[^>]*>([\s\S]*?)<\/li>/g)) {
    if (!card) area = clean(heading ?? part);
    else if (id === 'ph') {
      const [, lat, lon] = card.match(/destination=(-?[\d.]+)(?:%2C|,)(-?[\d.]+)/i) ?? [];
      const geo = { latitude: Number(lat), longitude: Number(lon) };
      items.push({
        name: clean(card.match(/<h3>([\s\S]*?)<\/h3>/)?.[1] ?? ''),
        url: '',
        telephone: card.match(/href="tel:([^"]*)"/)?.[1],
        address: { addressLocality: area, streetAddress: clean(card.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? '').slice(0, 200) || undefined },
        geo: listed.shape.geo.safeParse(geo).success ? geo : undefined,
        openingHoursSpecification,
      });
    }
  }
  // The page says how many there are. Another number means that we read it wrongly.
  if (String(items.length) !== title.match(/(\d+)$/)?.[1]) return;
  return { service, items: expectShape(provider, z.array(listed), items) };
}

/** What a page of the site says: the kind of pharmacies it lists now, the list, and when it last looked. */
export function readPage(html: string) {
  const lists = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(([, json]) => {
    try {
      const body = JSON.parse(json!);
      return ((body['@graph'] ?? [body]) as unknown[]).filter((one) => (one as { '@type'?: string } | null)?.['@type'] === 'ItemList');
    } catch {
      return [];
    }
  });
  const pages: { service: Service | undefined; items: z.infer<typeof listed>[] }[] = expectShape(provider, z.array(list).min(1), lists).map(({ name, itemListElement }) => {
    const title = plain(name);
    const service: Service | undefined = title.includes('de nuit') ? 'night' : title.includes('de garde') ? 'duty' : title.includes('de jour') ? 'day' : undefined;
    return { service, items: itemListElement.map(({ item }) => item) };
  });
  const now = openInPage(html);
  if (now) pages.push(now);
  const [, day, month, year, clock] = plain(html).match(/dernier releve national des pharmacies ouvertes le (\d{1,2})(?:er)? (\p{L}+) (\d{4}) a (\d{2}:\d{2})/u) ?? [];
  const at = months.indexOf(month ?? '');
  if (at < 0) throw new ToolError(`${provider} no longer says when it last checked. Do not name a pharmacy. Give the user this link: ${site}/`);
  return { pages, checked: { date: `${year}-${String(at + 1).padStart(2, '0')}-${day!.padStart(2, '0')}`, time: clock! } };
}

const cities = governorates.flatMap((governorate) => governorate.cities.map((city) => ({ lat: city.lat, lon: city.lon, in: governorate.fr })));
/** Where a pharmacy is. A few points on the site are wrong, one by 180 km, so each is compared with the area that the site names. */
function locate(item: z.infer<typeof listed>, governorate: string): { at: Point | null; position: 'map' | 'area' | 'unknown' } {
  const at = item.geo && { lat: item.geo.latitude, lon: item.geo.longitude };
  let area: ReturnType<typeof point> | undefined;
  try {
    if (item.address.addressLocality) area = point(item.address.addressLocality, governorate);
  } catch (error) {
    if (!(error instanceof ToolError)) throw error; // our map does not have this area
  }
  // In the desert, the middle of a delegation can be 40 km from the main town, where its pharmacies are.
  const seat = area?.end.position === 'middle of the area' && governorates.find(({ fr }) => fr === governorate);
  const right = at && (area ? kilometres(area, at) <= 30 || (seat && kilometres(seat, at) <= 15) : cities.reduce((x, y) => (kilometres(y, at) < kilometres(x, at) ? y : x)).in === governorate);
  if (right) return { at, position: 'map' };
  return area ? { at: area, position: 'area' } : { at: null, position: 'unknown' };
}

/** The end of the opening time that `minutes` falls in, or undefined when it falls in none. */
function closing(item: z.infer<typeof listed>, date: string, minutes: number): string | null | undefined {
  const days = [item.specialOpeningHoursSpecification ?? []].flat();
  // A duty is for its own day. A list left from another day must not open a pharmacy today.
  const all = days.length ? days.filter(({ validFrom, validThrough }) => validFrom <= date && date <= validThrough) : [item.openingHoursSpecification ?? []].flat();
  if (!all.length) return days.length ? undefined : null;
  const today = new Date(`${date}T00:00:00Z`).getUTCDay();
  return all.find(({ dayOfWeek, opens, closes }) => {
    const on = (day: number) => !dayOfWeek || [dayOfWeek].flat().some((name) => name.endsWith(weekdays[day]!));
    const [from, to] = [minutesOf(opens), minutesOf(closes)];
    return from < to ? on(today) && minutes >= from && minutes < to : (on(today) && minutes >= from) || (on((today + 6) % 7) && minutes < to);
  })?.closes.slice(0, 5);
}

export function registerPharmacy(server: McpServer, deps: Deps) {
  server.registerTool(
    'tunisia_pharmacies',
    {
      title: 'Pharmacies open now in Tunisia',
      description:
        'Pharmacies open right now near a Tunisian town, nearest first, with phone and map: night pharmacies (صيدلية الليل), "pharmacies de garde" on Saturday afternoon, Sunday and holidays, and day pharmacies. Read live. ' +
        'For questions like "win famma pharmacie de nuit fi Sfax?", "صيدلية محلولة توا في سوسة" or "pharmacie de garde à Tunis". ' +
        'It answers for now only, not for tonight or tomorrow. It gives no medical advice. In a life-threatening emergency, say to call 190 first.',
      inputSchema: input,
      outputSchema: output,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ place, limit }) => {
      const spot = point(place);
      const { date, minutes } = tunisNow(deps.now());
      const page = `${site}/${plain(spot.end.governorate).replaceAll(' ', '-')}/`;
      const refer = `Do not name a pharmacy. Give the user this link: ${page} and the number 190 for an emergency.`;
      const { pages, checked } = readPage(await getText(deps, provider, new URL(page), 300, refer));

      const age = (Date.parse(date) - Date.parse(checked.date)) / 60_000 + minutes - minutesOf(checked.time);
      if (age > 24 * 60 || age < -60) throw new ToolError(`${provider} last checked on ${checked.date} at ${checked.time}, which is too old to rely on. ${refer}`);

      // Two clocks must agree: ours, and the kind of list that the site shows. A holiday that we do not expect can turn a day into duty.
      const expected = serviceAt(date, minutes);
      const now = pages.find(({ service }) => service === expected) ?? (expected === 'day' ? pages.find(({ service }) => service === 'duty') : undefined);
      if (!now?.service) throw new ToolError(`The list on ${provider} does not match the hour in Tunisia: the service may be changing over. Try again in ten minutes. ${refer}`);

      const open = now.items
        .flatMap((item) => {
          const open_until = closing(item, date, minutes);
          if (open_until === undefined) return [];
          const { at, position } = locate(item, spot.end.governorate);
          return [{ item, open_until, at, position, km: at ? kilometres(spot, at) : Infinity }];
        })
        .sort((a, b) => a.km - b.km);
      if (!open.length) throw new ToolError(`${provider} lists no pharmacy open now in ${spot.end.governorate}. One may still be open. ${refer}`);

      const structuredContent = {
        place: spot.end.name,
        governorate: spot.end.governorate,
        service: now.service,
        date,
        time: `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`,
        pharmacies: open.slice(0, limit).map(({ item, open_until, at, position, km }) => ({
          name: item.name,
          area: item.address.addressLocality ?? spot.end.governorate,
          address: item.address.streetAddress || null,
          phone: item.telephone ?? null,
          open_until,
          km: at ? Math.round(km * 10) / 10 : null,
          map: position === 'map' ? `https://www.google.com/maps/dir/?api=1&destination=${at!.lat}%2C${at!.lon}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name}, ${item.address.addressLocality ?? spot.end.governorate}`)}`,
          position,
        })),
        more: Math.max(0, open.length - limit),
        site_checked: `${checked.date} ${checked.time}`,
        page,
        source: { name: 'pharmaciedegarde.tn, a private directory, read live', url: page, licence: 'No reuse terms found. Name the site and give its link' },
        freshness: 'published' as const,
        notes: [
          'Always tell the user to call before going. The site finds open pharmacies by itself several times a day; it is not the official list, and a pharmacy can close or swap its turn.',
          'In a life-threatening emergency, call 190 (SAMU) or go to a hospital. Do not wait for a pharmacy.',
          'The official app of the pharmacists’ order, ApothiCare, also shows the pharmacies on duty.',
          `Only the governorate of ${spot.end.governorate} was searched. Near its border, a pharmacy next door can be closer.`,
          ...(open[0]!.km > 10 && open[0]!.at ? [`The nearest one listed is about ${Math.round(open[0]!.km)} km away. The site may miss a closer one: say so, and suggest asking the nearest hospital.`] : []),
          ...(now.service === 'day' ? ['Many day pharmacies close between about 13:00 and 15:00.'] : []),
        ],
      };
      return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
    },
  );
}
