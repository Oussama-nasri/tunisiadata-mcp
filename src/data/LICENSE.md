# Train data

`trains.json` is made from the [Thniya](https://github.com/mohamedelhafi/thniya) database by `scripts/build-trains.ts`. The Thniya commit used is in the file's `commit` field.

- **Licence:** [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). If you publish a changed version of the data, it must keep this licence and this credit.
- **Station positions:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL.
- **Times:** published by SNCFT for winter 2026-2027. Thniya found no licence for them, and reuses them as facts with their source and date.

The data is not official and may contain errors.

# Metro, TGM and bus data

`city.json` is made by `scripts/build-buses.ts`. It is under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

- **Times:** the winter 2026-2027 posters of [TRANSTU](https://www.transtu.tn/fr/0143-marche-horaire-hiver-2026-2027.html). We copied the 18 posters by eye into `scripts/transtu/`. We found no licence, and reuse the times as facts with their source and date.
- **Stops and routes:** TRANSTU's open data and [OpenStreetMap](https://www.openstreetmap.org/copyright), © its contributors, both through [Thniya](https://github.com/mohamedelhafi/thniya), ODbL 1.0. The Thniya commit used is in the file's `commit` field.
- **What we changed:** two stops within 200 metres count as a place to change. A bus station called Carthage, on Avenue de Carthage in Tunis, is renamed so that it is not taken for the town.

# Coach data

`coaches.json` is made by the same script, from the public timetable search of [SNTRI](https://www.sntri.com.tn/), read on 28 December 2026 and kept in `scripts/sntri/`. We found no reuse terms, and reuse the times as facts with their source and date. Days without service, and some Arabic names, come from Thniya (ODbL 1.0), so the file is under the same licence.

- Line 700 to Tripoli is left out: SNTRI says it is suspended.
- 24 stops and two return trips are left out, because their times contradict the ones around them. The script prints them.
- 17 small stops without an Arabic name are left out.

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

# Louage fares

`louage.json` is made by `scripts/build-louage.ts` from the price lists of the Tunisian [Ministry of Transport](https://www.transport.tn/), one PDF a governorate, in force since 15 February 2020. We found no reuse terms, and reuse the fares as facts with their source and date.

- The lists of Tunis, Ariana, Ben Arous and Manouba have the same content. Zaghouan has no list.
- The PDFs write Arabic backwards with broken letters, so the script puts the names back together. We wrote the French names of the places that `places.json` does not have.
- 791 lines are in more than one list. 756 of them have the same fare everywhere; for the other 35, the file keeps both.
- Gafsa's list gives 0 for Douz. That fare is left out, and Kébili's is used.

# Wholesale food prices

`food.json` is made by `scripts/build-food.ts` from the monthly sheets of the wholesale market of Bir El Kassaa, published by the [Observatoire National de l'Agriculture](https://www.onagri.nat.tn/Marche-de-gros-bir-el-kasaa/fr/62), read on 28 December 2026. We found no reuse terms, and reuse the prices as facts with their source and month. The English and French names are ours.

# University scores

`university.json` is made by `scripts/orientation/build.py` from three PDFs of the Tunisian Ministry of Higher Education, read on 29 December 2026 in the copies on [tawjih.tn](https://tawjih.tn/): the scores of the last admitted students of 2026, the guide of places left for the final round (formulas, and scores of 2025), and the table of distances between governorates. The formulas of the general score and the lists of the bonus come from the orientation guide of 2026. We found no reuse terms, and reuse the figures as facts with their source and year.

- 2,116 scores of 2026. Every programme without one still had places after the main round.
- 2,068 of them are also in the tables of tawjih.tn, all with the same figure.
- The names of the institutes in French and of the programmes in French and English are ours.

# What changed since 1987

`history.json` holds yearly figures and prices, collected on 30 December 2026. We checked that the yearly price averages agree between INS bulletins of different years.

- **World Bank** World Development Indicators, CC BY 4.0: inflation, prices, growth, income, reserves, money sent home, investment, population, health, schooling, internet, poverty, women in parliament, yearly dollar rate.
- **IMF** World Economic Outlook: public debt, budget, unemployment.
- **V-Dem** and **Transparency International**, through [Our World in Data](https://ourworldindata.org/), CC BY 4.0.
- **INS** monthly bulletins of December 2010, 2011, 2019, 2020, 2021 and October 2026: average shop prices in Tunis, phosphate. INS tables: foreign visitors, state employees. We found no reuse terms, and reuse them as facts with their source and date.
- **Official Journal**, as copied by [OpenFisca Tunisia](https://github.com/openfisca/openfisca-tunisia): the minimum wage since 1983 and the fixed prices of 1987. Only the facts are reused, not the code.
- **Freedom House**, **International IDEA** and **Reporters Without Borders**: scores, turnout and ranks, quoted with their source. RSF ranks before 2025 are those quoted by the press.
- **V-Dem** 16 also gives its margins of error, from its [dataset](https://github.com/vdeminstitute/vdemdata). **World Bank** Worldwide Governance Indicators (CC BY 4.0) with theirs, and its Enterprise Surveys.
- **Afrobarometer** results for Tunisia of 2013, 2015, 2018, 2020, 2022 and 2024, and **Arab Barometer** reports of 2016 to 2023: percentages quoted with their source. Two answers are sometimes added up ("completely" and "somewhat" free).
- **Committee to Protect Journalists**: number of journalists in prison on 1 December.
- Left out: Afrobarometer's 2020 answers on media freedom, whose published table seems to be in reverse order.
- Left out: the World Bank's national unemployment figure, because its value for 2021 (6.5%) breaks the series.

# Pay of public jobs

`jobs.json` is made by `scripts/build-jobs.py` from [OpenFisca Tunisia](https://github.com/openfisca/openfisca-tunisia) (0.201.60, commit 418947b, read on 30 December 2026), which copies the base pay and the monthly allowance of each rank from the Official Journal. That project is under AGPL-3.0. Only the figures and the official names of the ranks are reused, as facts from public decrees, not its code or its notes.

- The base pay of every rank was checked against the official grid (decree 97-1832 as changed by decree 2007-268).
- The special monthly allowance of secondary teachers is ours: 90 dinars (decree 2013-3759) and 150 (decree 2015-1162, whose amount we only read in other decrees).
- The raises of 2026 to 2028 come from decree 63 of 30 April 2026, the averages from [INS](https://www.ins.tn/) (public service, 2018 to 2025).
- The names of the jobs in English, French and Arabic are ours, and most of the short French names of the ranks.

# Market pay

`market-pay.json` holds figures from salary articles of [Tanitjobs.com](https://www.tanitjobs.com/), read on 31 December 2026. A script copied them from the tables, so none was typed. Only figures and short job titles are reused, as facts, each with a link to its article. The articles belong to Tanitjobs.com, whose terms allow personal, non-commercial use; ask them before any commercial use.

- `asked`: what candidates ask for in CVs active between January 2024 and October 2026 (about 150,000 CVs; care assistants: about 650). First quarter, median, third quarter; `by_experience`: medians under 1 year, 1 to 5 years, over 5 years. The site does not know if they mean gross or net.
- `ranges`: guide ranges for a beginner, an experienced and a senior person. `pay` of the source says gross or net. The site calls them indicative and gives no method.
- The English and Arabic names are our translation.

# Pay of private jobs

`private-pay.json` was typed from the pay tables of the collective agreements printed in the Official Journal. Each sector has its gazette number and the address of the copy we read, on [paie-tunisie.com](https://paie-tunisie.com/) or [chaexpert.com](https://chaexpert.com/), on 30 December 2026. Only figures and official level names are reused, as facts from public legal texts.

- Every figure was read by eye, then looked for in a second reading by software (Tesseract). Nine were not found by the software, all on poor scans; they were read again by eye. The building figures were compared with the gazette page and with OpenFisca Tunisia.
- `[french name, arabic name, group, first step, last step]`: a month in dinars, or an hour where `hourly` is true. Groups: `w` workers and staff, `s` supervision, `m` managers, and names for schools and shops. `allowances` are transport and presence for a month.
- Some French names of levels are our translation. Insurance, newspapers and road transport are shortened: one line covers several levels.
- `survey_2022`: average and median base pay, from tables 13 and 15 of the survey of firms by [INS](https://www.ins.tn/), for managers, mid-level jobs, employees and workers.

# Town coordinates

The coordinates in `src/places.ts` come from [GeoNames](https://www.geonames.org/) (CC BY 4.0), through Open-Meteo.

`rain.json` and `stations.json`: rain totals of 2015 to 2026 and the names of the gauges, taken as facts from the daily bulletins of the Ministry of Agriculture on [onagri.nat.tn](https://www.onagri.nat.tn/Pluviometrie-journaliere/fr/181). No reuse terms were found there. Most positions come from our own list of places, so they are those of the town, not of the gauge.

`business.json`: counts made by `scripts/build-business.py` from the places of [Overture Maps](https://docs.overturemaps.org/guides/places/), release 2026-12-16.0. Overture gives this theme under CDLA-Permissive-2.0 (Meta, Microsoft and others), Apache-2.0 (Foursquare) and CC0-1.0 (AllThePlaces). `towns` counts the same places by town, for `tunisia_where_to_open`. Only counts are here: no name, address or phone of a business. `business-kinds.json` is our own grouping of Overture’s categories. The branch `memory` has the same counts for each later release.
