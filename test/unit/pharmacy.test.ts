import { expect, test } from 'vitest';
import { serviceAt } from '../../src/tools/pharmacy.ts';
import { connect } from '../helpers.ts';

/** A page like those of the site, with invented pharmacies. */
const shop = (name: string, latitude: number, longitude: number, hours: unknown = { opens: '19:30', closes: '08:30' }, telephone: string | undefined = '+21670000001') => ({
  '@type': 'ListItem', item: { '@type': 'Pharmacy', name, url: 'https://www.pharmaciedegarde.tn/sfax/#nuit-1', telephone, address: { addressLocality: 'Sfax Ville', streetAddress: '1, rue inventée' }, geo: { latitude, longitude }, openingHoursSpecification: hours },
});
const sheet = (title: string, items: unknown[], checked = '28 décembre 2026 à 02:00') =>
  `<html><script type="application/ld+json">${JSON.stringify({ '@graph': [{ '@type': 'BreadcrumbList' }, { '@type': 'ItemList', name: title, itemListElement: items }] })}</script><p>Dernier relevé national des pharmacies ouvertes le ${checked}.</p></html>`;
const night = sheet('Pharmacies de nuit à Sfax', [shop('Loin', 34.9, 10.5), shop('Près', 34.74, 10.76), shop('Fermée', 34.74, 10.76, { opens: '08:30', closes: '19:30' }), shop('Sans numéro', 34.75, 10.77, undefined, 'appelez')]);
const ask = async (now: string, html: string, place = 'sfa9es', status = 200) => {
  const asked: string[] = [];
  const { call } = await connect({ now: () => new Date(now), fetch: async (url) => { asked.push(url); return new Response(html, { status }); } });
  return { ...(await call('tunisia_pharmacies', { place })), asked };
};

test('gives the night pharmacies, nearest first, and leaves out a closed one', async () => {
  const { data, error, asked } = await ask('2026-12-28T04:00:00Z', night);
  expect(error).toBeUndefined();
  expect(asked).toEqual(['https://www.pharmaciedegarde.tn/sfax/']);
  expect(data).toMatchObject({ governorate: 'Sfax', service: 'night', time: '05:00', site_checked: '2026-12-28 02:00', more: 0 });
  expect(data.pharmacies.map((one: any) => one.name)).toEqual(['Près', 'Sans numéro', 'Loin']);
  expect(data.pharmacies[0]).toMatchObject({ phone: '+21670000001', open_until: '08:30' });
  expect(data.pharmacies[1].phone).toBeNull();
  expect(data.notes.join()).toContain('190');
});

test('names nobody when the list is old, does not fit the hour, or cannot be read', async () => {
  for (const [now, html, status] of [
    ['2026-12-29T04:00:00Z', night, 200], // checked 27 hours before
    ['2026-12-28T10:00:00Z', night, 200], // a night list at 11:00
    ['2026-12-28T04:00:00Z', '<html>new design</html>', 200],
    ['2026-12-28T04:00:00Z', night.replace('Dernier relevé', 'Relevé'), 200],
    ['2026-12-28T04:00:00Z', night, 503],
    ['2026-12-28T04:00:00Z', sheet('Pharmacies de nuit à Sfax', []), 200],
  ] as const) {
    const { data, error } = await ask(now, html, 'Sfax', status);
    expect(data).toBeUndefined();
    expect(error).not.toContain('Près');
  }
});

test('takes the pharmacies on duty on a Sunday, and refuses an ordinary day list then', async () => {
  const hours = { dayOfWeek: 'https://schema.org/Sunday', opens: '08:30', closes: '19:30' };
  const checked = '27 décembre 2026 à 09:00';
  const { data } = await ask('2026-12-27T10:00:00Z', sheet('Pharmacies de garde à Sfax', [shop('Garde', 34.74, 10.76, [hours])], checked));
  expect(data).toMatchObject({ service: 'duty', pharmacies: [{ name: 'Garde', open_until: '19:30' }] });
  expect((await ask('2026-12-27T10:00:00Z', sheet('Pharmacies de jour à Sfax', [shop('Jour', 34.74, 10.76, [hours])], checked))).error).toContain('does not match the hour');
});

test('knows which service is on', () => {
  const at = (date: string, clock: string) => serviceAt(date, Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3)));
  expect([at('2026-12-28', '08:29'), at('2026-12-28', '08:30'), at('2026-12-28', '19:30')]).toEqual(['night', 'day', 'night']);
  expect([at('2027-01-02', '12:59'), at('2027-01-02', '13:00'), at('2027-01-01', '10:00')]).toEqual(['day', 'duty', 'duty']);
  expect([at('2027-07-05', '08:00'), at('2027-07-05', '19:59'), at('2027-07-05', '20:00')]).toEqual(['day', 'day', 'night']);
});

test('finds the page of a governorate whose name has double letters or accents', async () => {
  for (const [place, page] of [['Sousse', 'sousse'], ['Le Kef', 'le-kef'], ['Kasserine', 'kasserine'], ['Béja', 'beja'], ['Sidi Bouzid', 'sidi-bouzid'], ['jerba', 'medenine']] as const)
    expect((await ask('2026-12-28T04:00:00Z', night, place)).asked).toEqual([`https://www.pharmaciedegarde.tn/${page}/`]);
});

