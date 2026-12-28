// Tunisians write one place many ways: Sfax, صفاقس, sfa9es. `key` folds the spelling
// differences that carry no meaning, so a short alias list can cover the rest.

/** In Arabizi, digits stand for Arabic letters. They only count as letters next to one. */
const arabizi: Record<string, string> = { '3': 'a', '5': 'kh', '7': 'h', '8': 'gh', '9': 'k' };

export function key(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '') // accents, and Arabic short vowels
    .replace(/(?<=[a-z])[35789]|[35789](?=[a-z])/g, (digit) => arabizi[digit]!)
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ـ/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(?:el|al|il|le|la|les) (?=\S)/, '')
    .replace(/(^| )ال(?=\p{L}{2})/gu, '$1')
    .replace(/([a-z])\1/g, '$1'); // soussa = sousa
}

/** "Souassi" is "Essouassi", and "Houmet Souk" is written with or without the space. */
export const loose = (text: string) => key(text).replaceAll(' ', '').replace(/ou/g, 'u').replace(/^e(?=[nsztrdl]|ch)/, '');

/** Number of single-letter edits between two strings, for "did you mean" suggestions. */
export function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', hellip: '…', rsquo: '’', lsquo: '‘' };
const decode = (text: string) =>
  text.replace(/&(?:#(x?)([0-9a-f]{1,6})|(\w{2,8}));/gi, (all, hex, code, name) => {
    if (name) return entities[name] ?? all;
    const point = parseInt(code, hex ? 16 : 10);
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : ' ';
  });
/** The words of a piece of HTML, without its tags. */
export const clean = (text: string) => decode(decode(text.replace(/<!\[CDATA\[|\]\]>/g, ''))).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
