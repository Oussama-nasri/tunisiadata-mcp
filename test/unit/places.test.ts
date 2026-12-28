import { expect, test } from 'vitest';
import { between, governorates, kilometres, search } from '../../src/tools/places.ts';
import { connect } from '../helpers.ts';

const found = (text: string, governorate?: string) => search(text, governorate).cities.map(({ city, codes }) => `${city} ${codes.map(({ code }) => code).join(' ')}`);

test('the list is complete and well formed', () => {
  expect(governorates).toHaveLength(24);
  const cities = governorates.flatMap((governorate) => governorate.cities);
  expect(cities).toHaveLength(278);
  expect(new Set(cities.flatMap((city) => Object.keys(city.codes))).size).toBe(971);
  expect(cities.filter((city) => !Object.keys(city.codes).length).map((city) => city.fr)).toEqual(['Aïn Djeloula']);
  for (const governorate of governorates) {
    expect(governorate.cities.some((city) => city.codes[governorate.main]), governorate.fr).toBe(true);
    for (const city of governorate.cities) {
      expect(city.ar, city.fr).toMatch(/^[\u0600-\u06ff\s-]+$/);
      if (city.main) expect(Object.keys(city.codes), city.fr).toContain(city.main);
      for (const [code, places] of Object.entries(city.codes)) {
        expect(code).toMatch(/^\d{4}$/);
        expect(places.length, `${city.fr} ${code}`).toBeGreaterThan(0);
      }
    }
  }
});

test('census, areas and borders hold together', () => {
  const total = (list: { population_2024: number }[]) => list.reduce((sum, item) => sum + item.population_2024, 0);
  expect(total(governorates)).toBe(11_972_169); // the census total
  // Figures printed in the statistics institute's own reports.
  for (const [name, people] of Object.entries({ Tunis: 1_075_306, Sfax: 1_047_468, Nabeul: 863_172, Ariana: 668_552, Bizerte: 607_388, Béja: 311_417 })) expect(governorates.find(({ fr }) => fr === name)!.population_2024, name).toBe(people);
  for (const governorate of governorates) {
    expect(total(governorate.cities), governorate.fr).toBe(governorate.population_2024);
    expect(Math.abs(governorate.cities.reduce((sum, city) => sum + city.area_km2, 0) - governorate.area_km2), governorate.fr).toBeLessThan(1);
    expect(governorate.phone).toMatch(/^7[1-8]$/);
    for (const name of governorate.neighbours) expect(governorates.find(({ fr }) => fr === name)!.neighbours, `${governorate.fr}, ${name}`).toContain(governorate.fr);
    for (const { lat, lon, fr } of [governorate, ...governorate.cities]) expect(lat > 30 && lat < 37.6 && lon > 7.5 && lon < 11.7, fr).toBe(true);
  }
});

test('gives the facts about a place, and compares the governorates', () => {
  expect(search('gafsa').governorates).toMatchObject([{ region: 'South West', phone_prefix: '76', population_2024: 388_776, neighbours: ['Kasserine', 'Sidi Bouzid', 'Tozeur', 'Kébili', 'Gabès'] }]);
  expect(search('hammamet').cities[0]).toMatchObject({ population_2024: 96_181, people_per_km2: 296 });
  for (const name of ['Tunisia', 'tunisie', 'الجمهورية التونسية']) expect(search(name)).toMatchObject({ matched: 'country', cities: [] });
  expect(search('tunisie').governorates).toHaveLength(24);
  expect(search('tounes').matched).toBe('governorate'); // the capital, as in every other tool
  expect(search('ain djeloula').cities[0]).toMatchObject({ codes: [], main_code: null });
});

test('has the codes that the Post prints on its own pages', () => {
  const post = { Ariana: '2080', 'Ben Arous': '2013', Manouba: '2010', Nabeul: '8000', Zaghouan: '1100', Bizerte: '7000', Béja: '9000', Siliana: '6100', Sousse: '4000', Monastir: '5000', Sfax: '3000', Gafsa: '2100', Tozeur: '2200', Kébili: '4200', Gabès: '6000', Médenine: '4100', Tataouine: '3200', Kasserine: '1200', 'Sidi Bouzid': '9100', Hammamet: '8050', Zarzis: '4170', 'Menzel Bourguiba': '7050', 'Ras Jebel': '7070', 'Djerba Houmet Souk': '4180' };
  for (const [name, code] of Object.entries(post)) expect(search(name).main_code, name).toBe(code);
});

