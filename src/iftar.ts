import type { Place } from './places.ts';
import { calculate } from './tools/prayer.ts';

/** The town as it stands in an address: Béja → beja. */
export const slug = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll(' ', '-');

/** For each town its two names, and for each day the start of the fast and iftar: "05471754". */
export const iftarTimes = (places: Place[], days: string[]): Record<string, [name: string, ar: string, times: string]> =>
  Object.fromEntries(places.map(({ name, ar, lat, lon }) => [
    slug(name),
    [name, ar, days.map((date) => { const { fajr, maghrib } = calculate(lat, lon, date); return `${fajr}${maghrib}`.replaceAll(':', ''); }).join(' ')],
  ]));
