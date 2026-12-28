import { ToolError } from './core.ts';
import type { Stop } from './data/types.ts';
import { findPlace } from './places.ts';
import { distance, loose } from './text.ts';

/** `exact` have this very name. `wide` also have it as a part of a longer name, as "Relais Bardo" has Bardo. */
export interface Found { exact: number[]; wide: number[] }

/** Whole words, with spaces around: "Menzeh5" is " menzeh 5 ". */
const words = (text: string) => ` ${text.replace(/(\p{L}{3,})(\d+)(?!\p{L})/gu, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(loose).filter(Boolean).join(' ')} `;

/** Finds stops by any spelling. `more` gives other names to a stop, and such a name means those stops only. `missing` says what to do when there is none. */
export function finder(stops: Stop[], more: Record<string, string[]>, missing: string, respell: (name: string) => string[] = () => []) {
  const names = stops.map(([fr, ar, aliases]) => [fr, ar, ...aliases, ...(more[fr] ?? []), ...respell(fr)]);
  const keys = names.map((list) => list.map(loose));
  const chosen = new Set(Object.values(more).flat().map(loose));
  const parts = names.map((list) => list.map(words));
  return (text: string): Found => {
    const place = findPlace(text);
    const wanted = [...new Set([text, ...(place ? [place.name, place.ar] : [])])];
    const all = (match: (i: number) => boolean) => stops.flatMap((_, i) => (match(i) ? [i] : []));
    const exact = all((i) => wanted.some((name) => keys[i]!.includes(loose(name))));
    if (exact.length && wanted.some((name) => chosen.has(loose(name)))) return { exact, wide: exact };
    const wide = all((i) => wanted.some((name) => words(name).trim().length > 2 && parts[i]!.some((other) => other.includes(words(name)))));
    if (exact.length || wide.length) return { exact, wide: [...new Set([...exact, ...wide])] };
    const score = (i: number) => Math.min(...keys[i]!.map((name) => distance(name, loose(text))));
    const close = [...new Set(all((i) => score(i) <= Math.max(1, loose(text).length / 3)).sort((a, b) => score(a) - score(b)).map((i) => stops[i]![0]))].slice(0, 5);
    throw new ToolError(`No stop called "${text}". ${close.length ? `Close names: ${close.join(', ')}. Call again with one of these, or ask. ` : ''}${missing}`);
  };
}
