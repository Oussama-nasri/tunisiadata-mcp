# Train data

`trains.json` is made from the [Thniya](https://github.com/mohamedelhafi/thniya) database by `scripts/build-trains.ts`. The Thniya commit used is in the file's `commit` field.

- **Licence:** [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). If you publish a changed version of the data, it must keep this licence and this credit.
- **Station positions:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL.
- **Times:** published by SNCFT for winter 2026-2027. Thniya found no licence for them, and reuses them as facts with their source and date.

The data is not official and may contain errors.

# Postal codes

`postal-codes.json` is made by `scripts/build-postal.ts` from two sources:

- **Codes and neighbourhoods:** [TuniPost](https://github.com/walidsa3d/tunipost) by Walid Saad, 2015, [MIT](https://github.com/walidsa3d/tunipost/blob/master/LICENSE). It does not say where it got them. Its spellings are kept, with tidier capitals.
- **City names in French and Arabic:** [map-tunisia](https://github.com/Alaa-Taieb/map-tunisia) 1.4.0, © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL 1.0. So this file is ODbL too.

We added three entries that TuniPost misses, listed in the script: La Marsa 2070, and El Aouina (also as Laouina) 2045. The Tunisian Post did not check this list.

# Town coordinates

The coordinates in `src/places.ts` come from [GeoNames](https://www.geonames.org/) (CC BY 4.0), through Open-Meteo.
