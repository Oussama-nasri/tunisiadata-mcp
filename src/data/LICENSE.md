# Train data

`trains.json` is made from the [Thniya](https://github.com/mohamedelhafi/thniya) database by `scripts/build-trains.ts`. The Thniya commit used is in the file's `commit` field.

- **Licence:** [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). If you publish a changed version of the data, it must keep this licence and this credit.
- **Station positions:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL.
- **Times:** published by SNCFT for winter 2026-2027. Thniya found no licence for them, and reuses them as facts with their source and date.

The data is not official and may contain errors.

# Town coordinates

The coordinates in `src/places.ts` come from [GeoNames](https://www.geonames.org/) (CC BY 4.0), through Open-Meteo.