test('does not trust a point far from the area that the site names', async () => {
  const wrong = (name: string, area: string) => { const one = shop(name, 36.8, 10.2); return { ...one, item: { ...one.item, address: { addressLocality: area } } }; };
  const { data } = await ask('2026-12-28T04:00:00Z', sheet('Pharmacies de nuit à Sfax', [shop('Loin', 34.9, 10.5), wrong('Mal placée', 'Sfax Ville'), wrong('Nulle part', 'Zone inconnue')]));
  expect(data.pharmacies.map((one: any) => [one.name, one.position])).toEqual([['Mal placée', 'area'], ['Loin', 'map'], ['Nulle part', 'unknown']]);
  expect(data.pharmacies[0].map).toContain('query=Mal%20plac');
  expect(data.pharmacies[2].km).toBeNull();
});

/** By day, the site keeps the night list in its data and writes the open pharmacies only in the page. */
const card = (id: string, name: string, lat = 34.74, phone = '+21670000002') =>
  `<li class="ph" id="${id}" data-ph="1"><div><h3>${name}</h3><span class="delai-ph"></span><p>Rue de l&#x27;Essai</p></div><a class="btn" href="tel:${phone}">Appeler</a><a href="https://www.google.com/maps/dir/?api=1&amp;destination=${lat}%2C10.760000">Google Maps</a></li>`;
const dayPage = (kind: string, count: number, cards: string) =>
  night.replace('</html>', `<p class="pastille pastille-jour">${count} ${kind} · de 8 h 30 à 19 h 30</p><h2 id="ouvertes">Pharmacies de ${kind} à Sfax <span class="nb">${count}</span></h2>${cards}<section class="groupe groupe-ferme"><h3 class="lieu"><a href="/x/">Thyna</a></h3>${card('nuit-9', 'De nuit')}</section></html>`).replace('à 02:00', 'à 08:31');

test('reads the day list from the page, by area, without the night pharmacies', async () => {
  const cards = `<details><span class="nom-secteur">Sfax Ville</span>${card('ph-1', 'L&#x27;Une')}</details><section><h3 class="lieu"><a href="/sfax/thyna/">Thyna</a><span>1 de jour</span></h3>${card('ph-2', 'Deux', 34.68, '+21604000000')}</section>`;
  const { data } = await ask('2026-12-28T08:00:00Z', dayPage('jour', 2, cards));
  expect(data).toMatchObject({ service: 'day', time: '09:00', more: 0 });
  expect(data.pharmacies).toMatchObject([
    { name: 'L\'Une', area: 'Sfax Ville', address: 'Rue de l\'Essai', phone: '+21670000002', open_until: '19:30', position: 'map' },
    { name: 'Deux', area: 'Thyna', phone: null, open_until: '19:30' },
  ]);
  const sunday = dayPage('garde', 2, cards).replace('le 28 décembre', 'le 27 décembre');
  expect((await ask('2026-12-27T09:00:00Z', sunday)).data).toMatchObject({ service: 'duty', pharmacies: [{ name: 'L\'Une' }, { name: 'Deux' }] });
});

test('refuses the day list when the count on the page is another one', async () => {
  const { data, error } = await ask('2026-12-28T08:00:00Z', dayPage('jour', 3, card('ph-1', 'Une')));
  expect(data).toBeUndefined();
  expect(error).toContain('190');
});

test('keeps a point in the main town when the middle of a wide delegation is far away', async () => {
  const south = sheet('Pharmacies de nuit à Tataouine', [32.93, 34.2].map((lat, i) => {
    const one = shop(`N${i}`, lat, 10.45);
    one.item.address.addressLocality = 'Tataouine Nord';
    return one;
  }));
  const { data } = await ask('2026-12-28T04:00:00Z', south, 'Tataouine');
  expect(data.pharmacies.map((one: any) => [one.name, one.position])).toEqual([['N0', 'map'], ['N1', 'area']]);
});

test('on a holiday, reads hours that are for one date, and trusts no list of another day', async () => {
  const duty = (date: string) => {
    const one = shop('Garde', 34.74, 10.76);
    const { openingHoursSpecification: _, ...item } = one.item;
    const specialOpeningHoursSpecification = { '@type': 'OpeningHoursSpecification', validFrom: date, validThrough: date, opens: '08:30', closes: '19:30' };
    return sheet('Pharmacies de garde à Sfax le 01/01/2027', [{ ...one, item: { ...item, specialOpeningHoursSpecification } }], '1er janvier 2027 à 10:00');
  };
  expect((await ask('2027-01-01T09:17:00Z', duty('2027-01-01'))).data).toMatchObject({ service: 'duty', site_checked: '2027-01-01 10:00', pharmacies: [{ name: 'Garde', open_until: '19:30' }] });
  for (const other of ['2026-12-27', '2027-01-03']) {
    const { data, error } = await ask('2027-01-01T09:17:00Z', duty(other));
    expect(data).toBeUndefined();
    expect(error).toContain('no pharmacy open now');
  }
});
