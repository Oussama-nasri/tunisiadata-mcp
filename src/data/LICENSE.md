# Train data

`trains.json` is made from the [Thniya](https://github.com/mohamedelhafi/thniya) database by `scripts/build-trains.ts`. The Thniya commit used is in the file's `commit` field.

- **Licence:** [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). If you publish a changed version of the data, it must keep this licence and this credit.
- **Station positions:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL.
- **Times:** published by SNCFT for winter 2026-2027. Thniya found no licence for them, and reuses them as facts with their source and date.

The data is not official and may contain errors.

# Places and postal codes

`places.json` is made by `scripts/build-places.ts`. It is under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), from these sources:

- **Names, areas, positions and borders:** [map-tunisia](https://github.com/Alaa-Taieb/map-tunisia) 1.4.0 by Alaa Taieb, ODbL 1.0. Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- **Population:** the 2014 and 2024 censuses of the Institut National de la Statistique, through map-tunisia. The cities add up to the national total, 11,972,169.
- **Phone area codes:** the regional directory of the [Ministry of the Interior](https://b3.interieur.gov.tn/fr/contact), read on 28 December 2026.
- **Postal codes and neighbourhoods:** [TuniPost](https://github.com/walidsa3d/tunipost) by Walid Saad, 2015, [MIT](https://github.com/walidsa3d/tunipost/blob/master/LICENSE). It does not say where it got them. The Tunisian Post did not check them.

What we changed, all of it in the script:

- Added three places that TuniPost misses: La Marsa 2070, and El Aouina (also as Laouina) 2045.
- Read "Sfax Est" as today's Sfax Ouest: the neighbourhoods are the same.
- Kept Douz as one city, with the figures of Douz Nord and Douz Sud added up.
- Moved a village to the city created around it since 2015, when their names match.

# Town coordinates

The coordinates in `src/places.ts` come from [GeoNames](https://www.geonames.org/) (CC BY 4.0), through Open-Meteo.
