# TunisiaData MCP

[![CI](https://github.com/Oussama-nasri/tunisiadata-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/Oussama-nasri/tunisiadata-mcp/actions/workflows/ci.yml)

**Ask your AI about everyday Tunisia: trains, metro and buses, louage fares, prayer times, Ramadan, TV, cheaper food, price checks, what changed since 2011, what’s on, net salary, job pay, who to complain to, rumours already checked, weather, holidays, dinar rates, fuel and food prices, home bills, car costs, paperwork, university scores, school and exam dates, student aid, bank fees, phone and internet plans, customs, a checklist for coming home, rain and field work for farmers, which businesses have a website, where a kind of shop is rare, cities and postal codes, in Derja, Arabic, French or English.**

[MCP](https://modelcontextprotocol.io/) is the standard that lets AI apps call outside tools. This server gives them forty-two. It is read-only, needs no API key, and every answer names its source.

| You ask | Tool | Source |
|---|---|---|
| *sbe7 el khir, chnowa fama lyoum fi Sfax?* | `tunisia_my_day` | Weather, prayers, announced cuts, holidays and car dates in one answer; in Ramadan, iftar, opening hours and the last metro too, from the sources below |
| *famma 9assan ma fi Gabès?* | `tunisia_water_power_cuts` | [Tuniscope](https://www.tuniscope.com/), [La Presse](https://www.lapresse.tn/), [Kapitalis](https://kapitalis.com/tunisie/) and [Business News](https://businessnews.com.tn/), read live |
| *9addech men marra t9as el ma fi Gabès?* | `tunisia_cuts_history` | The same notices, [saved every day](https://github.com/Oussama-nasri/tunisiadata-mcp/tree/memory) by this project |
| *famma idhrab ghodwa?* | `tunisia_strikes` | Tuniscope, [Babnet](https://www.babnet.net/), Business News, Kapitalis and La Presse, read live and saved every day |
| *win famma pharmacie de nuit fi Sfax?* | `tunisia_pharmacies` | [pharmaciedegarde.tn](https://www.pharmaciedegarde.tn/), read live |
| *kifech nemchi men sfax l tounes ghodwa?* | `tunisia_trip` | SNCFT and SNTRI timetables, SNCFT’s typical fares, the ministry’s louage fares with an estimate |
| *9addech el euro lyoum?* | `tunisia_exchange_rate` | Banque Centrale de Tunisie, through [Frankfurter](https://frankfurter.dev/providers/bct/) |
| *شنوة الطقس غدوة في صفاقس؟* | `tunisia_weather` | [Open-Meteo](https://open-meteo.com/), or [MET Norway](https://api.met.no/) when it does not answer |
| *Prochain train Tunis – Sousse ?* | `tunisia_trains` | SNCFT timetables, transcribed by [Thniya](https://github.com/mohamedelhafi/thniya) |
| *wa9tech ekher TGM lel marsa?* | `tunisia_metro_bus` | [TRANSTU](https://www.transtu.tn/fr/0143-marche-horaire-hiver-2026-2027.html) winter posters, with stops from its open data through Thniya |
| *Quel car pour Tozeur ce soir ?* | `tunisia_intercity_bus` | [SNTRI](https://www.sntri.com.tn/) timetables |
| *بقداش اللواج من سوسة لصفاقس؟* | `tunisia_louage` | [Ministry of Transport](https://www.transport.tn/) fares of 2020, with our own estimate for today |
| *وقتاش شقان الفطر في سوسة؟* | `tunisia_prayer_times` | [Institut National de la Météorologie](https://www.meteo.tn/fr/heures-prieres), or calculated with [adhan-js](https://github.com/batoulapps/adhan-js) |
| *e5er metro 9bal chan el ftour?* | `tunisia_ramadan` | [INM](https://www.meteo.tn/), [TRANSTU](https://www.transtu.tn/fr/0137-marche-horaire-ramadan-2026.html), the Mufti through La Presse, [ONAGRI](https://www.onagri.nat.tn/) |
| *شنوة مسلسلات رمضان 2027؟* | `tunisia_tv` | [Télévision Tunisienne](https://www.tunisiatv.tn/ar/programme), live, and [Assabah](https://www.assabahnews.tn/) |
| *win nal9a l7am arkhes?* | `tunisia_cheaper_food` | [Ministry of Agriculture](https://www.onagri.nat.tn/post/tn/114700) and press announcements, [webdo.tn](https://www.webdo.tn/fr/) headlines, live |
| *2500 el kilo tmatem, normal?* | `tunisia_price_check` | Ministry of Trade orders as reported by [La Presse](https://www.lapresse.tn/2026/01/31/en-prevision-du-ramadan-2026-des-actions-proactives-pour-reguler-le-marche/) and [webdo.tn](https://www.webdo.tn/fr/), ONAGRI wholesale sheets |
| *9addech kén kilo l7am 9bal ethawra?* | `tunisia_what_changed` | [INS](https://www.ins.tn/), World Bank, IMF, central bank, Official Journal, V-Dem, Freedom House, RSF, CPJ, Afrobarometer, Arab Barometer, International IDEA |
| *Win nas7er ellila fi Tounes?* | `tunisia_events` | [teskerti.tn](https://teskerti.tn/), culture headlines of the [national radio](https://www.radionationale.tn/) and [webdo.tn](https://www.webdo.tn/fr/) |
| *9addech ychid ostedh thanawi?* | `tunisia_job_salary` | Decrees collected by [OpenFisca Tunisia](https://github.com/openfisca/openfisca-tunisia), decree 2026-63 and [INS](https://www.ins.tn/) |
| *What does an AI engineer earn in Tunisia?* | `tunisia_job_salary` | Lowest, usual and highest pay, and the median asked, from articles of [Tanitjobs](https://www.tanitjobs.com/) |
| *Quel est le salaire minimum d’un serveur d’hôtel ?* | `tunisia_job_salary` | Collective agreements in the official gazette, decree 2026-68 and the INS survey of firms |
| *Mon patron me paie 600 dinars pour 48 heures, est-ce légal ?* | `tunisia_pay_check` | Minimum wage (decree 2026-67), sector pay tables, and the [Labour Code](https://www.jurisitetunisie.com/tunisie/codes/ct/menu.html) |
| *win nechki b 7anout ma 7abech yrajja3li flousi?* | `tunisia_complaint` | [Ministry of Trade](https://www.commerce.gov.tn/contact), [Labour Code](https://www.jurisitetunisie.com/tunisie/codes/ct/menu.html), court codes, [bank mediation](https://oif.tn/reclamation-et-mediation/) and others, named at each step |
| *s7i7 elli les banques bech ysakrou les comptes épargne?* | `tunisia_rumour_check` | [BN Check](https://businessnews.com.tn/category/bn-check/), [TuniFact](https://tunifact.org/) and [iCheck](https://www.icheck.tn/), [saved every day](https://github.com/Oussama-nasri/tunisiadata-mcp/tree/memory), and headlines of five papers read live |
| *3andi 2000 brut, 9addech yjini net?* | `tunisia_net_salary` | [Tax code](https://jibaya.tn/), [finance laws](https://www.finances.gov.tn/fr/loi_finance) and decree 2026-67 |
| *Quel est le prochain jour férié ?* | `tunisia_holidays` | Decree 2021-223, dates from Thniya |
| *khlast 250 millimes fel bagit, normal?* | `tunisia_food_prices` | [Ministry of Trade](https://commerce.gov.tn/prix-a-la-consommation-des-produits-homologues_11_30) list of fixed prices, and [ONAGRI](https://www.onagri.nat.tn/Marche-de-gros-bir-el-kasaa/fr/62) wholesale sheets |
| *b9addech litre lessence?* | `tunisia_fuel_prices` | [Ministry of Energy](https://www.energiemines.gov.tn/) bulletin |
| *9addech tji fatourt edhaw ki nesta3mel 420 kWh fi chahrin?* | `tunisia_bills` | [STEG](https://www.steg.com.tn/fr/page/les-tarifs-d%C3%A9lectricit%C3%A9) and [SONEDE](https://www.sonede.com.tn/tout-savoir-sur-leau/la-facture-deau-methodes-de-paiement/) prices, VAT from the 2025 finance law |
| *9addech el vignette mta3 karhba 5 chevaux mazout?* | `tunisia_car_costs` | [Ministry of Finance](https://jibaya.tn/wp-content/uploads/2026/06/RECUEIL-DES-TEXTES-RELATIFS-AUX-DROITS-ET-TAXES-NON-INCORPORES-DANS-LES-CODES-FISCAUX-2026.pdf) texts of 2026, [CGA](https://www.cga.gov.tn/index.php?id=117) insurance prices, inspection fees |
| *chnowa lazemni bech njadded el passeport?* | `tunisia_paperwork` | [Interior](https://services.interieur.gov.tn/) and [Transport](https://www.transport.tn/) ministries, fees from the [2026 stamp duty code](https://jibaya.tn/) |
| *9addech score médecine fi Sfax, bac sciences?* | `tunisia_university_scores` | Scores and guides of 2026 from the [Ministry of Higher Education](https://www.orientation.tn/), read in the copies on [tawjih.tn](https://tawjih.tn/) |
| *wa9tech el 3otla ejjeya?* | `tunisia_school_calendar` | Circular and exam calendar of the [Education Ministry](https://www.education.gov.tn/), in the copies on [orientini.com](https://orientini.com/) |
| *9adeh el bourse f licence?* | `tunisia_student_life` | [tawjih.tn](https://tawjih.tn/) and the northern student services office on the [Radio Nationale](https://www.radionationale.tn/) |
| *9adeh tenue de compte fel BIAT?* | `tunisia_bank_fees` | [Observatory of financial inclusion](https://oif.tn/tarification-bancaire-et-de-la-poste/), Central Bank of Tunisia |
| *a7sen forfait internet b 30 dinars?* | `tunisia_phone_plans` | The price pages of Tunisie Telecom, Ooredoo, [Orange](https://www.orange.tn/) and [Topnet](https://www.topnet.tn/) |
| *rawe7 fel sif bel karhba, chnowa lazemni n7adher?* | `tunisia_coming_home` | [Tunisian Customs](https://www.douane.gov.tn/), [OTE](https://ote.nat.tn/), [E-Consulat](https://www.econsulat.tn/), [CTN](https://www.ctn.com.tn/), [Your Europe](https://europa.eu/youreurope/) and others, named on each step; the dinar rate and strikes live |
| *9addech sabbet el mtar fi Béja had el 3am?* | `tunisia_farmers_day` | [ONAGRI](https://www.onagri.nat.tn/Pluviometrie-journaliere/fr/181) rain sheets, [saved every day](https://github.com/Oussama-nasri/tunisiadata-mcp/tree/memory) by this project; [FAO](https://www.fao.org/4/x0490e/x0490e0b.htm) crop figures; the weather sources below; prices in the press |
| *chnowa tbadel fi 2027 lel moutawadhef?* | `tunisia_new_rules_2027` | The [finance law for 2027](https://www.lapresse.tn/wp-content/uploads/2026/12/Journal-Arabe-1182026.pdf), read in full, beside the old rules in a [note by the accountants InFirst](https://www.infirst.tn/pdf/2026/12/Commentaire-LF-2027-InFirst.pdf); pay and pensions in the press |
| *nheb n7ell salle de sport fi Sousse, fama barcha?* | `tunisia_where_to_open` | [Overture Maps](https://docs.overturemaps.org/guides/places/) places counted by town, the 2024 census, and the permit list of decree 2018-417 |
| *chkoun 3andou site web akther, les bijouteries walla les fast-foods?* | `tunisia_business_online` | [Overture Maps](https://docs.overturemaps.org/guides/places/) places, counted by `scripts/build-business.py` and [saved at each release](https://github.com/Oussama-nasri/tunisiadata-mcp/blob/memory/business.json); the Central Bank and Fiable.tn figures as the press reported them |
| *najjem njib karhba FCR?* | `tunisia_customs` | [Tunisian Customs](https://www.douane.gov.tn/), decree 2024-370 |
| *9addech men wa7ed yoskon fi sfax? w el code postal?* | `tunisia_places` | [INS](https://www.ins.tn/) census and [OpenStreetMap](https://www.openstreetmap.org/copyright), through [map-tunisia](https://github.com/Alaa-Taieb/map-tunisia); postal codes from [TuniPost](https://github.com/walidsa3d/tunipost) |

The same server also has a website, in English, French and Arabic, where people can set up their app and try the lookups.

Town names work in any spelling people use: `Sfax`, `صفاقس` and `sfa9es` are the same place.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 22.18 or newer.

```bash
git clone https://github.com/Oussama-nasri/tunisiadata-mcp.git
```

```bash
cd tunisiadata-mcp
```

```bash
npm install
```

Then, from the project folder, add it to Claude Code:

```bash
claude mcp add tunisiadata -- node "$PWD/src/stdio.ts"
```

For Claude Desktop and other apps, add this to the app's MCP configuration, with the full path to your copy:

```json
{
  "mcpServers": {
    "tunisiadata": { "command": "node", "args": ["/full/path/to/tunisiadata-mcp/src/stdio.ts"] }
  }
}
```

## Put it online

It runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/). Log in once, then deploy:

```bash
npx wrangler login
```

```bash
npm run deploy
```

The command prints your address. Open it for a home page with setup steps; the MCP endpoint is the same address plus `/mcp`.

## Does AI understand Derja?

[`bench/`](bench/README.md) holds a benchmark: 32 everyday questions on rates, weather and transport, each in Arabizi, Derja in Arabic letters, standard Arabic, French and English. It measures how often a model picks the right tool and fills it in correctly, and how much it loses when the same question comes in Derja. No model has been scored yet.

## Limits

- **Trains:** the printed winter timetable, valid 1 September 2026 to 30 June 2027. No delays, fares or trips with a change. No Ramadan timetable: the tool warns on those dates. The Sahel metro poster prints no dates or running days, so the source assumes the same period and a daily service.
- **Rumours:** 1,296 checks on 31 December 2026: BN Check since August 2023 (most since 2025), TuniFact since June 2021, iCheck from July 2020 to October 2024. Only titles, verdicts, dates and links are kept. The tool compares words in French, Arabic and English, so it also finds checks that are only near, and it misses some. It gives no verdict of its own, and it cannot look at pictures, videos or voice messages. The message itself is compared on the server: it is not sent to the fact-checkers or the papers, and not kept.
- **Complaints:** 17 kinds of problem, read on 31 December 2026. We did not call the numbers, and some come from the press. No official addresses for the labour inspection were found, and no time limit for STEG, SONEDE, operators or insurers. Private doctors and clinics are not covered. It is a guide, not legal advice.
- **Louages:** 1,410 lines from the official lists of February 2020, for every governorate but Zaghouan. Fares rose in December 2022 without a new list, so the fare for today is an estimate: the 2020 fare plus 15%. It came within 50 millimes of six fares published for Sfax that month. Another rise was discussed in 2026, and we could not confirm it. No timetable and no stations. In 35 cases two official lists give different fares, and the answer shows both.
- **Metro, TGM and buses of Tunis:** all 219 lines of TRANSTU's winter 2026-2027 posters, with the first and last departure each way and the wait at peak times. Nobody publishes the time of each departure, so the tool cannot say when the next one comes. Winter times only: it warns in Ramadan and in summer. Lists of bus stops were mostly recorded before September 2023, and 41 lines have none. A trip has at most one change with buses, or two on rails alone. No private buses.
- **Intercity buses:** 168 daily departures of SNTRI, read from its site on 28 December 2026. Direct coaches only, and no regional companies. The price is worked out from the distance, and came within 0.1 dinar of the 41 prices checked. SNTRI does not print running days: five lines skip a day according to its open data, and the others are taken as daily. 24 stops and two return trips are left out because their times contradict each other.
- **Exchange rates:** reference rates between banks. An exchange office applies its own.
- **Prayer times:** official for the 31 towns the server knows. For other towns, or when INM does not answer, they are calculated: within 3 minutes of INM's in our checks, and leaning to the safe side for fasting.
- **Public job pay:** the base pay and the main monthly allowance of 29 public jobs, 2026 to 2028. Transport, bonuses, duty shifts and family benefits are left out, so a real payslip is often higher. The figures come from decrees collected by OpenFisca Tunisia, whose authors call the way several raises add up probable, not certain; we could not open the original gazettes. We left out what looked wrong: police, army, customs, judges, tax and town hall staff, state workers, agrégés, sports teachers and one rank of nurses have no figure. The net is an estimate.
- **Private job pay:** the least that the pay table of 16 sectors allows, for 18 jobs, with 5 % more each year from 2026 to 2028 (decree 2026-68) and never under the minimum wage. It is a legal floor, not the usual salary. The tables were read on scans kept by two payroll and accounting sites, by eye and then by software. Some are old (private schools 2015, road transport 2017, clinics and newspapers 2019) and a newer one may exist. For cleaners and hairdressers there is only the 2022 INS survey, which counts many jobs together.
- **Is this pay legal:** a comparison, not legal advice. It has the minimum wage and the pay tables of 16 sectors. For any other job it knows only the minimum wage, and says so. It never guesses the level: that is on the contract or the payslip. From 40 to 48 hours a week it takes the lower reading of the law, and from a net pay the gross is only estimated, for a single person. It leaves out people under 18, apprentices, internships, public staff, home and farm workers. We read the Labour Code on an independent legal site and in the notes of OpenFisca Tunisia.
- **Market examples:** the lowest, the usual and the highest pay, and the median that candidates ask for, for 50 jobs, read on Tanitjobs.com, one job site, on 31 December 2026. They are not official. The median is what candidates ask for in their CV, not what they are paid, often for a wider group than the job. The site does not say how it made its ranges by experience, and some of its pages disagree. IT ranges are gross, the others net.
- **Net salary:** an estimate for private-sector employees in 2026 and 2027. No civil servants, untaxed allowances or company insurance.
- **Holidays:** 2026 and 2027, for the public administration. Religious dates can move by a day.
- **Food:** not today’s prices. The fixed prices are the Trade Ministry’s list of 2021; it denied any rise in September 2026 but only confirmed the two breads by name. Vegetables, fruits and fish are monthly wholesale averages up to July 2026, not shop prices. `npm run data:food` adds the new months.
- **Fuel:** not live. The prices are in `src/tools/fuel.ts`, last confirmed by the ministry's bulletin for the end of July 2026. Someone has to update them when the government changes them.
- **Home bills:** an estimate for households, without arrears or corrections. STEG's site refuses our connection, so its prices (May 2022) were read through a search engine and checked against the press. The water calculation matches the example in SONEDE's 2023 report, the last source found for its fixed charge. Two things have no source: the sanitation fee above 100 m³ a quarter, and the fixed charge of the gas meter. The answer says so. The prices are in `src/tools/bills.ts`.
- **Car tax:** the price of a whole year, without late penalties. The amounts are those of the official 2026 texts. We found no change in the finance law for 2027, but no official 2027 price list either. The amounts and dates are in `src/tools/car.ts`.
- **Water and power cuts:** SONEDE and STEG publish no list that a program can read, so this reads the feeds of four newspapers that carry their notices. It finds announced cuts only, and the papers miss some. No result never means that there is no cut.
- **Pharmacies:** it reads pharmaciedegarde.tn, a private directory, at the moment of the question, and keeps no list of its own. It is not the official list of the pharmacists’ order. When the site’s last check is over a day old, or its list does not fit the hour, no pharmacy is named.
- **Trip planner:** it compares direct trains, SNTRI coaches and louages only. SNCFT publishes four typical fares, so other train prices are given as unknown. Its page could not be opened from our tools; we read the four fares in a search engine’s copy on 28 December 2026.
- **Cuts history:** a program on GitHub (`.github/workflows/memory.yml`) reads the papers twice a day and adds what is new to the branch `memory`, strikes included. It keeps facts, titles and links, not the articles. La Presse is covered from 22 September to 30 December 2026 (its tagged articles only): it refuses requests from GitHub, and we respect that. Tuniscope is covered since 16 December 2026, Kapitalis and Business News since 22 September (their articles tagged SONEDE, so hardly any power cuts). Each month says which papers were read all through it. It counts announcements, never all cuts, and a town with more announcements may only announce better.
- **Strikes:** a program reads the sector, the days and the status from headlines and summaries, and puts the articles about one strike together; the newest one decides if it still holds. Replayed on the articles about strikes from April 2025 to December 2026, but it can still be wrong. Local and sudden strikes are often missing, and many are called off the evening before. No result never means that there is no strike.
- **My day:** it reaches 6 days ahead. It shows announced cuts only, and finding none does not mean that there is no cut. It cannot see whether a vignette is paid or when a bill is due, and it stores nothing.
- **Technical inspection:** private cars and motorcycles only. The next date supposes that earlier inspections were done on time. The agency's site refuses our connection, so its price was read through a search engine; the fees in the official texts add up to the same amount.
- **Car insurance:** only the compulsory part, for personal use. The state sets that price, and the table of 2017 is the latest we found. We read it from the signed Arabic circular, because the French version on the same site has typing errors. Theft, fire or full cover have no official price, so the answer says to ask for quotes.
- **Paperwork:** 13 papers. The Interior Ministry's lists date from 2016, so an office can ask for more; the fees are from the 2026 code, last checked on 27 December 2026. The lists will need an update when biometric ID cards and passports start. No official fee was found for driving licences or birth certificates. For a used car, no official rule or price was found for certifying the signatures on the sale contract.
- **University scores:** 723 choices in 188 public institutes, with the last scores of 2026 and 2025, main round only. A past score is no promise: half of them moved by about 7 points or more in a year. The bonus of 7% is worked out from the guide's rules, and stays open where the guide does not settle it (ten programmes; physiotherapy is on both of its lists). The sport mark in the formula of sport studies has no definition in the guide, so that score is not worked out. The official site refused our connection, so we read the official PDFs in the copies on tawjih.tn. The next scores are due in August 2027.
- **School and exam dates:** the year 2026-2027. The holidays and national exams come from the Education Ministry's circular of 31 August and exam calendar of 1 October 2026, read as images on orientini.com because its own site refused our connection. The university holidays come from two newspapers that report the ministry's circular. Two things are marked as unconfirmed, because each comes from one website: the test periods, and the subjects and hours of the bac. Someone has to add the next year in autumn 2027.
- **Student life:** an estimate for 2026-2027. The sites of the three student services offices refused our connection, so the rules come from the guidance site tawjih.tn and from what the northern office said on the national radio. The dates are those of the north. Private residences are left out. The higher income limit announced by a student union in December 2026 is mentioned, not applied.
- **Bank fees:** what 19 banks and La Poste declared to the central bank’s observatory, before VAT. Nine fees are one price for everybody and can be compared; they match the 2025 price book of the one bank we could check. For the other eight, only the dearest product is declared, so they are not ranked. Zitouna’s account fees look quarterly and are left out of the ranking. No money orders: the site of La Poste refused our connection.
- **Phone and internet plans:** read on 29 December 2026, and each answer says so. Orange and Topnet were read on their own pages. Tunisie Telecom and Ooredoo refused our connection, so their prices are quoted from their pages by a search engine, and marked. Promotions end on their own last day. No roaming, no coverage by address.
- **What changed:** it shows what came after what, never why. Most figures are for a whole year. Few go back to 1987, and a missing one is shown as missing. Shop prices are the averages of INS in Tunis for 2010, 2019, 2020, 2021 and October 2026; those of 1987 and the minimum wage come from the Official Journal as copied by OpenFisca Tunisia, and we have not compared them with the scans. Democracy, press freedom and corruption cannot be measured, so it shows what was counted (journalists in prison), what Tunisians answer in surveys, and what experts think, each with its margin of error when there is one, its link, and who pays its publisher. They sometimes disagree, and it says so. Ranks of press freedom before 2023 are quoted from the press.
- **What’s on:** not a full agenda. Most events come from one ticket site, which does not write all of them in its pages, and free evenings are often missing. Finding nothing does not mean nothing is on. Seats left are not known. The Ramadan festivals are those of 2026: none had announced its 2027 dates on 30 December 2026, and what we know of six regional ones, and the dates of Jendouba, comes from radio agendas quoted by a search engine.
- **Is this price allowed?** Not a legal opinion. Most vegetables, fruits and fish have no single maximum price: the limit is on the shop’s profit, so the answer depends on what the trader paid. The limits were ordered for Ramadan 2026; we only read reports of them, and found nothing that says whether they still apply. When no rule settles a price, the tool says so.
- **Cheaper food:** nobody publishes a full list of the producer-to-consumer points, so some are missing. The list was gathered by hand from announcements; new headlines of webdo.tn are read live. Each point says how sure we are that it is open.
- **Television:** today’s schedule covers Watania 1 and 2 only, read live. The page carries no date. The Ramadan 2027 series are those the newspaper Assabah reported, not confirmed by the channels, and no times are out yet.
- **Iftar page (`/iftar/`):** a month for 31 towns as a table, a picture and a calendar file. The times are calculated: against INM’s for 15 February and 9 March 2027 they lay 0 to 5 minutes on the safe side. The dates are the expected ones.
- **My day in Ramadan:** opening hours, metro times and zakat al-fitr are those of Ramadan 2026 until the new ones are out, and each answer says so. Days more than 6 days ahead come without weather or cuts.
- **Ramadan:** expected dates until the Mufti speaks. "Home before iftar?" uses the normal train and coach timetables, because the Ramadan ones are not out, and an estimate for the road. Iftar for a day comes from INM; the month timetable is calculated, up to 5 minutes on the safe side. Opening hours and metro times are those of Ramadan 2026 until the new ones are announced. No religious rulings.
- **Coming home:** rules read by hand on 31 December 2026 for one adult who has lived abroad for a year or more. Each step has its link, or is marked as our own advice. The passport rule for two nationalities was read for France, and the way back is covered for the European Union only. Not covered: ticket prices, how long a foreign driving licence may be used, military service. No page settles if a Tunisian parent who travels alone with the children needs the other’s permission. The tool never asks for a document number.
- **What changed on 1 January 2027:** a summary of 100 articles, read on 2 January 2027, with what touches daily life. Not legal advice. Several measures (family car, jobs for disabled graduates, grants for small cattle farmers) wait for a decree, and we found none yet. A lower tax does not promise a lower shop price. Sources disagree on the old customs rate of smartphones, so both are shown. The counts are for a single person without children and leave out the raise. Parts of the first-home duty are the accountants’ reading, which the tax office has not confirmed.
- **Where to open:** a hint, not advice. Shops in Tunis have a Facebook page far more often than shops in Kasserine (about 70 and 4 listed per 10,000 people), so a plain count would always say “open in Kasserine”. Each kind is compared instead with all the businesses listed in the same town, against the same mix in all Tunisia. It says “fewer” or “more” only when the gap is at least a quarter and lies outside the 99% range of chance; with fewer than 8 expected it says nothing. Few shops can also mean few customers, and many real shops are missing: the map has about 1 pharmacy in 10. Permits were read in the decree of 2018 and its changes of 2022.
- **Who has a website:** counted from the open places of [Overture Maps](https://docs.overturemaps.org/guides/places/), about one release a month: 31,062 businesses of 59 kinds in Tunisia on 16 December 2026. A program on GitHub looks for a new release every week and adds its counts to the branch `memory`. The list grows each month and new pages rarely have a website, so it also follows the businesses that are in both releases. Nearly all of them come from Facebook pages, so this compares kinds of business with each other; it is not a census. Chains are left out, the sites were not opened, and about 1 link in 15 looked wrong in a sample. Only counts are kept, never a name. Having a website is not selling online, and no source splits online sales by kind of business.
- **Farmer’s day:** the Ministry of Agriculture publishes its rain gauges as PDFs, many of them set in an Arabic font from before Unicode. `src/rain.ts` turns them back into letters, and a program on GitHub adds new sheets to the branch `memory` twice a day. Of the 150 sheets of 2026, 146 could be read. There is no sheet for some days, so totals are then a minimum. Past seasons (2015 to 2026, 123 main gauges) come from the ministry’s bulletins; its “normal to date” column has rows that are out of line, so we compare with past seasons instead. Only the wind limit for spraying is a rule, from France; the other limits are ours. The tool never names a pesticide or a dose.
- **Customs:** the rules on the customs site, read on 29 December 2026, after decree 2024-370. The tool compares them with what the user says. Customs decide. It does not work out the duties on a car in dinars.
- **Places:** 24 governorates and 278 cities, with the 2014 and 2024 censuses. Douz Nord and Douz Sud are counted as one city. Areas are measured on OpenStreetMap, so official ones can differ, above all for Tunis.
- **Distances:** in a straight line, so the road is longer. For 90 cities the map has no point for the town, and the middle of the area is used.
- **Postal codes:** 971 codes and about 4,850 neighbourhoods and villages. The list is an independent one from 2015, not the Tunisian Post's own, and misses some offices. Neighbourhood names are in Latin letters only, except the 2,083 official areas (imadas), which also work in Arabic. About 20 cities are newer than the list, so some of their neighbourhoods are under the city next door, and Aïn Djeloula has no code.
- **Weather:** a model forecast, not an official warning. Open-Meteo's free service is for non-commercial use, up to 10,000 calls a day. When it refuses or is down, the forecast comes from MET Norway (CC BY 4.0), without the chance of rain, and for today only from the present hour on.
- **INM (prayer times):** its [terms](https://www.meteo.tn/fr/droits-de-reproduction) ask for a written agreement before its services are passed on to others. We have not asked for it yet.

## Develop

| Command | What it does |
|---|---|
| `npm test` | Tests, without the network |
| `npm run test:live` | Calls the real providers |
| `npm run typecheck` | Checks the types |
| `npm run bench` | Shows what a benchmark run would send and cost, without sending it |
| `npm run dev` | Runs the Cloudflare version locally |
| `npm run data:trains -- <thniya clone>` | Rebuilds the train data |
| `npm run data:places -- <tunipost clone> <map-tunisia package>` | Rebuilds the places and postal codes |
| `npm run data:buses -- <thniya clone>` | Rebuilds the metro, bus and coach data |
| `npm run data:louage -- <price lists>` | Rebuilds the louage fares |
| `npm run data:iftar` | Rebuilds the iftar times when the dates of Ramadan change |

New to MCP? [How it works](docs/HOW-IT-WORKS.md) walks through the code, with exercises.

The website is plain HTML, CSS and JavaScript, with no framework:

- `src/site/strings.ts` holds every word, in the three languages.
- `src/site/pages.ts` builds the pages.
- `public/` holds the styles, scripts and fonts. `public/render.js` draws an answer, both for the saved examples and for live ones.

Run `npm run dev` and open the address it prints.

## Credits and licences

The code is [MIT](LICENSE). The transport and places data are [ODbL](src/data/LICENSE.md), a different licence. This project is independent of every organisation named here.

- Website fonts: [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) and [IBM Plex Sans Arabic](https://github.com/IBM/plex), under the SIL Open Font License. The licences are in `public/fonts/`.
- App logos: [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT). They belong to their owners and only show which app the steps are for.

