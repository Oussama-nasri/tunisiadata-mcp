// Small line icons, drawn for this site on a 24 by 24 grid.
const icon = (body: string, name = '') => `<svg class="icon${name && ` ${name}`}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;

export const check = icon('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'ok');
export const down = icon('<path d="M6 9.5l6 6 6-6"/>', 'down');
export const copy = icon('<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.500 5V4.500a2 2 0 0 0-2-2H5.500a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/>', 'copy');
export const again = icon('<path d="M4 12a8 8 0 1 0 2.600-5.900L4 8.500M4 4v4.500h4.500"/>');
export const out = icon('<path d="M7.500 16.500l9-9M9 7.500h7.500V15"/>', 'out');
export const moon = icon('<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>', 'moon');
export const sun = icon('<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/>', 'sun');
/** Our mark: a crescent and a dot. */
export const mark = '<svg class="mark" viewBox="0 0 28 24" aria-hidden="true"><path d="M17.500 4.300a9 9 0 1 0 0 15.400 7.600 7.600 0 0 1 0-15.400z"/><circle cx="22" cy="12" r="2.700"/></svg>';