test('knows governorates, cities, neighbourhoods and codes, in the spellings people use', () => {
  expect(search('sfa9es')).toMatchObject({ matched: 'governorate', main_code: '3000' });
  expect(search('wilayet gabes').main_code).toBe('6000');
  for (const name of ['hammamet', 'الحمامات', '7ammamet']) expect(search(name)).toMatchObject({ matched: 'city', main_code: '8050' });
  expect(search('djerba')).toMatchObject({ matched: 'city', main_code: null });
  expect(found('djerba')).toHaveLength(3);
  expect(found('menzah 6')).toEqual(['Ariana Ville 2091']);
  expect(found('sidi bou said', 'tunis')).toEqual(['Carthage 2026']);
  expect(found('laouina')).toEqual(['La Marsa 2045']);
  expect(search('2037')).toMatchObject({ matched: 'code', cities: [{ city: 'Ariana Ville' }] });
});

test('a neighbourhood found in many places shows the numbered ones too, and can be narrowed', () => {
  const all = search('ennasr');
  expect(all.cities[0]).toMatchObject({ city: 'Ariana Ville', codes: [{ code: '2037', places: ['Cité Ennasr 1', 'Cité Ennasr 2'] }] });
  expect(all.more_codes).toBeGreaterThan(0);
  expect(found('hay ennasr', 'أريانة')).toEqual(['Ariana Ville 2037', 'Mnihla 2094', 'Raoued 2083']);
});

test('knows the 2,083 official areas in Arabic, each inside its governorate', () => {
  const all = governorates.flatMap((governorate) => governorate.cities.flatMap((city) => city.imadas.map((imada) => ({ governorate, city, imada }))));
  expect(all).toHaveLength(2083);
  for (const { governorate, city, imada: [fr, ar, lat, lon] } of all) {
    expect(ar, fr).toMatch(/[\u0600-\u06ff]/);
    expect(kilometres(city, { lat, lon }), `${governorate.fr}, ${city.fr}, ${fr}`).toBeLessThan(170); // Remada is that large
  }
  for (const name of ['سيدي بو سعيد', 'سيدي بوسعيد']) expect(found(name)).toEqual(['Carthage 2026']);
  expect(found('خزندار')).toEqual(['Le Bardo 2017']);
  expect(found('حي النصر')[0]).toBe('Ariana Ville 2037'); // and not the town of Nasrallah
});

test('measures from place to place, and asks when a name is not clear', () => {
  expect(between('sousse', 'sfa9es')).toMatchObject({ km: 122, direction: 'south', from: { name: 'Sousse', position: 'town' }, to: { name: 'Sfax' } });
  expect(between('sfax', 'sousse')).toMatchObject({ km: 122, direction: 'north' });
  expect(between('tunis', 'djerba')).toMatchObject({ to: { name: 'Djerba', governorate: 'Médenine' } });
  expect(() => between('sfax', 'ennasr')).toThrow('Ask which one');
  expect(between('sfax', 'Khaznadar').to).toMatchObject({ name: 'Khaznadar', position: 'middle of the area' });
  expect(between('tunis', 'sidi bou said, tunis').to.name).toBe('Sidi Bou Said');
  expect(() => between('sfax', 'صفاقس')).toThrow('same place');
  expect(() => between('sfax', '2037')).toThrow('not a code');
  const [first] = search('hammamet').nearest;
  expect(first).toMatchObject({ city: 'Nabeul', km: 12 });
  expect(search('sfax').nearest).toEqual([]);
});

test('says so instead of guessing', async () => {
  expect(() => search('حي الملاعب')).toThrow('Latin letters');
  expect(() => search('kelibya')).toThrow('Kélibia');
  expect(() => search('9999')).toThrow('do not guess');
  expect(() => search('ennasr', 'atlantis')).toThrow('The 24 are');
  expect(() => search('?!')).toThrow('Give a name');
  const { call } = await connect();
  expect((await call('tunisia_places', { search: 'hammamet' })).data.notes.join()).toContain('2015');
});
