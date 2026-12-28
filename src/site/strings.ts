// Every word on the website, in its three languages. Same keys, same order.
// The Arabic is standard Arabic; the example questions are Derja.

export const langs = ['en', 'fr', 'ar'] as const;
export type Lang = (typeof langs)[number];
export const langNames: Record<Lang, string> = { en: 'English', fr: 'Français', ar: 'العربية' };

import { procedureNames, type Procedure } from '../tools/paperwork.ts';

export const toolIds = ['day', 'trip', 'pharmacy', 'trains', 'metro', 'coaches', 'louage', 'prayer', 'salary', 'weather', 'holidays', 'rates', 'fuel', 'bills', 'car', 'paperwork', 'places'] as const;
export type ToolId = (typeof toolIds)[number];
export const toolNames: Record<ToolId, string> = { day: 'tunisia_my_day', trip: 'tunisia_trip', pharmacy: 'tunisia_pharmacies', rates: 'tunisia_exchange_rate', weather: 'tunisia_weather', trains: 'tunisia_trains', prayer: 'tunisia_prayer_times', salary: 'tunisia_net_salary', holidays: 'tunisia_holidays', fuel: 'tunisia_fuel_prices', paperwork: 'tunisia_paperwork', places: 'tunisia_places', louage: 'tunisia_louage', metro: 'tunisia_metro_bus', coaches: 'tunisia_intercity_bus', bills: 'tunisia_bills', car: 'tunisia_car_costs' };

interface Tool {
  name: string;
  /** One line for the home page. */
  short: string;
  /** How fresh the data is, in a word or two. */
  status: string;
  covers: string;
  about: string;
  source: string;
  kind: string;
  limits: string[];
  /** What each input means, in the order of the schema. */
  inputs: [name: string, meaning: string][];
  asks: string[];
}

export interface Strings {
  title: string;
  description: string;
  skip: string;
  menu: string;
  theme: string;
  nav: { setup: string; demo: string; tools: string; docs: string };
  /** The end of the headline is in the accent colour. */
  h1: [start: string, accent: string];
  intro: string;
  facts: string[];
  metrics: { lookups: string; stations: string; currencies: string };
  setup: {
    pick: string; change: string; coding: string; chat: string; copy: string; copyPrompt: string; copied: string; paste: string; selected: string; select: string;
    guide: string; tested: string; untested: string; prompt: string; hand: string; address: string; ask: string; question: string;
    steps: Record<'claude' | 'chatgpt' | 'command' | 'vscode' | 'cursor' | 'other', string>;
    other: string;
  };
  demo: {
    title: string; intro: string; edit: string; amount: string; currency: string; toTnd: string; fromTnd: string; direction: string; place: string; from: string; to: string; date: string;
    /** The question in the speech bubble. {name} is the value of that field. */
    asks: Record<ToolId | 'ratesBack' | 'salaryFamily' | 'placesTo' | 'louageFrom' | 'metroFrom' | 'metroLine', string>;
    check: string; checking: string; saved: string; live: string; failed: string; answered: string; notes: Record<ToolId, string>;
    rate: string; now: string; wind: string; rain: string; noTrain: string; nextTrain: string; more: string; nextDay: string; departs: string; arrives: string; duration: string; train: string;
    prayers: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', string>; iftar: string; official: string; calculated: string;
    gross: string; year: string; family: string; yes: string; no: string; children: string; net: string; social: string; tax: string; solidarity: string;
    holiday: string; noHoliday: string; expected: string; days: string; ramadan: string;
    procedure: string; papers: Record<Procedure, string>; fee: string; time: string; where: string; abroad: string; online: string; unknown: string; lastRead: string;
    fuel: string; litres: string; perLitre: string; gas: string; confirmed: string; fuels: Record<'unleaded' | 'diesel_sans_soufre' | 'diesel_ordinaire', string>;
    search: string; city: string; code: string; codes: string; areas: string; centre: string; others: string;
    governorate: string; population: string; since2014: string; area: string; density: string; perKm2: string; phone: string; neighbours: string; region: string; map: string; noCode: string; distanceTo: string; straight: string; nearest: string; imadas: string; winds: Record<string, string>;
    estimated: string; fare2020: string; via: string; line: string; noLine: string; changeAt: string; noChange: string; moreLines: string; mainRoad: string; motorway: string; road: string;
    first: string; last: string; peak: string; every: string; noWay: string; stops: string; noCoach: string; ticket: string; optional: string; allStops: string;
    openNow: Record<'night' | 'duty' | 'day', string>; until: string; noPhone: string; siteChecked: string;
    ways: Record<'train' | 'coach' | 'louage', string>; way: string; about: string; whenFull: string; cheapest: string; shortest: string; also: string; nightRides: string; noPrice: string; noWays: Record<'no stop' | 'no direct line' | 'no timetable', string>;
    dayOff: string; working: string; comingUp: string; noCar: string; late: string; noWeather: string; nextPrayer: string;
    cv: string; plate: string; payBy: string; plates: Record<'even' | 'odd', string>; carFuels: Record<'petrol' | 'diesel' | 'lpg' | 'electric', string>;
    carLines: Record<'circulation' | 'diesel' | 'lpg', string>;
    vignette: string; firstRoad: string; inspection: string; byBooking: string; nextOne: string; transfer: string; toAttt: string; olderCar: string; identified: string;
    insurance: string; aYear: string; classes: Record<1 | 4 | 8 | 'any', string>;
    bill: string; used: string; months: string; stayUnder: string; toPay: string; billKinds: Record<'electricity' | 'gas' | 'water', string>;
    billLines: Record<'energy' | 'water' | 'fixed_charge' | 'vat' | 'local_tax' | 'energy_fund' | 'tv_tax' | 'sanitation', string>;
    /** By the English name, which is what the tool returns. */
    regions: Record<string, string>;
  };
  tools: { title: string; intro: string; list: Record<ToolId, Tool> };
  derja: { title: string; intro: string; forms: Record<'arabizi' | 'derja' | 'msa' | 'fr' | 'en', string>; trap: string; traps: [id: string, why: string][]; status: string; link: string };
  faq: { title: string; list: [question: string, answer: string][] };
  docs: {
    title: string; start: string; onPage: string; intro: string; check: string; checkText: string; trouble: string; troubleText: string; own: string; ownText: string; learn: string; learnText: string; repo: string; guide: string;
    asks: string; inputs: string; input: string; meaning: string; needed: string; optional: string; required: string; example: string; exampleText: string; compare: string; compareText: string; people: string; allCodes: string; allCodesText: string; allFares: string; allFaresText: string; allLines: string; allLinesText: string; startUnknown: string; noStops: string; allCoaches: string; allCoachesText: string; list: string; lines: string; source: string; limits: string; setup: string;
  };
  footer: { independent: string; project: string; use: string; data: string; code: string; issues: string; questions: string; guide: string; licence: string; made: string; unofficial: string; home: string };
  missing: { title: string; text: string };
  sky: Record<string, string>;
}

export const strings: Record<Lang, Strings> = {
  en: {
    title: 'TunisiaData: everyday Tunisia for your AI',
    description: 'Trains, metro and buses, prayer times, net salary, weather, holidays, dinar rates, fuel prices, home bills, car costs, paperwork, cities and postal codes for any AI assistant that speaks MCP. Ask in Derja, Arabic, French or English. Free, with no account.',
    skip: 'Skip to content',
    menu: 'Menu',
    theme: 'Switch between light and dark',
    nav: { setup: 'Install', demo: 'Demo', tools: 'Lookups', docs: 'Docs' },
    h1: ['Everyday Tunisia for your AI.', 'Ask in Derja.'],
    intro: 'Trains, metro and buses, louage fares, prayer times, net salary, weather, holidays, dinar rates, fuel prices, home bills, car costs, paperwork, cities and postal codes, in Derja, Arabic, French or English. Every answer names its source and its limits.',
    facts: ['Read-only', 'No account or key', 'Free', 'MIT, open source'],
    metrics: { lookups: 'lookups ready to use', stations: 'train stations', currencies: 'currencies' },
    setup: {
      pick: 'Choose your app', change: 'Change', coding: 'Coding agents', chat: 'Chat apps', copy: 'Copy', copyPrompt: 'Copy prompt', copied: 'Copied', paste: 'Now paste it into your agent.', selected: 'Selected', select: 'Now copy it with your device.',
      guide: 'Official guide', tested: 'Connection tested', untested: 'Not tested yet', prompt: 'Install prompt', hand: 'Set it up by hand', address: 'Server address', ask: 'Once connected, ask:', question: '9addech el euro lyoum?',
      steps: {
        claude: 'In Claude, open Connectors, choose Add custom connector and paste this address.',
        chatgpt: 'In ChatGPT on the web, open Plugins, choose Add custom MCP server and paste this address. Your workspace must allow it.',
        command: 'Run this in your terminal.',
        vscode: 'Open the Command Palette, choose MCP: Add Server, then HTTP, and paste this address.',
        cursor: 'Add this to ~/.cursor/mcp.json. If you already have servers there, add only the inner entry.',
        other: 'Add this address as a remote MCP server. It uses Streamable HTTP and needs no key.',
      },
      other: 'Another app',
    },
    demo: {
      title: 'Tunisian questions, answered', intro: 'Start with a recorded example, or check the source now. You can change the question and spell towns your way: Sfax, صفاقس or sfa9es.', edit: 'Change the question',
      amount: 'Amount', currency: 'Currency', direction: 'Convert', toTnd: 'into dinars', fromTnd: 'from dinars', place: 'Town', from: 'From', to: 'To', date: 'Date',
      asks: { day: 'What do I need to know today in {place}?', trip: 'What’s the best way from {from} to {to} on {date}?', pharmacy: 'Which pharmacy is open now in {place}?', rates: 'How much is {amount} {currency} in dinars?', ratesBack: 'How much is {amount} dinars in {currency}?', weather: 'What’s the weather in {place}?', trains: 'Which trains go from {from} to {to} on {date}?', prayer: 'When are the prayers in {place} on {date}?', salary: 'I earn {gross_monthly} dinars gross. What’s my net in {year}?', salaryFamily: 'I earn {gross_monthly} dinars gross, head of the family, children: {children}. What’s my net in {year}?', holidays: 'Which public holidays come after {date}?', fuel: 'How much do {litres} litres cost?', paperwork: 'What do I need for this? {procedure}', places: 'Tell me about {search}', placesTo: 'How far is {to} from {search}?', louage: 'How much is the louage from {from} to {to}?', louageFrom: 'Where do louages go from {from}?', metro: 'How do I get from {from} to {to} by metro, TGM or bus?', metroFrom: 'Which lines stop at {from}?', metroLine: 'When does line {line} run?', car: 'What do I have to pay for a {cv} CV car ({fuel}): vignette, insurance, inspection?', bills: 'How much is a bill for {used} {unit} of {kind} over {months} months?', coaches: 'Which coaches go from {from} to {to} on {date}?' },
      check: 'Check now', checking: 'Checking…', saved: 'Recorded example', live: 'Checked just now', failed: 'Could not check right now.', answered: 'The server answered:',
      notes: {
        day: 'The weather is a forecast. Religious holidays can move by a day. We cannot see whether your vignette is paid.',
        trip: 'Timetables, without delays. Prices are approximate; the louage price is our estimate. Check at the station.',
        pharmacy: 'Press Check now: a saved example is out of date. Call before you go. In an emergency, call 190.',
        rates: 'Reference rate between banks. A bank or exchange office gives you its own rate.',
        weather: 'A forecast from weather models, not an official warning.',
        trains: 'Printed winter timetable, without delays. Check with the station before an important trip.',
        prayer: 'Official for 31 towns, calculated elsewhere. In Ramadan, wait for the call to prayer.',
        salary: 'An estimate for the private sector. Your payslip can differ. The amount is worked out on our server and goes to no other provider.',
        holidays: 'Days off of the public administration. Religious dates can move by a day.',
        fuel: 'Set by the government, not live. Premium grades cost more.',
        bills: 'An estimate from published prices. The highest price you reach applies to everything you used. Your real bill can also include arrears or corrections.',
        car: 'Fiscal power (CV) is on your carte grise. It is not the engine power. Insurance here is only the compulsory part, for personal use.',
        paperwork: 'These are the ministries’ own lists, but some are old. Check with the office before you go. ID cards and passports will change when the biometric ones start.',
        places: 'Population from the 2024 census. Postal codes are an independent list from 2015, not the Post’s own, so check anything important.',
        louage: 'The fare for today is our estimate. The official list is from 2020, and fares have risen since. The fare posted at the station is the right one.',
        metro: 'TRANSTU’s winter poster gives the first and last departure, and the wait at peak times. Nobody publishes the time of each one. Stops can have changed.',
        coaches: 'SNTRI’s own times, read on 28 December 2026, without delays. The price is worked out from the distance. Check at the station before an important trip.',
      },
      estimated: 'estimated today', fare2020: 'Official, 2020', via: 'via', line: 'Line', noLine: 'No direct line on the official lists.', changeAt: 'With a change at', noChange: 'No trip with a single change either.', moreLines: 'more lines', mainRoad: 'main road', motorway: 'motorway', road: 'road',
      first: 'First', last: 'Last', peak: 'At peak times', every: 'every {n} min', noWay: 'No way found with our lists of stops. One may still exist.', stops: 'stops', noCoach: 'No direct coach left on this day.', ticket: 'Ticket, about', optional: 'optional', allStops: 'Stops',
      openNow: { night: 'Night pharmacies', duty: 'Pharmacies on duty', day: 'Day pharmacies' }, until: 'until', noPhone: 'no phone listed', siteChecked: 'The site last checked on',
      ways: { train: 'Train', coach: 'Coach', louage: 'Louage' }, way: 'By', about: 'About', whenFull: 'leaves when full', cheapest: 'cheapest', shortest: 'Shortest ride:', also: 'also', nightRides: 'before 05:00', noPrice: 'price unknown', noWays: { 'no stop': 'no stop there', 'no direct line': 'no direct line', 'no timetable': 'no timetable for this day' },
      dayOff: 'Day off', working: 'Not a public holiday', comingUp: 'Coming up', noCar: 'no car', late: 'late', noWeather: 'The weather provider did not answer.', nextPrayer: 'next',
      cv: 'Fiscal power (CV)', plate: 'Plate number', payBy: 'Pay by', plates: { even: 'even', odd: 'odd' }, carFuels: { petrol: 'petrol', diesel: 'diesel', lpg: 'LPG', electric: 'electric' },
      carLines: { circulation: 'Car tax', diesel: 'Diesel supplement', lpg: 'LPG supplement' },
      vignette: 'vignette', firstRoad: 'First registered', inspection: 'Technical inspection', byBooking: 'By appointment', nextOne: 'Next one by', transfer: 'If you buy it used', toAttt: 'New carte grise', olderCar: 'Tax on older cars', identified: 'Identification certificate',
      insurance: 'Compulsory insurance, a year', aYear: 'Taxes included', classes: { 1: 'Best record (class 1)', 4: 'Normal (class 4)', 8: 'First insurance (class 8)', any: 'Class' },
      bill: 'Bill', used: 'Used (kWh or m³)', months: 'Months', stayUnder: 'Stay within', toPay: 'to pay', billKinds: { electricity: 'electricity', gas: 'piped gas', water: 'water' },
      billLines: { energy: 'Energy', water: 'Water', fixed_charge: 'Fixed charge', vat: 'VAT', local_tax: 'Municipal tax', energy_fund: 'Energy fund (FTE)', tv_tax: 'Radio and TV tax', sanitation: 'Sanitation (ONAS)' },
      rate: 'Rate', now: 'Now', wind: 'wind', rain: 'rain', noTrain: 'No direct train left on this day.', nextTrain: 'Next one:', more: 'more later that day', nextDay: 'next day', departs: 'Departs', arrives: 'Arrives', duration: 'Time', train: 'Train',
      prayers: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }, iftar: 'Iftar', official: 'Official times', calculated: 'Calculated, can be a few minutes off',
      gross: 'Gross a month', year: 'Year', family: 'Head of the family for tax?', yes: 'Yes', no: 'No', children: 'Children under 20 (head of the family only)', net: 'net a month', social: 'Social security', tax: 'Income tax', solidarity: 'Solidarity contribution',
      holiday: 'This day is a public holiday.', noHoliday: 'This day is not a public holiday.', expected: 'expected', days: 'days', ramadan: 'Ramadan',
      procedure: 'Paper', papers: procedureNames('en'), fee: 'Fee', time: 'Time', where: 'Where', abroad: 'If you live abroad', online: 'Online', unknown: 'No official figure found', lastRead: 'We last read the official pages on',
      fuel: 'Fuel', litres: 'Litres', perLitre: 'A litre', gas: 'Gas bottle, 13 kg', confirmed: 'Last official confirmation:', fuels: { unleaded: 'Unleaded petrol', diesel_sans_soufre: 'Sulphur-free diesel', diesel_ordinaire: 'Ordinary diesel' },
      search: 'City, neighbourhood or code', city: 'City', code: 'Code', codes: 'Postal codes', areas: 'Neighbourhoods and villages', centre: 'centre', others: 'more',
      governorate: 'Governorate', population: 'Population', since2014: 'since 2014', area: 'Area', density: 'Density', perKm2: 'people per km²', phone: 'Landlines start with', neighbours: 'Next to', region: 'Region', map: 'Map', noCode: 'No postal code in our list', distanceTo: 'Distance to (optional)', straight: 'in a straight line, the road is longer', nearest: 'Nearest cities', imadas: 'Areas',
      winds: { 'north': 'to the north', 'north-east': 'to the north-east', 'east': 'to the east', 'south-east': 'to the south-east', 'south': 'to the south', 'south-west': 'to the south-west', 'west': 'to the west', 'north-west': 'to the north-west' },
      regions: { 'Greater Tunis': 'Greater Tunis', 'North East': 'North East', 'North West': 'North West', 'Centre East': 'Centre East', 'Centre West': 'Centre West', 'South East': 'South East', 'South West': 'South West' },
    },
    tools: {
      title: 'What your AI can look up', intro: 'Seventeen lookups. Each one says where its facts come from and what it can’t tell you.',
      list: {
        day: {
          name: 'My day', short: 'One question in the morning: weather, prayers, days off and what is coming up.',
          status: 'forecast', covers: 'Any town, today and 6 days ahead',
          about: 'Gives your day in one answer: the weather, the prayer times with the next one, whether it is a day off, and the holidays of the next 30 days. If you have a car, it also counts the days to the vignette and the technical inspection.',
          source: 'Open-Meteo, INM and Thniya', kind: 'Weather forecast, official prayer times for 31 towns, calendar for 2026 and 2027',
          limits: ['It cannot see whether your vignette is paid, or when your bills are due. Nothing about you is stored.', 'The vignette date is for a private car. A company, a leased car and a motorcycle have other dates.', 'If the weather provider does not answer, the rest still comes and the answer says so.', 'Religious dates follow the moon, so they can move by a day.'],
          inputs: [['place', 'The town where you are, in Latin letters, Arabic or Arabizi'], ['date', 'Today if left out, up to 6 days ahead'], ['plate', 'even or odd: the number after تونس. Adds the last day for the vignette'], ['first_registered', 'Date on the carte grise. Adds the next technical inspection'], ['last_inspection', 'Date of your last inspection, for a more exact date']],
          asks: ['sbe7 el khir, chnowa fama lyoum fi Sfax?', 'Give me my day in Tunis. My plate is odd.'],
        },
        prayer: {
          name: 'Prayer times', short: 'The five prayers, and so iftar, for any town and day.',
          status: 'published', covers: '31 towns official, others calculated',
          about: 'Gives the five prayer times for a town in Tunisia on any day. In Ramadan, maghrib is iftar and fajr starts the fast.',
          source: 'Institut National de la Météorologie', kind: 'Official times for 31 towns, calculated elsewhere',
          limits: ['For other towns, or when the institute does not answer, the times are calculated and the answer says so. They can be a few minutes off.', 'For iftar, wait for the call to prayer.'],
          inputs: [['place', 'A town, in Latin letters, Arabic or Arabizi'], ['date', 'The day. Today if left out']],
          asks: ['wa9tech el maghreb lyoum fi nabeul?', 'When does the fast start tomorrow in Tunis?'],
        },
        salary: {
          name: 'Net salary', short: 'From gross to take-home pay, with 2026 and 2027 rules. Also the minimum wage.',
          status: 'calculated', covers: 'Private sector, 2026 and 2027',
          about: 'Works out the take-home pay from a gross salary in the private sector: social security, income tax and the solidarity contribution, with the family deductions.',
          source: 'Tax code, finance laws and decree 2026-67', kind: 'Calculated from the published rules',
          limits: ['An estimate. It leaves out untaxed allowances, company insurance, loans and other personal deductions.', 'Private-sector employees only: civil servants pay other rates.', 'It starts from the gross, not from the net.'],
          inputs: [['gross_monthly', 'Gross monthly pay in dinars. The minimum wage if left out'], ['head_of_family', 'Whether this person is the head of the family for tax. No if left out'], ['children', 'Children under 20. 0 if left out'], ['students', 'Children under 25 in higher education without a grant'], ['disabled_children', 'Disabled children, of any age'], ['payments_per_year', 'Monthly payments a year, from 12 to 16. 12 if left out'], ['year', '2026 or 2027. This year if left out']],
          asks: ['nekhou 1800 brut, 9addech yo93odli net?', 'What is the minimum wage in 2027?'],
        },
        holidays: {
          name: 'Public holidays', short: 'Is it a day off? What comes next? Ramadan and both Eids.',
          status: 'calendar', covers: '2026 and 2027',
          about: 'Says whether a day is a public holiday and which come next, with the expected dates of Ramadan.',
          source: 'Decree 2021-223, dates from Thniya', kind: 'Calendar for 2026 and 2027',
          limits: ['Religious dates follow the moon, so they can move by a day until the official announcement.', 'These are the days off of the public administration. In the private sector, not all of them are off or paid.'],
          inputs: [['date', 'The day to check or to start from. Today if left out'], ['limit', 'How many holidays, from 1 to 20. 4 if left out']],
          asks: ['wa9tech el 3id sghir el 3am ejjey?', 'Is 9 April a day off?'],
        },
        bills: {
          name: 'Electricity, gas & water bills', short: 'What your STEG or SONEDE bill should be, and how to pay less.',
          status: 'estimate', covers: 'Homes: electricity, piped gas, water',
          about: 'Estimates your electricity, gas or water bill from what you used, line by line with the taxes. In Tunisia, going one unit over a limit raises the price of everything you used. So it also says what to stay under, and what that saves.',
          source: 'STEG and SONEDE', kind: 'Published prices: electricity and gas since May 2022, water since March 2024',
          limits: ['It is an estimate. It leaves out arrears, one-off fees and corrections of earlier estimated bills.', 'STEG’s site refuses our connection, so we read its prices through a search engine and checked them against the press.', 'For water, our calculation matches an example in SONEDE’s own report. That report, for 2023, is the last source we found for the fixed charge.', 'Above 100 m³ of water in 3 months, the sanitation fee is missing, because we found no source for it. The answer says so.', 'The fixed charge of the gas meter is missing too. It is small.', 'Homes only, not shops or farms.'],
          inputs: [['kind', 'electricity, gas (piped, not the bottle) or water'], ['used', 'What the bill covers, in kWh or m³'], ['months', 'How many months it was used over. Usually 2 for STEG and 3 for SONEDE'], ['kva', 'Electricity: the power of your contract, on the bill. 3 if left out'], ['sewers', 'Water: false if your home is not connected to the sewers']],
          asks: ['9addech tji fatourt edhaw ki nesta3mel 420 kWh fi chahrin?', 'Why did my water bill jump this quarter?'],
        },
        car: {
          name: 'Car costs', short: 'Vignette, basic insurance and technical inspection: what you pay and when.',
          status: 'calculated', covers: 'Cars and motorcycles, people and companies',
          about: 'Tells you what the yearly car tax costs for your car or motorcycle, and the last day to pay it. The price depends on the fiscal power on your carte grise and on the fuel. The date depends on whether your plate number is even or odd. It also gives the price of the compulsory insurance. The state sets that price, so it is the same at every insurer. It depends on your fiscal power and your accident record: a first insurance costs twice the normal price. Give the date your car was first registered to get its next technical inspection, and what a buyer pays to put it in their name.',
          source: 'Ministry of Finance and the insurance authority (CGA)', kind: 'Vignette and inspection: rules of 2026. Insurance: prices of 2017, the latest we found',
          limits: ['The inspection date supposes that earlier ones were done on time. The date on your last certificate is the one that counts.', 'The inspection agency’s site refuses our connection. We read its price through a search engine, and the official fees add up to the same amount.', 'Insurance is only the compulsory part, for damage and injuries to others. Theft, fire, glass or full cover cost extra, and each insurer sets those prices.', 'Insurance prices are for personal use, not for company cars, taxis, rental cars or goods vehicles.', 'We found no change in the finance law for 2027, but there is no official 2027 price list yet.', 'It does not calculate penalties for paying late.', 'It gives the price of a whole year. A new car pays only for the months left.', 'A sports car pays the highest price, whatever its power.', 'It cannot see whether you have paid, or your fines.'],
          inputs: [['cv', 'Fiscal power, on the carte grise. Needed for a car'], ['fuel', 'petrol, diesel, lpg or electric. A hybrid counts as its combustion engine'], ['plate', 'even or odd: the number after تونس. Both dates if left out'], ['motorcycle', 'Instead of cv: under_50cc, scooter_50_to_125cc, other_50_to_125cc or over_125cc'], ['bonus_class', 'Insurance class (bonus-malus), 1 to 11, on your contract. Shows 1, 4 and 8 if left out'], ['first_registered', 'Date of first registration, on the carte grise. Gives the next inspection'], ['last_inspection', 'Date of your last inspection, for a more exact date'], ['company', 'true if a company owns the vehicle'], ['leasing', 'true for a leased or rental car']],
          asks: ['9addech el vignette mta3 karhba 5 chevaux mazout?', 'How much is basic insurance for a new driver with a 5 CV car?'],
        },
        paperwork: {
          name: 'Paperwork', short: 'What to bring, the fee and where to go, for 13 common papers.',
          status: 'published', covers: 'ID, passport, B3, carte grise and more',
          about: 'Lists what to bring for an official paper, with the fee, the place and the time limit. It covers ID cards, passports, the B3, residence and loss certificates, driving licence renewal, the online birth certificate and putting a used car in your name.',
          source: 'Ministries of the Interior and Transport', kind: 'Ministries’ own pages, with fees from the 2026 tax texts',
          limits: ['The Interior Ministry’s lists date from 2016. An office can ask for more, so check before you go.', 'Biometric ID cards and passports are announced. When they start, the lists can change.', 'We found no official fee for the driving licence or the birth certificate, and the answer says so.', 'For a used car, we found no official rule or price for certifying the signatures on the contract. Ask the transport agency (ATTT).', 'Only these 13 papers. For any other, the AI should say it does not know.'],
          inputs: [['procedure', 'The paper: passport, passport_lost, id_card_renewal, police_record, used_car and so on'], ['language', 'Language of the answer: en, fr or ar. English if left out']],
          asks: ['chnowa lazemni bech njadded el passeport?', 'I’m buying a used car. How do I put it in my name?'],
        },
        metro: {
          name: 'Metro, TGM & bus', short: 'Which line to take in Greater Tunis, and the first and last one each way.',
          status: 'timetable', covers: '219 lines, winter 2026–2027',
          about: 'Says which metro, TGM or city bus goes from one stop to another in Greater Tunis, and where to change. It gives the first and last departure each way, and how often the line runs at peak times.',
          source: 'TRANSTU', kind: 'Winter 2026–2027 posters, copied by hand. Stops from TRANSTU’s open data, through Thniya',
          limits: ['No exact time for each departure: nobody publishes those. The first and last times are at the end of the line, not at your stop.', 'The wait is for peak times only. Expect longer waits at other hours, on Sundays and on public holidays.', 'Lists of bus stops were mostly recorded before September 2023, so a route may have changed. 41 bus lines have no list at all.', 'The winter times do not apply in Ramadan or in summer. The answer warns you.', 'No delays or cuts, and no buses of private companies.'],
          inputs: [['from', 'Stop, station or neighbourhood where the trip starts'], ['to', 'Where it ends. Every line at the first stop if left out'], ['line', 'A line instead of two stops, such as TGM, metro 4 or 20B']],
          asks: ['wa9tech ekher TGM lel marsa?', 'kifech nemchi mel Bardo lel Marsa?', 'Which bus goes to Gammarth?'],
        },
        coaches: {
          name: 'Intercity buses', short: 'SNTRI coaches between towns: next departures, length and price.',
          status: 'timetable', covers: '168 departures a day, 260 stops',
          about: 'Finds the next direct coaches of SNTRI, the national bus company, between two towns. It gives the times, the length of the trip and about what a ticket costs.',
          source: 'SNTRI', kind: 'Times on SNTRI’s own site, read on 28 December 2026',
          limits: ['No delays or cancellations. SNTRI can change its times at any moment.', 'The price is worked out from the distance. It came within 100 millimes of the 41 prices we checked.', 'Direct coaches only: it does not plan a change.', 'SNTRI only. Regional companies, such as Soretras or STS, are not covered.', 'SNTRI does not say on which days a coach runs. Five lines skip a day, according to its open data. We take the others as daily.', 'A few times on SNTRI’s site contradict each other. We left those stops out, and two return trips.'],
          inputs: [['from', 'Town where the trip starts'], ['to', 'Town where it ends'], ['date', 'Day of travel. Today if left out'], ['after', 'Earliest departure, as HH:MM'], ['limit', 'How many coaches, from 1 to 20. 5 if left out']],
          asks: ['wa9tech el kar men tounes l jerba?', 'Is there a night coach from Tunis to Tozeur?', '9addech tiket el kar men sousse l sfax?'],
        },
        louage: {
          name: 'Louage fares', short: 'What a seat costs between two towns, and where louages go from yours.',
          status: 'estimate', covers: '1,410 lines, 395 places',
          about: 'Gives the fare of a louage between two towns: the official one of 2020, and our estimate for today. It also lists where louages go from a town, and finds where to change when there is no direct line.',
          source: 'Ministry of Transport', kind: 'Official lists of 15 February 2020, with our own estimate for today',
          limits: ['Only the 2020 fare is official. Fares rose in December 2022, but we found no new list. We add 15%, which came within 50 millimes of six fares published for Sfax at the time.', 'Another rise was discussed in 2026. We could not confirm it, so the real fare may be higher.', 'Motorway tolls are not included. A bag over 10 kg costs 1 dinar more, and an air-conditioned car can cost more.', 'No departure times: a louage leaves when it is full. We do not know the stations either.', 'For 35 lines, the official lists contradict each other. We show both fares.', 'Zaghouan has no list of its own, so its local lines are missing.'],
          inputs: [['from', 'Town where the trip starts, in any spelling'], ['to', 'Town where it ends. Every line from the first town if left out']],
          asks: ['b9addech el louage men tounes lel kef?', 'Where can I go by louage from Béja?', '9addech louage sousse djerba?'],
        },
        places: {
          name: 'Places & postal codes', short: 'Population, area, neighbours and postal codes of every city.',
          status: 'published', covers: '24 governorates, 278 cities',
          about: 'Gives the facts about a governorate or a city: how many people live there, its area, its region, its neighbours, its phone area code, where it is, and its postal codes. It also finds the postal code of a neighbourhood or a village, and says where a code belongs.',
          source: 'INS census, OpenStreetMap and TuniPost', kind: 'Census of 2024, map areas, and an independent list of postal codes from 2015',
          limits: ['The postal codes are not the Tunisian Post’s own list. It misses some post offices and recent neighbourhoods, so check anything important with the post office.', 'A city often has several postal codes. The one you need is that of the neighbourhood.', 'Areas are measured on the map. Official figures can differ a little, and more for Tunis, with its lakes.', 'Governorates, cities and the 2,083 official areas (imadas) work in Arabic too. Other neighbourhoods are in Latin letters only.', 'Distances are in a straight line. The road is longer. When the map has no point for a town, we use the middle of its area.', 'About 20 cities were created after 2015, so some of their neighbourhoods are still listed under the city next door.'],
          inputs: [['search', 'A governorate, city, neighbourhood or 4-digit postal code. Tunisia compares all 24 governorates'], ['governorate', 'Search in this governorate only. All of Tunisia if left out'], ['to', 'A second place, to get the distance between the two. Add its governorate after a comma if the name is common']],
          asks: ['chnowa el code postal mta3 hammamet?', '9addech bin sousse w sfax?', 'Which governorate grew the most since 2014?'],
        },
        fuel: {
          name: 'Fuel prices', short: 'Petrol, diesel and the gas bottle. Cost of a full tank.',
          status: 'published', covers: 'Prices since 24 November 2022',
          about: 'Gives the regulated price of petrol, diesel and the household gas bottle. It can work out what some litres cost, or how many litres an amount buys.',
          source: 'Ministry of Industry, Mines and Energy', kind: 'Official bulletin for the end of July 2026',
          limits: ['Not live. If the government changes the prices, this stays wrong until we update it. Every answer says when they were last confirmed.', 'Premium grades are not covered.'],
          inputs: [['fuel', 'unleaded, diesel_sans_soufre or diesel_ordinaire. All three if left out'], ['litres', 'Gives the cost of this many litres'], ['dinars', 'Gives the litres this amount buys']],
          asks: ['7attit 30 dinar lessence, 9addech men litre?', 'How much is a gas bottle?'],
        },
        rates: {
          name: 'Dinar rates', short: 'Between the dinar and 20 currencies, today or on a past day.',
          status: 'published', covers: 'Working days, since 2004',
          about: 'Converts between the Tunisian dinar and a foreign currency, at the reference rate of the Central Bank of Tunisia. Rates go back to 23 December 2004, or later for some currencies.',
          source: 'Banque Centrale de Tunisie, through Frankfurter', kind: 'Published on working days',
          limits: ['It is a reference rate between banks. Banks and exchange offices set their own, and may add fees.', 'When no rate was published that day, you get the last one before it, with its date.'],
          inputs: [['currency', 'The foreign currency, such as EUR or USD'], ['amount', 'How much to convert. 1 if left out'], ['direction', 'to_tnd: the amount is foreign money. from_tnd: the amount is in dinars'], ['date', 'A past day. The latest rate if left out']],
          asks: ['3andi 250 dollar, 9addech ya3mlou bel dinar?', 'What was the euro worth on 14 January 2011?'],
        },
        weather: {
          name: 'Weather', short: 'Now and up to 7 days ahead, for any town in Tunisia.',
          status: 'forecast', covers: 'All of Tunisia, 7 days',
          about: 'Gives the current weather and a forecast for a town in Tunisia: temperature, rain and wind. It knows the usual spellings of 31 towns and searches for the others.',
          source: 'Open-Meteo.com', kind: 'Forecast, updated through the day',
          limits: ['The figures come from weather models, the current weather included. For official warnings, see meteo.tn.', 'Only towns in Tunisia.'],
          inputs: [['place', 'A town, in Latin letters, Arabic or Arabizi'], ['days', 'How many days, from 1 to 7, starting today. 3 if left out']],
          asks: ['nhez m3aya s7aba ghodwa fi beja?', 'Is it windy today in Kélibia?'],
        },
        trip: {
          name: 'Trip planner', short: 'Train, coach and louage side by side: next departures, time and price.',
          status: 'timetable', covers: 'Direct trips between Tunisian towns',
          about: 'Compares the train, the SNTRI coach and the louage for one trip, and says which is cheapest and which departure has the shortest ride. If nothing is left that day, it gives the next day with service.',
          source: 'SNCFT, SNTRI and Transport Ministry', kind: 'Two timetables, typical train fares, coach prices worked out from the distance, louage fares of 2020 with an estimate for today',
          limits: ['We know a train fare for four trips only: Tunis to Sousse, Sfax and Gabès, and Sousse to Monastir. For the others it says that the price is unknown.', 'A louage leaves when it is full, so it has a price and no time.', 'Regional buses, trips with a change of train and driving are not compared.', 'Delays, cancellations and Ramadan timetables are not included.'],
          inputs: [['from', 'The town you leave, in Latin letters, Arabic or Arabizi'], ['to', 'The town you go to'], ['date', 'Today if left out'], ['after', 'Earliest departure, HH:MM. Now if left out, or 05:00 for another day']],
          asks: ['kifech nemchi men sfax l tounes ghodwa?', 'Train, coach or louage: what is cheapest from Tunis to Sousse?'],
        },
        pharmacy: {
          name: 'Pharmacies', short: 'The pharmacies open right now near you, with the phone number and the map.',
          status: 'live', covers: 'The 24 governorates, right now',
          about: 'Gives the pharmacies listed as open at this moment, nearest first: night pharmacies, the ones on duty on Saturday afternoon, Sunday and holidays, or day pharmacies. It reads the site when you ask, so there is no old list.',
          source: 'pharmaciedegarde.tn', kind: 'A private directory that checks several times a day which pharmacies are open',
          limits: ['Call before you go. It is not the official list, and a pharmacy can close or swap its turn.', 'In an emergency, call 190 or go to a hospital.', 'It answers for now, not for tonight or tomorrow.', 'If the site is down, its last check is over a day old, or its list does not fit the hour, it names no pharmacy.', 'Distances are in a straight line from the middle of the town.'],
          inputs: [['place', 'The town or neighbourhood where you are, in Latin letters, Arabic or Arabizi'], ['limit', 'How many pharmacies, 5 if left out']],
          asks: ['win famma pharmacie de nuit fi Sfax?', 'Which pharmacy is open now in Sousse?'],
        },
        trains: {
          name: 'Trains', short: 'Direct SNCFT trains: main lines, Tunis suburbs and the Sahel metro.',
          status: 'timetable', covers: 'Until 30 June 2027',
          about: 'Finds the next direct trains between two stations. It knows weekday, weekend and public holiday services.',
          source: 'SNCFT timetables, transcribed by Thniya', kind: 'Printed timetable, valid until 30 June 2027',
          limits: ['No delays, cancellations or fares.', 'Direct trains only: it does not plan a change.', 'SNCFT trains only. The metro, TGM, buses and louages have their own lookups.', 'There is no Ramadan timetable. On those dates the answer warns you.'],
          inputs: [['from', 'Departure town or station'], ['to', 'Arrival town or station'], ['date', 'Day of travel. Today if left out'], ['after', 'Earliest departure, as HH:MM'], ['limit', 'How many trains, from 1 to 20. 5 if left out']],
          asks: ['famma train men tounes l sfa9es lyoum ba3d el khamsa mta3 la3chiya?', 'Are there trains on Sunday from Tunis to Bizerte?'],
        },
      },
    },
    derja: {
      title: 'Does AI understand Derja?', intro: 'We are testing it. The same 32 questions are asked in five forms, so any difference in the score comes from the language.',
      forms: { arabizi: 'Derja, Arabizi', derja: 'Derja, Arabic letters', msa: 'Standard Arabic', fr: 'French', en: 'English' },
      trap: 'In Derja, سحابة is an umbrella. In standard Arabic, it is a cloud.',
      traps: [['rate-melyoun', '“Melyoun” counts millimes. It means 1,000 dinars, not a million.'], ['none-lamb-price', 'No lookup covers the price of meat. The right move is to say so, and call nothing.']],
      status: 'The questions are ready. No AI model has been scored yet.', link: 'See all 32 questions',
    },
    faq: {
      title: 'Questions',
      list: [
        ['Is it free?', 'Yes. There is no account and no key. Your AI app may have its own price.'],
        ['Are the paperwork lists up to date?', 'Fees come from the 2026 law. The document lists are the ministries’ own, but some of those pages are old. Check with the office before you go.'],
        ['Is the net salary exact?', 'It is an estimate from the published rules. Your company may add allowances or insurance that change it.'],
        ['Are the train times live?', 'No. They come from the printed timetable. SNCFT’s delays are not included.'],
        ['Why does my bank give me another rate?', 'This is the reference rate between banks. A bank or exchange office sets its own rate and may add a fee.'],
        ['Does it know when my bus comes?', 'Not to the minute. TRANSTU publishes the first and last departure and the wait at peak times, and that is what you get.'],
        ['What do you see of my conversation?', 'Only what your AI sends to a lookup, such as a town or an amount. We keep no database of it. Our host, Cloudflare, keeps technical logs for a short time.'],
        ['Is this an official service?', 'No. It is an independent open-source project, not linked to the government, the central bank or SNCFT.'],
      ],
    },
    docs: {
      start: 'Get started', onPage: 'On this page',
      title: 'Set up TunisiaData', intro: 'You need an AI app that accepts remote MCP servers. MCP is the standard that lets AI apps use outside tools.',
      check: 'Check that it works', checkText: 'Start a new chat and ask this. The answer should name the Central Bank of Tunisia.',
      trouble: 'If it fails', troubleText: 'Start a new chat first, because most apps load tools only then. If a source is down, the answer says so. Adding the server a second time will not help.',
      own: 'Run it on your computer', ownText: 'You can also run the whole server yourself. The steps are on GitHub.', learn: 'See how it works', learnText: 'New to MCP? The guide follows one question through the code, with exercises.', repo: 'Open the repository', guide: 'Read the guide',
      asks: 'You can ask', inputs: 'Inputs', input: 'Input', meaning: 'Meaning', needed: 'Needed?', optional: 'optional', required: 'required', example: 'Example', exampleText: 'A real call and its answer, saved in December 2026.', compare: 'The 24 governorates', compareText: 'From the most people to the fewest, in the census of November 2024.', people: 'people', allCodes: 'All cities and postal codes', allCodesText: 'Every governorate, then every city (délégation), then its postal codes and the places they serve. Open a governorate to see its cities. The code in bold is that of the city centre, when there is a clear one.', allFares: 'All lines and fares', allFaresText: 'The official lists, governorate by governorate, in dinars a seat. The first figure is the official fare of 2020, the second our estimate for today. A line runs both ways at the same fare. Zaghouan has no list of its own: look for its lines in the other lists.', allLines: 'All lines', allLinesText: 'Every line of the winter 2026-2027 posters, with the first and last departure each way and the wait at peak times. Open a station to see the lines that start there. Lists of bus stops are mostly from before September 2023.', startUnknown: 'Other lines', noStops: 'No list of stops published.', allCoaches: 'All coaches', allCoachesText: 'Every SNTRI departure we have, by the town where it starts. Times at the last stop are in the third column.', list: 'Official list (PDF, in Arabic)', lines: 'lines', source: 'Source', limits: 'Limits', setup: 'Install',
    },
    footer: { independent: 'Independent project. Questions go to the data providers, so leave out private details.', project: 'Project', use: 'Use', data: 'Data', code: 'Source on GitHub', issues: 'Issues', questions: 'Test questions', guide: 'How it works', licence: 'MIT licence. The transport and places data are ODbL.', made: 'Made for Tunisia', unofficial: 'Not affiliated with the Tunisian government.', home: 'Home' },
    missing: { title: 'This page doesn’t exist', text: 'The address may be mistyped, or the page has moved.' },
    sky: {},
  },

  fr: {
    title: 'TunisiaData : la Tunisie au quotidien pour votre IA',
    description: 'Trains, métro et bus, heures de prière, salaire net, météo, jours fériés, cours du dinar, prix des carburants, factures, frais de voiture, papiers administratifs, villes et codes postaux pour tout assistant IA compatible MCP. Demandez en derja, en arabe, en français ou en anglais. Gratuit et sans compte.',
    skip: 'Aller au contenu',
    menu: 'Menu',
    theme: 'Passer du clair au sombre',
    nav: { setup: 'Installer', demo: 'Démo', tools: 'Recherches', docs: 'Docs' },
    h1: ['La Tunisie au quotidien pour votre IA.', 'Demandez en derja.'],
    intro: 'Trains, métro et bus, prix des louages, heures de prière, salaire net, météo, jours fériés, cours du dinar, prix des carburants, factures, frais de voiture, papiers administratifs, villes et codes postaux, en derja, en arabe, en français ou en anglais. Chaque réponse cite sa source et ses limites.',
    facts: ['Lecture seule', 'Sans compte ni clé', 'Gratuit', 'MIT, code ouvert'],
    metrics: { lookups: 'recherches disponibles', stations: 'gares', currencies: 'devises' },
    setup: {
      pick: 'Choisissez votre application', change: 'Changer', coding: 'Agents de code', chat: 'Applications de chat', copy: 'Copier', copyPrompt: 'Copier le prompt', copied: 'Copié', paste: 'Collez-le maintenant dans votre agent.', selected: 'Sélectionné', select: 'Copiez maintenant avec votre appareil.',
      guide: 'Guide officiel', tested: 'Connexion testée', untested: 'Pas encore testé', prompt: 'Prompt d’installation', hand: 'Installer à la main', address: 'Adresse du serveur', ask: 'Une fois connecté, demandez :', question: 'L’euro est à combien aujourd’hui ?',
      steps: {
        claude: 'Dans Claude, ouvrez les connecteurs, choisissez d’ajouter un connecteur personnalisé et collez cette adresse.',
        chatgpt: 'Dans ChatGPT sur le web, ouvrez les plugins, choisissez d’ajouter un serveur MCP personnalisé et collez cette adresse. Votre espace de travail doit l’autoriser.',
        command: 'Lancez cette commande dans votre terminal.',
        vscode: 'Ouvrez la palette de commandes, choisissez MCP: Add Server, puis HTTP, et collez cette adresse.',
        cursor: 'Ajoutez ceci à ~/.cursor/mcp.json. Si vous y avez déjà des serveurs, ajoutez seulement l’entrée intérieure.',
        other: 'Ajoutez cette adresse comme serveur MCP distant. Il utilise Streamable HTTP et ne demande aucune clé.',
      },
      other: 'Une autre application',
    },
    demo: {
      title: 'Des questions tunisiennes, des réponses', intro: 'Partez d’un exemple enregistré, ou vérifiez la source maintenant. Vous pouvez changer la question et écrire les villes à votre façon : Sfax, صفاقس ou sfa9es.', edit: 'Changer la question',
      amount: 'Montant', currency: 'Devise', direction: 'Convertir', toTnd: 'en dinars', fromTnd: 'depuis des dinars', place: 'Ville', from: 'De', to: 'À', date: 'Date',
      asks: { day: 'Que dois-je savoir aujourd’hui à {place} ?', trip: 'Quel est le meilleur moyen d’aller de {from} à {to} le {date} ?', pharmacy: 'Quelle pharmacie est ouverte maintenant à {place} ?', rates: '{amount} {currency}, ça fait combien en dinars ?', ratesBack: '{amount} dinars, ça fait combien en {currency} ?', weather: 'Quel temps fait-il à {place} ?', trains: 'Quels trains vont de {from} à {to} le {date} ?', prayer: 'À quelle heure sont les prières à {place} le {date} ?', salary: 'Je gagne {gross_monthly} dinars brut. Combien en net en {year} ?', salaryFamily: 'Je gagne {gross_monthly} dinars brut, chef de famille, enfants : {children}. Combien en net en {year} ?', holidays: 'Quels jours fériés viennent après le {date} ?', fuel: 'Combien coûtent {litres} litres ?', paperwork: 'Que faut-il pour ce papier ? {procedure}', places: 'Parle-moi de : {search}', placesTo: 'Quelle distance entre {search} et {to} ?', louage: 'Combien coûte le louage de {from} à {to} ?', louageFrom: 'Où vont les louages depuis {from} ?', metro: 'Comment aller de {from} à {to} en métro, TGM ou bus ?', metroFrom: 'Quelles lignes passent à {from} ?', metroLine: 'Quels sont les horaires de la ligne {line} ?', car: 'Que dois-je payer pour une {cv} CV ({fuel}) : vignette, assurance, visite technique ?', bills: 'Combien coûte une facture de {used} {unit} ({kind}) sur {months} mois ?', coaches: 'Quels cars vont de {from} à {to} le {date} ?' },
      check: 'Vérifier', checking: 'Vérification…', saved: 'Exemple enregistré', live: 'Vérifié à l’instant', failed: 'Vérification impossible pour le moment.', answered: 'Le serveur a répondu :',
      notes: {
        day: 'La météo est une prévision. Les fêtes religieuses peuvent bouger d’un jour. Nous ne voyons pas si votre vignette est payée.',
        trip: 'Horaires sans les retards. Les prix sont approximatifs ; celui du louage est notre estimation. Vérifiez à la gare.',
        pharmacy: 'Appuyez sur Vérifier : l’exemple enregistré est périmé. Appelez avant d’y aller. En cas d’urgence, appelez le 190.',
        rates: 'Cours de référence entre banques. Une banque ou un bureau de change applique son propre cours.',
        weather: 'Prévision issue de modèles météo, pas une alerte officielle.',
        trains: 'Horaires d’hiver imprimés, sans les retards. Vérifiez à la gare avant un trajet important.',
        prayer: 'Officielles pour 31 villes, calculées ailleurs. Pendant le Ramadan, attendez l’appel à la prière.',
        salary: 'Estimation pour le secteur privé. Votre fiche de paie peut différer. Le calcul se fait sur notre serveur et le montant ne va chez aucun autre fournisseur.',
        holidays: 'Jours chômés de l’administration. Les dates religieuses peuvent changer d’un jour.',
        fuel: 'Prix fixés par l’État, pas en temps réel. Les carburants premium coûtent plus cher.',
        bills: 'Estimation d’après les prix publiés. Le prix le plus haut atteint s’applique à toute votre consommation. La vraie facture peut aussi comprendre des arriérés ou des corrections.',
        car: 'La puissance fiscale (CV) est sur votre carte grise. Ce n’est pas la puissance du moteur. L’assurance est ici la seule partie obligatoire, pour un usage personnel.',
        paperwork: 'Ces listes sont celles des ministères, mais certaines sont anciennes. Vérifiez auprès du bureau avant d’y aller. La carte d’identité et le passeport changeront avec les versions biométriques.',
        places: 'Population du recensement de 2024. Les codes postaux viennent d’une liste indépendante de 2015, pas de la Poste : vérifiez si c’est important.',
        louage: 'Le prix d’aujourd’hui est notre estimation. La liste officielle date de 2020 et les prix ont augmenté depuis. Le bon prix est celui affiché à la station.',
        metro: 'L’affiche d’hiver de la TRANSTU donne le premier et le dernier départ, et l’attente aux heures de pointe. Personne ne publie l’heure de chaque départ. Les arrêts ont pu changer.',
        coaches: 'Horaires du site de la SNTRI, lus le 28 décembre 2026, sans les retards. Le prix est calculé d’après la distance. Vérifiez à la gare avant un trajet important.',
      },
      estimated: 'estimé aujourd’hui', fare2020: 'Officiel, 2020', via: 'par', line: 'Ligne', noLine: 'Pas de ligne directe dans les listes officielles.', changeAt: 'Avec un changement à', noChange: 'Aucun trajet avec un seul changement non plus.', moreLines: 'autres lignes', mainRoad: 'route nationale', motorway: 'autoroute', road: 'route',
      first: 'Premier', last: 'Dernier', peak: 'Aux heures de pointe', every: 'toutes les {n} min', noWay: 'Aucun trajet trouvé avec nos listes d’arrêts. Il en existe peut-être un.', stops: 'arrêts', noCoach: 'Plus de car direct ce jour-là.', ticket: 'Billet, environ', optional: 'facultatif', allStops: 'Arrêts',
      openNow: { night: 'Pharmacies de nuit', duty: 'Pharmacies de garde', day: 'Pharmacies de jour' }, until: 'jusqu’à', noPhone: 'pas de téléphone indiqué', siteChecked: 'Dernier relevé du site :',
      ways: { train: 'Train', coach: 'Car', louage: 'Louage' }, way: 'En', about: 'Environ', whenFull: 'part une fois plein', cheapest: 'le moins cher', shortest: 'Trajet le plus court :', also: 'aussi', nightRides: 'avant 05:00', noPrice: 'prix inconnu', noWays: { 'no stop': 'pas d’arrêt', 'no direct line': 'pas de ligne directe', 'no timetable': 'pas d’horaires pour ce jour' },
      dayOff: 'Jour férié', working: 'Pas un jour férié', comingUp: 'À venir', noCar: 'pas de voiture', late: 'en retard', noWeather: 'Le service météo n’a pas répondu.', nextPrayer: 'prochaine',
      cv: 'Puissance fiscale (CV)', plate: 'Numéro de plaque', payBy: 'À payer avant le', plates: { even: 'pair', odd: 'impair' }, carFuels: { petrol: 'essence', diesel: 'diesel', lpg: 'GPL', electric: 'électrique' },
      carLines: { circulation: 'Taxe de circulation', diesel: 'Supplément diesel', lpg: 'Supplément GPL' },
      vignette: 'de vignette', firstRoad: '1re mise en circulation', inspection: 'Visite technique', byBooking: 'Sur rendez-vous', nextOne: 'Prochaine avant le', transfer: 'Si vous l’achetez d’occasion', toAttt: 'Nouvelle carte grise', olderCar: 'Taxe sur les voitures âgées', identified: 'Certificat d’identification',
      insurance: 'Assurance obligatoire, par an', aYear: 'Taxes comprises', classes: { 1: 'Meilleur bonus (classe 1)', 4: 'Normal (classe 4)', 8: 'Première assurance (classe 8)', any: 'Classe' },
      bill: 'Facture', used: 'Consommation (kWh ou m³)', months: 'Mois', stayUnder: 'Ne dépassez pas', toPay: 'pour payer', billKinds: { electricity: 'électricité', gas: 'gaz de ville', water: 'eau' },
      billLines: { energy: 'Énergie', water: 'Eau', fixed_charge: 'Redevance fixe', vat: 'TVA', local_tax: 'Surtaxe municipale', energy_fund: 'Fonds de l’énergie (FTE)', tv_tax: 'Taxe radio et télé (RTT)', sanitation: 'Assainissement (ONAS)' },
      rate: 'Cours', now: 'Maintenant', wind: 'vent', rain: 'pluie', noTrain: 'Plus de train direct ce jour-là.', nextTrain: 'Le prochain :', more: 'autres plus tard ce jour-là', nextDay: 'le lendemain', departs: 'Départ', arrives: 'Arrivée', duration: 'Durée', train: 'Train',
      prayers: { fajr: 'Fajr', dhuhr: 'Dhohr', asr: 'Asr', maghrib: 'Maghreb', isha: 'Icha' }, iftar: 'Iftar', official: 'Heures officielles', calculated: 'Heures calculées, à quelques minutes près',
      gross: 'Brut par mois', year: 'Année', family: 'Chef de famille pour l’impôt ?', yes: 'Oui', no: 'Non', children: 'Enfants de moins de 20 ans (chef de famille seulement)', net: 'net par mois', social: 'Sécurité sociale (CNSS)', tax: 'Impôt sur le revenu', solidarity: 'Contribution de solidarité',
      holiday: 'Ce jour est férié.', noHoliday: 'Ce jour n’est pas férié.', expected: 'prévu', days: 'jours', ramadan: 'Ramadan',
      procedure: 'Papier', papers: procedureNames('fr'), fee: 'Prix', time: 'Délai', where: 'Où', abroad: 'Si vous vivez à l’étranger', online: 'En ligne', unknown: 'Pas de chiffre officiel trouvé', lastRead: 'Dernière lecture des pages officielles :',
      fuel: 'Carburant', litres: 'Litres', perLitre: 'Le litre', gas: 'Bouteille de gaz, 13 kg', confirmed: 'Dernière confirmation officielle :', fuels: { unleaded: 'Essence sans plomb', diesel_sans_soufre: 'Gasoil sans soufre', diesel_ordinaire: 'Gasoil ordinaire' },
      search: 'Ville, quartier ou code', city: 'Ville', code: 'Code', codes: 'Codes postaux', areas: 'Quartiers et villages', centre: 'centre', others: 'de plus',
      governorate: 'Gouvernorat', population: 'Population', since2014: 'depuis 2014', area: 'Superficie', density: 'Densité', perKm2: 'hab. par km²', phone: 'Les fixes commencent par', neighbours: 'À côté de', region: 'Région', map: 'Carte', noCode: 'Pas de code postal dans notre liste', distanceTo: 'Distance jusqu’à (facultatif)', straight: 'à vol d’oiseau, la route est plus longue', nearest: 'Villes les plus proches', imadas: 'Secteurs',
      winds: { 'north': 'vers le nord', 'north-east': 'vers le nord-est', 'east': 'vers l’est', 'south-east': 'vers le sud-est', 'south': 'vers le sud', 'south-west': 'vers le sud-ouest', 'west': 'vers l’ouest', 'north-west': 'vers le nord-ouest' },
      regions: { 'Greater Tunis': 'Grand Tunis', 'North East': 'Nord-Est', 'North West': 'Nord-Ouest', 'Centre East': 'Centre-Est', 'Centre West': 'Centre-Ouest', 'South East': 'Sud-Est', 'South West': 'Sud-Ouest' },
    },
    tools: {
      title: 'Ce que votre IA peut chercher', intro: 'Dix-sept recherches. Chacune dit d’où viennent ses informations et ce qu’elle ne sait pas.',
      list: {
        day: {
          name: 'Ma journée', short: 'Une question le matin : météo, prières, jours fériés et dates à venir.',
          status: 'prévision', covers: 'Toute ville, aujourd’hui et 6 jours après',
          about: 'Donne votre journée en une réponse : la météo, les heures de prière avec la prochaine, si c’est un jour férié, et les fêtes des 30 prochains jours. Si vous avez une voiture, il compte aussi les jours avant la vignette et la visite technique.',
          source: 'Open-Meteo, INM et Thniya', kind: 'Prévision météo, heures de prière officielles pour 31 villes, calendrier 2026 et 2027',
          limits: ['Il ne voit pas si votre vignette est payée, ni quand vos factures sont dues. Rien sur vous n’est enregistré.', 'La date de la vignette vaut pour une voiture particulière. Une société, une voiture en leasing et une moto ont d’autres dates.', 'Si le service météo ne répond pas, le reste arrive quand même et la réponse le dit.', 'Les dates religieuses suivent la lune et peuvent bouger d’un jour.'],
          inputs: [['place', 'La ville où vous êtes, en lettres latines, arabes ou en arabizi'], ['date', 'Aujourd’hui par défaut, jusqu’à 6 jours après'], ['plate', 'even (pair) ou odd (impair) : le numéro après تونس. Ajoute le dernier jour de la vignette'], ['first_registered', 'Date sur la carte grise. Ajoute la prochaine visite technique'], ['last_inspection', 'Date de la dernière visite technique, pour une date plus exacte']],
          asks: ['Résume-moi ma journée à Tunis.', 'sbe7 el khir, chnowa fama lyoum fi Sfax?'],
        },
        prayer: {
          name: 'Heures de prière', short: 'Les cinq prières, donc l’iftar, pour toute ville et tout jour.',
          status: 'publié', covers: '31 villes officielles, calcul ailleurs',
          about: 'Donne les cinq heures de prière d’une ville de Tunisie, pour n’importe quel jour. Pendant le Ramadan, le maghreb est l’iftar et le fajr commence le jeûne.',
          source: 'Institut National de la Météorologie', kind: 'Heures officielles pour 31 villes, calculées ailleurs',
          limits: ['Pour les autres villes, ou si l’institut ne répond pas, les heures sont calculées et la réponse le dit. L’écart peut être de quelques minutes.', 'Pour l’iftar, attendez l’appel à la prière.'],
          inputs: [['place', 'Une ville, en lettres latines, en arabe ou en arabizi'], ['date', 'Le jour. Aujourd’hui par défaut']],
          asks: ['À quelle heure est le maghreb aujourd’hui à Nabeul ?', 'wa9tech el fajr ghodwa fi tounes?'],
        },
        salary: {
          name: 'Salaire net', short: 'Du brut au net, avec les règles de 2026 et 2027. Aussi le SMIG.',
          status: 'calculé', covers: 'Secteur privé, 2026 et 2027',
          about: 'Calcule le net à partir d’un salaire brut du secteur privé : CNSS, impôt sur le revenu et contribution sociale de solidarité, avec les déductions familiales.',
          source: 'Code de l’IRPP, lois de finances et décret 2026-67', kind: 'Calculé à partir des règles publiées',
          limits: ['C’est une estimation, sans les indemnités exonérées, l’assurance d’entreprise, les crédits ni les autres déductions personnelles.', 'Salariés du privé seulement : les fonctionnaires cotisent à d’autres taux.', 'Le calcul part du brut, pas du net.'],
          inputs: [['gross_monthly', 'Le salaire brut mensuel en dinars. Le SMIG par défaut'], ['head_of_family', 'Si la personne est chef de famille pour l’impôt. Non par défaut'], ['children', 'Enfants de moins de 20 ans. 0 par défaut'], ['students', 'Enfants de moins de 25 ans, étudiants non boursiers'], ['disabled_children', 'Enfants handicapés, sans limite d’âge'], ['payments_per_year', 'Le nombre de paies par an, de 12 à 16. 12 par défaut'], ['year', '2026 ou 2027. L’année en cours par défaut']],
          asks: ['1 800 dinars brut, marié avec deux enfants, ça fait combien en net ?', '9addech el smig fi 2027?'],
        },
        holidays: {
          name: 'Jours fériés', short: 'Est-ce férié ? Quel est le prochain ? Le Ramadan et les deux Aïds.',
          status: 'calendrier', covers: '2026 et 2027',
          about: 'Dit si un jour est férié et quels sont les suivants, avec les dates prévues du Ramadan.',
          source: 'Décret 2021-223, dates de Thniya', kind: 'Calendrier 2026 et 2027',
          limits: ['Les dates religieuses suivent la lune : elles peuvent changer d’un jour jusqu’à l’annonce officielle.', 'Ce sont les jours chômés de l’administration. Dans le privé, tous ne sont pas chômés ou payés.'],
          inputs: [['date', 'Le jour à vérifier, ou à partir duquel chercher. Aujourd’hui par défaut'], ['limit', 'Le nombre de jours fériés, de 1 à 20. 4 par défaut']],
          asks: ['Le 9 avril est-il férié ?', 'wa9tech el 3id sghir el 3am ejjey?'],
        },
        bills: {
          name: 'Factures STEG et SONEDE', short: 'Le montant attendu de votre facture, et comment payer moins.',
          status: 'estimation', covers: 'Logements : électricité, gaz de ville, eau',
          about: 'Estime votre facture d’électricité, de gaz ou d’eau d’après votre consommation, ligne par ligne avec les taxes. En Tunisie, dépasser une limite d’une seule unité augmente le prix de toute la consommation. L’outil dit donc aussi quelle limite ne pas dépasser, et ce que vous y gagnez.',
          source: 'STEG et SONEDE', kind: 'Prix publiés : électricité et gaz depuis mai 2022, eau depuis mars 2024',
          limits: ['C’est une estimation. Elle ne compte ni arriérés, ni frais ponctuels, ni corrections de factures estimées.', 'Le site de la STEG refuse notre connexion. Nous avons lu ses prix par un moteur de recherche et les avons comparés à la presse.', 'Pour l’eau, notre calcul retrouve un exemple du rapport de la SONEDE. Ce rapport, de 2023, est la dernière source trouvée pour la redevance fixe.', 'Au-delà de 100 m³ d’eau en 3 mois, l’assainissement manque, faute de source. La réponse le dit.', 'La redevance fixe du compteur de gaz manque aussi. Elle est faible.', 'Logements seulement, ni commerces ni agriculture.'],
          inputs: [['kind', 'electricity (électricité), gas (gaz de ville, pas la bouteille) ou water (eau)'], ['used', 'La consommation de la facture, en kWh ou en m³'], ['months', 'Sur combien de mois. En général 2 pour la STEG et 3 pour la SONEDE'], ['kva', 'Électricité : la puissance du contrat, sur la facture. 3 si absent'], ['sewers', 'Eau : false si le logement n’est pas raccordé aux égouts']],
          asks: ['Combien pour 420 kWh sur deux mois ?', '3lech fatourt el ma ghalya?'],
        },
        car: {
          name: 'Frais de voiture', short: 'Vignette, assurance de base et visite technique : combien et quand.',
          status: 'calculé', covers: 'Voitures et motos, particuliers et sociétés',
          about: 'Donne le prix de la vignette de votre voiture ou de votre moto, et le dernier jour pour la payer. Le prix dépend de la puissance fiscale inscrite sur la carte grise et du carburant. La date dépend de votre numéro de plaque, pair ou impair. Il donne aussi le prix de l’assurance obligatoire. L’État fixe ce prix, qui est donc le même chez tous les assureurs. Il dépend de la puissance fiscale et de vos accidents : une première assurance coûte le double du prix normal. Avec la date de première mise en circulation, il donne aussi votre prochaine visite technique, et ce que paie un acheteur pour la mettre à son nom.',
          source: 'Ministère des Finances et autorité des assurances (CGA)', kind: 'Vignette et visite technique : règles de 2026. Assurance : tarif de 2017, le dernier trouvé',
          limits: ['La date de visite technique suppose que les précédentes ont été faites à temps. Seule compte la date de votre dernier certificat.', 'Le site de l’ATTT refuse notre connexion. Nous avons lu son prix par un moteur de recherche, et les droits officiels donnent le même total.', 'L’assurance est la seule partie obligatoire, pour les dommages causés aux autres. Le vol, l’incendie, les glaces ou le tous risques coûtent en plus, et chaque assureur fixe ces prix.', 'Le prix de l’assurance vaut pour un usage personnel, pas pour les sociétés, taxis, voitures de location ou transports de marchandises.', 'Nous n’avons trouvé aucun changement dans la loi de finances 2027, mais il n’y a pas encore de barème officiel 2027.', 'Les pénalités de retard ne sont pas calculées.', 'Le prix vaut pour une année entière. Une voiture neuve ne paie que les mois restants.', 'Une voiture de sport paie le prix le plus haut, quelle que soit sa puissance.', 'L’outil ne voit ni vos paiements ni vos amendes.'],
          inputs: [['cv', 'Puissance fiscale, sur la carte grise. Nécessaire pour une voiture'], ['fuel', 'petrol (essence), diesel, lpg (GPL) ou electric. Une hybride compte selon son moteur thermique'], ['plate', 'even (pair) ou odd (impair) : le numéro après تونس. Les deux dates si absent'], ['motorcycle', 'À la place de cv : under_50cc, scooter_50_to_125cc, other_50_to_125cc ou over_125cc'], ['bonus_class', 'Classe de bonus-malus, de 1 à 11, sur le contrat. Montre 1, 4 et 8 si absente'], ['first_registered', 'Date de première mise en circulation, sur la carte grise. Donne la prochaine visite technique'], ['last_inspection', 'Date de la dernière visite technique, pour une date plus exacte'], ['company', 'true si le véhicule appartient à une société'], ['leasing', 'true pour une voiture en leasing ou de location']],
          asks: ['Combien coûte l’assurance au tiers d’une 5 CV pour un nouveau conducteur ?', '9addech el vignette mta3 karhba 5 chevaux mazout?'],
        },
        paperwork: {
          name: 'Papiers', short: 'Les pièces à fournir, le prix et le lieu, pour 13 papiers courants.',
          status: 'publié', covers: 'CIN, passeport, B3, carte grise…',
          about: 'Liste les pièces à fournir pour un papier officiel, avec le prix, le lieu et le délai. Il couvre la carte d’identité, le passeport, le B3, les attestations de résidence et de perte, le renouvellement du permis, l’extrait de naissance en ligne et la carte grise d’une voiture d’occasion.',
          source: 'Ministères de l’Intérieur et du Transport', kind: 'Pages des ministères, avec les prix des textes fiscaux de 2026',
          limits: ['Les listes du ministère de l’Intérieur datent de 2016. Un bureau peut demander d’autres pièces : vérifiez avant d’y aller.', 'La carte d’identité et le passeport biométriques sont annoncés. À leur lancement, les listes peuvent changer.', 'Nous n’avons pas trouvé de prix officiel pour le permis ni pour l’extrait de naissance, et la réponse le dit.', 'Pour une voiture d’occasion, nous n’avons trouvé ni règle ni prix officiels pour la légalisation des signatures du contrat. Demandez à l’ATTT.', 'Ces 13 papiers seulement. Pour un autre, l’IA doit dire qu’elle ne sait pas.'],
          inputs: [['procedure', 'Le papier : passport, passport_lost, id_card_renewal, police_record, used_car, etc.'], ['language', 'La langue de la réponse : en, fr ou ar. Anglais par défaut']],
          asks: ['Comment mettre une voiture d’occasion à mon nom ?', 'chnowa lazemni bech njadded el passeport?'],
        },
        metro: {
          name: 'Métro, TGM et bus', short: 'Quelle ligne prendre dans le Grand Tunis, avec le premier et le dernier départ.',
          status: 'horaires', covers: '219 lignes, hiver 2026-2027',
          about: 'Dit quel métro, TGM ou bus relie deux arrêts du Grand Tunis, et où changer. Donne le premier et le dernier départ dans chaque sens, et la fréquence aux heures de pointe.',
          source: 'TRANSTU', kind: 'Affiches de l’hiver 2026-2027, recopiées à la main. Arrêts tirés des données ouvertes de la TRANSTU, via Thniya',
          limits: ['Pas d’heure exacte pour chaque départ : personne ne la publie. Le premier et le dernier départ sont ceux du bout de la ligne, pas de votre arrêt.', 'La fréquence vaut aux heures de pointe seulement. L’attente est plus longue le reste du temps, le dimanche et les jours fériés.', 'Les listes d’arrêts de bus datent surtout d’avant septembre 2023 : un trajet a pu changer. 41 lignes de bus n’ont aucune liste.', 'Ces horaires d’hiver ne valent ni pendant le Ramadan ni en été. La réponse vous prévient.', 'Ni retards, ni coupures, ni bus des sociétés privées.'],
          inputs: [['from', 'Arrêt, station ou quartier de départ'], ['to', 'Arrivée. Toutes les lignes du premier arrêt si absent'], ['line', 'Une ligne au lieu de deux arrêts : TGM, metro 4 ou 20B']],
          asks: ['À quelle heure est le dernier TGM pour La Marsa ?', 'kifech nemchi mel Bardo lel Marsa?', 'Quel bus va à Gammarth ?'],
        },
        coaches: {
          name: 'Cars interurbains', short: 'Cars SNTRI entre les villes : prochains départs, durée et prix.',
          status: 'horaires', covers: '168 départs par jour, 260 arrêts',
          about: 'Trouve les prochains cars directs de la SNTRI, la société nationale, entre deux villes. Donne les heures, la durée du trajet et le prix approximatif du billet.',
          source: 'SNTRI', kind: 'Horaires du site de la SNTRI, lus le 28 décembre 2026',
          limits: ['Ni retards, ni suppressions. La SNTRI peut changer ses horaires à tout moment.', 'Le prix est calculé d’après la distance. Il tombe à 100 millimes près sur les 41 prix que nous avons vérifiés.', 'Cars directs seulement : il ne calcule pas de correspondance.', 'SNTRI seulement. Les sociétés régionales, comme la Soretras ou la STS, n’y sont pas.', 'La SNTRI ne dit pas quels jours circule un car. Cinq lignes sautent un jour, d’après ses données ouvertes. Nous comptons les autres comme quotidiennes.', 'Quelques heures du site de la SNTRI se contredisent. Nous avons retiré ces arrêts, et deux trajets de retour.'],
          inputs: [['from', 'Ville de départ'], ['to', 'Ville d’arrivée'], ['date', 'Jour du voyage. Aujourd’hui si absent'], ['after', 'Départ au plus tôt, au format HH:MM'], ['limit', 'Combien de cars, de 1 à 20. 5 si absent']],
          asks: ['Quel car pour Tozeur ce soir ?', 'wa9tech el kar men tounes l jerba?', 'C’est combien le car de Sousse à Sfax ?'],
        },
        louage: {
          name: 'Prix des louages', short: 'Le prix d’une place entre deux villes, et où vont les louages depuis la vôtre.',
          status: 'estimation', covers: '1 410 lignes, 395 lieux',
          about: 'Donne le prix d’un louage entre deux villes : le prix officiel de 2020 et notre estimation pour aujourd’hui. Liste aussi les lignes au départ d’une ville, et trouve où changer quand il n’y a pas de ligne directe.',
          source: 'Ministère du Transport', kind: 'Listes officielles du 15 février 2020, avec notre estimation pour aujourd’hui',
          limits: ['Seul le prix de 2020 est officiel. Les prix ont augmenté en décembre 2022, mais nous n’avons pas trouvé de nouvelle liste. Nous ajoutons 15 %, ce qui tombe à 50 millimes près sur six prix publiés à Sfax à l’époque.', 'Une autre hausse a été discutée en 2026. Nous n’avons pas pu la confirmer : le vrai prix peut être plus élevé.', 'Le péage de l’autoroute n’est pas compris. Un bagage de plus de 10 kg coûte 1 dinar de plus, et une voiture climatisée peut coûter plus cher.', 'Pas d’heures de départ : un louage part quand il est plein. Nous ne connaissons pas non plus les stations.', 'Pour 35 lignes, les listes officielles se contredisent. Nous montrons les deux prix.', 'Zaghouan n’a pas de liste : ses lignes locales manquent.'],
          inputs: [['from', 'La ville de départ, dans l’orthographe que vous voulez'], ['to', 'La ville d’arrivée. Toutes les lignes au départ de la première par défaut']],
          asks: ['C’est combien le louage de Tunis au Kef ?', '9addech louage sousse djerba?', 'Où peut-on aller en louage depuis Béja ?'],
        },
        places: {
          name: 'Villes et codes postaux', short: 'Population, superficie, voisins et codes postaux de chaque ville.',
          status: 'publié', covers: '24 gouvernorats, 278 villes',
          about: 'Donne les informations sur un gouvernorat ou une ville : le nombre d’habitants, la superficie, la région, les voisins, l’indicatif téléphonique, l’emplacement et les codes postaux. Trouve aussi le code postal d’un quartier ou d’un village, et dit où se trouve un code.',
          source: 'Recensement de l’INS, OpenStreetMap et TuniPost', kind: 'Recensement de 2024, superficies de la carte et liste indépendante de codes postaux de 2015',
          limits: ['Les codes postaux ne viennent pas de la Poste tunisienne. Il manque des bureaux et des quartiers récents : vérifiez auprès de la poste si c’est important.', 'Une ville a souvent plusieurs codes postaux. Le bon est celui du quartier.', 'Les superficies sont mesurées sur la carte. Les chiffres officiels peuvent différer un peu, et davantage pour Tunis, avec ses lacs.', 'Les gouvernorats, les villes et les 2 083 secteurs officiels (imadas) marchent aussi en arabe. Les autres quartiers sont en lettres latines seulement.', 'Les distances sont à vol d’oiseau. La route est plus longue. Si la carte ne situe pas une ville, nous prenons le milieu de sa zone.', 'Une vingtaine de villes ont été créées après 2015 : une partie de leurs quartiers reste classée dans la ville voisine.'],
          inputs: [['search', 'Un gouvernorat, une ville, un quartier ou un code postal à 4 chiffres. Tunisie compare les 24 gouvernorats'], ['governorate', 'Chercher dans ce gouvernorat seulement. Toute la Tunisie par défaut'], ['to', 'Un deuxième lieu, pour avoir la distance entre les deux. Ajoutez son gouvernorat après une virgule si le nom est courant']],
          asks: ['chnowa el code postal mta3 hammamet?', '9addech bin sousse w sfax?', 'Quel gouvernorat a le plus grandi depuis 2014 ?'],
        },
        fuel: {
          name: 'Carburants', short: 'Essence, gasoil et bouteille de gaz. Le prix d’un plein.',
          status: 'publié', covers: 'Prix depuis le 24 novembre 2022',
          about: 'Donne le prix réglementé de l’essence, du gasoil et de la bouteille de gaz. Il calcule aussi le coût d’un nombre de litres, ou les litres pour un montant.',
          source: 'Ministère de l’Industrie, des Mines et de l’Énergie', kind: 'Bulletin officiel à fin juillet 2026',
          limits: ['Pas en temps réel. Si l’État change les prix, ils restent faux ici jusqu’à notre mise à jour. Chaque réponse dit quand ils ont été confirmés.', 'Les carburants premium ne sont pas couverts.'],
          inputs: [['fuel', 'unleaded, diesel_sans_soufre ou diesel_ordinaire. Les trois par défaut'], ['litres', 'Donne le coût de ce nombre de litres'], ['dinars', 'Donne les litres pour ce montant']],
          asks: ['Combien coûte un plein de 45 litres de gasoil ?', 'b9addech dabbouzet el gaz?'],
        },
        rates: {
          name: 'Cours du dinar', short: 'Entre le dinar et 20 devises, aujourd’hui ou à une date passée.',
          status: 'publié', covers: 'Jours ouvrés, depuis 2004',
          about: 'Convertit entre le dinar tunisien et une devise, au cours de référence de la Banque Centrale de Tunisie. Les cours remontent au 23 décembre 2004, ou plus tard pour certaines devises.',
          source: 'Banque Centrale de Tunisie, via Frankfurter', kind: 'Publié les jours ouvrés',
          limits: ['C’est un cours de référence entre banques. Les banques et bureaux de change fixent le leur, parfois avec des frais.', 'Si aucun cours n’a été publié ce jour-là, vous recevez le précédent, avec sa date.'],
          inputs: [['currency', 'La devise étrangère, comme EUR ou USD'], ['amount', 'Le montant à convertir. 1 par défaut'], ['direction', 'to_tnd : le montant est en devise. from_tnd : le montant est en dinars'], ['date', 'Un jour passé. Le dernier cours par défaut']],
          asks: ['J’ai 250 dollars, ça fait combien en dinars ?', '9addech kan el euro nhar 14 janvier 2011?'],
        },
        weather: {
          name: 'Météo', short: 'Maintenant et jusqu’à 7 jours, pour toute ville de Tunisie.',
          status: 'prévision', covers: 'Toute la Tunisie, 7 jours',
          about: 'Donne le temps actuel et les prévisions pour une ville de Tunisie : température, pluie et vent. Il connaît les orthographes courantes de 31 villes et cherche les autres.',
          source: 'Open-Meteo.com', kind: 'Prévision, mise à jour dans la journée',
          limits: ['Les chiffres viennent de modèles météo, y compris le temps actuel. Pour les alertes officielles, voir meteo.tn.', 'Uniquement les villes de Tunisie.'],
          inputs: [['place', 'Une ville, en lettres latines, en arabe ou en arabizi'], ['days', 'Le nombre de jours, de 1 à 7, à partir d’aujourd’hui. 3 par défaut']],
          asks: ['Je prends un parapluie demain à Béja ?', 'famma ri7 lyoum fi 9libya?'],
        },
        trip: {
          name: 'Trajet', short: 'Train, car et louage côte à côte : prochains départs, durée et prix.',
          status: 'horaires', covers: 'Trajets directs entre villes tunisiennes',
          about: 'Compare le train, le car SNTRI et le louage pour un trajet, et dit lequel est le moins cher et quel départ a le trajet le plus court. S’il ne reste rien ce jour-là, il donne le prochain jour avec un départ.',
          source: 'SNCFT, SNTRI et ministère du Transport', kind: 'Deux horaires, prix de train indicatifs, prix de car calculés selon la distance, tarifs de louage de 2020 avec une estimation pour aujourd’hui',
          limits: ['Nous connaissons le prix du train pour quatre trajets seulement : Tunis vers Sousse, Sfax et Gabès, et Sousse vers Monastir. Pour les autres, il dit que le prix est inconnu.', 'Un louage part une fois plein : il a un prix, mais pas d’heure.', 'Les bus régionaux, les trajets avec un changement de train et la voiture ne sont pas comparés.', 'Les retards, les annulations et les horaires du ramadan ne sont pas compris.'],
          inputs: [['from', 'La ville de départ, en lettres latines, arabes ou en arabizi'], ['to', 'La ville d’arrivée'], ['date', 'Aujourd’hui par défaut'], ['after', 'Départ au plus tôt, HH:MM. Maintenant par défaut, ou 05:00 pour un autre jour']],
          asks: ['Quel est le plus rapide pour aller à Gabès depuis Tunis ?', 'kifech nemchi men sfax l tounes ghodwa?'],
        },
        pharmacy: {
          name: 'Pharmacies', short: 'Les pharmacies ouvertes en ce moment près de vous, avec le téléphone et la carte.',
          status: 'en direct', covers: 'Les 24 gouvernorats, en ce moment',
          about: 'Donne les pharmacies indiquées ouvertes en ce moment, la plus proche d’abord : pharmacies de nuit, de garde le samedi après-midi, le dimanche et les jours fériés, ou de jour. Il lit le site au moment de votre question : pas de vieille liste.',
          source: 'pharmaciedegarde.tn', kind: 'Un annuaire privé qui vérifie plusieurs fois par jour quelles pharmacies sont ouvertes',
          limits: ['Appelez avant d’y aller. Ce n’est pas la liste officielle, et une pharmacie peut fermer ou échanger sa garde.', 'En cas d’urgence, appelez le 190 ou allez à l’hôpital.', 'Il répond pour maintenant, pas pour ce soir ni demain.', 'Si le site ne répond pas, si son dernier relevé a plus d’un jour ou si sa liste ne correspond pas à l’heure, il ne nomme aucune pharmacie.', 'Les distances sont en ligne droite depuis le centre de la ville.'],
          inputs: [['place', 'La ville ou le quartier où vous êtes, en lettres latines, arabes ou en arabizi'], ['limit', 'Nombre de pharmacies, 5 par défaut']],
          asks: ['Quelle pharmacie de garde est ouverte à Tunis ?', 'win famma pharmacie de nuit fi Sfax?'],
        },
        trains: {
          name: 'Trains', short: 'Trains SNCFT directs : grandes lignes, banlieue de Tunis et métro du Sahel.',
          status: 'horaires', covers: 'Jusqu’au 30 juin 2027',
          about: 'Trouve les prochains trains directs entre deux gares. Il connaît les services de semaine, de week-end et de jour férié.',
          source: 'Horaires SNCFT, transcrits par Thniya', kind: 'Horaires imprimés, valables jusqu’au 30 juin 2027',
          limits: ['Ni retards, ni suppressions, ni tarifs.', 'Trains directs seulement : il ne calcule pas de correspondance.', 'Trains SNCFT seulement. Le métro, le TGM, les bus et les louages ont leurs propres recherches.', 'Il n’y a pas d’horaires de Ramadan. À ces dates, la réponse vous prévient.'],
          inputs: [['from', 'Ville ou gare de départ'], ['to', 'Ville ou gare d’arrivée'], ['date', 'Jour du trajet. Aujourd’hui par défaut'], ['after', 'Départ au plus tôt, au format HH:MM'], ['limit', 'Le nombre de trains, de 1 à 20. 5 par défaut']],
          asks: ['Il y a un train de Tunis à Sfax aujourd’hui après 17 h ?', 'nhar la7ad famma trainet men tounes l benzart?'],
        },
      },
    },
    derja: {
      title: 'L’IA comprend-elle la derja ?', intro: 'Nous la testons. Les mêmes 32 questions sont posées sous cinq formes : toute différence de score vient donc de la langue.',
      forms: { arabizi: 'Derja, arabizi', derja: 'Derja, lettres arabes', msa: 'Arabe standard', fr: 'Français', en: 'Anglais' },
      trap: 'En derja, سحابة est un parapluie. En arabe standard, c’est un nuage.',
      traps: [['rate-melyoun', '« Melyoun » compte en millimes. C’est 1 000 dinars, pas un million.'], ['none-lamb-price', 'Aucune recherche ne couvre le prix de la viande. Il faut le dire, et ne rien appeler.']],
      status: 'Les questions sont prêtes. Aucun modèle d’IA n’a encore été noté.', link: 'Voir les 32 questions',
    },
    faq: {
      title: 'Questions',
      list: [
        ['Est-ce gratuit ?', 'Oui. Il n’y a ni compte ni clé. Votre application IA peut avoir son propre prix.'],
        ['Les listes de papiers sont-elles à jour ?', 'Les prix viennent de la loi de 2026. Les listes de pièces sont celles des ministères, mais certaines pages sont anciennes. Vérifiez auprès du bureau avant d’y aller.'],
        ['Le salaire net est-il exact ?', 'C’est une estimation à partir des règles publiées. Votre entreprise peut ajouter des indemnités ou une assurance qui le changent.'],
        ['Les horaires des trains sont-ils en temps réel ?', 'Non. Ils viennent des horaires imprimés. Les retards de la SNCFT n’y sont pas.'],
        ['Pourquoi ma banque donne-t-elle un autre cours ?', 'Il s’agit du cours de référence entre banques. Une banque ou un bureau de change fixe le sien et peut ajouter des frais.'],
        ['Sait-il quand passe mon bus ?', 'Pas à la minute. La TRANSTU publie le premier et le dernier départ et l’attente aux heures de pointe : c’est ce que vous obtenez.'],
        ['Que voyez-vous de ma conversation ?', 'Seulement ce que votre IA envoie à une recherche, comme une ville ou un montant. Nous n’en gardons aucune base de données. Notre hébergeur, Cloudflare, garde des journaux techniques pendant une courte durée.'],
        ['Est-ce un service officiel ?', 'Non. C’est un projet indépendant à code ouvert, sans lien avec l’État, la banque centrale ou la SNCFT.'],
      ],
    },
    docs: {
      start: 'Commencer', onPage: 'Sur cette page',
      title: 'Installer TunisiaData', intro: 'Il vous faut une application IA qui accepte les serveurs MCP distants. MCP est le standard qui permet aux applications IA d’utiliser des outils extérieurs.',
      check: 'Vérifier que ça marche', checkText: 'Ouvrez une nouvelle discussion et posez cette question. La réponse doit citer la Banque Centrale de Tunisie.',
      trouble: 'Si ça ne marche pas', troubleText: 'Ouvrez d’abord une nouvelle discussion, car la plupart des applications chargent les outils à ce moment-là. Si une source est en panne, la réponse le dit. Ajouter le serveur une deuxième fois n’aide pas.',
      own: 'Le lancer sur votre ordinateur', ownText: 'Vous pouvez aussi faire tourner tout le serveur vous-même. Les étapes sont sur GitHub.', learn: 'Voir comment ça marche', learnText: 'Vous découvrez MCP ? Le guide, en anglais, suit une question à travers le code, avec des exercices.', repo: 'Ouvrir le dépôt', guide: 'Lire le guide',
      asks: 'Vous pouvez demander', inputs: 'Paramètres', input: 'Paramètre', meaning: 'Signification', needed: 'Requis ?', optional: 'facultatif', required: 'requis', example: 'Exemple', exampleText: 'Un appel réel et sa réponse, enregistrés en décembre 2026.', compare: 'Les 24 gouvernorats', compareText: 'Du plus peuplé au moins peuplé, au recensement de novembre 2024.', people: 'habitants', allCodes: 'Toutes les villes et tous les codes postaux', allCodesText: 'Chaque gouvernorat, puis chaque ville (délégation), puis ses codes postaux et les lieux desservis. Ouvrez un gouvernorat pour voir ses villes. Le code en gras est celui du centre-ville, quand il y en a un clair.', allFares: 'Toutes les lignes et tous les prix', allFaresText: 'Les listes officielles, gouvernorat par gouvernorat, en dinars par place. Le premier chiffre est le prix officiel de 2020, le deuxième notre estimation pour aujourd’hui. Le prix est le même dans les deux sens. Zaghouan n’a pas de liste : cherchez ses lignes dans les autres.', allLines: 'Toutes les lignes', allLinesText: 'Toutes les lignes des affiches de l’hiver 2026-2027, avec le premier et le dernier départ dans chaque sens et l’attente aux heures de pointe. Ouvrez une station pour voir les lignes qui en partent. Les listes d’arrêts de bus datent surtout d’avant septembre 2023.', startUnknown: 'Autres lignes', noStops: 'Pas de liste d’arrêts publiée.', allCoaches: 'Tous les cars', allCoachesText: 'Tous les départs SNTRI que nous avons, selon la ville de départ. La troisième colonne donne l’heure au dernier arrêt.', list: 'Liste officielle (PDF, en arabe)', lines: 'lignes', source: 'Source', limits: 'Limites', setup: 'Installer',
    },
    footer: { independent: 'Projet indépendant. Les questions partent vers les fournisseurs de données : n’y mettez rien de privé.', project: 'Projet', use: 'Utiliser', data: 'Données', code: 'Code sur GitHub', issues: 'Problèmes', questions: 'Questions de test', guide: 'Comment ça marche', licence: 'Licence MIT. Les données des transports et des villes sont sous ODbL.', made: 'Fait pour la Tunisie', unofficial: 'Sans lien avec l’État tunisien.', home: 'Accueil' },
    missing: { title: 'Cette page n’existe pas', text: 'L’adresse est peut-être mal écrite, ou la page a changé de place.' },
    sky: {
      'clear sky': 'ciel dégagé', 'mainly clear': 'plutôt dégagé', 'partly cloudy': 'partiellement nuageux', overcast: 'couvert', fog: 'brouillard', 'freezing fog': 'brouillard givrant',
      'light drizzle': 'bruine légère', drizzle: 'bruine', 'heavy drizzle': 'forte bruine', 'light freezing drizzle': 'légère bruine verglaçante', 'freezing drizzle': 'bruine verglaçante',
      'light rain': 'pluie légère', rain: 'pluie', 'heavy rain': 'forte pluie', 'light freezing rain': 'légère pluie verglaçante', 'freezing rain': 'pluie verglaçante',
      'light snow': 'neige légère', snow: 'neige', 'heavy snow': 'forte neige', 'snow grains': 'neige en grains', 'light showers': 'averses légères', showers: 'averses', 'violent showers': 'violentes averses',
      'light snow showers': 'légères averses de neige', 'snow showers': 'averses de neige', thunderstorm: 'orage', 'thunderstorm with hail': 'orage avec grêle', 'thunderstorm with heavy hail': 'orage avec forte grêle',
    },
  },

  ar: {
    title: 'TunisiaData: الحياة اليومية في تونس لمساعدك الذكي',
    description: 'القطارات والمترو والحافلات ومواقيت الصلاة والأجر الصافي والطقس والعطل الرسمية وأسعار الدينار والمحروقات والفواتير ومصاريف السيارة والوثائق الإدارية والمدن والترقيم البريدي لكل مساعد ذكي يدعم MCP. اسأل بالدارجة أو العربية أو الفرنسية أو الإنجليزية. مجاني ودون حساب.',
    skip: 'انتقل إلى المحتوى',
    menu: 'القائمة',
    theme: 'التبديل بين الفاتح والداكن',
    nav: { setup: 'التركيب', demo: 'تجربة', tools: 'الخدمات', docs: 'الدليل' },
    h1: ['الحياة اليومية في تونس لمساعدك الذكي.', 'اسأله بالدارجة.'],
    intro: 'القطارات والمترو والحافلات وأسعار اللواج ومواقيت الصلاة والأجر الصافي والطقس والعطل الرسمية وأسعار الدينار والمحروقات والفواتير ومصاريف السيارة والوثائق الإدارية والمدن والترقيم البريدي، بالدارجة أو العربية أو الفرنسية أو الإنجليزية. كل إجابة تذكر مصدرها وحدودها.',
    facts: ['للقراءة فقط', 'دون حساب أو مفتاح', 'مجاني', 'MIT، مفتوح المصدر'],
    metrics: { lookups: 'خدمات جاهزة', stations: 'محطة قطار', currencies: 'عملة' },
    setup: {
      pick: 'اختر تطبيقك', change: 'تغيير', coding: 'مساعدو البرمجة', chat: 'تطبيقات المحادثة', copy: 'نسخ', copyPrompt: 'نسخ النص', copied: 'تم النسخ', paste: 'ألصقه الآن في مساعدك.', selected: 'تم التحديد', select: 'انسخه الآن من جهازك.',
      guide: 'الدليل الرسمي', tested: 'تم اختبار الاتصال', untested: 'لم يُختبر بعد', prompt: 'نص التركيب', hand: 'التركيب يدويًا', address: 'عنوان الخادم', ask: 'بعد الاتصال، اسأل:', question: 'قداش اليورو اليوم؟',
      steps: {
        claude: 'في Claude، افتح الموصلات (Connectors)، واختر إضافة موصل مخصص، ثم ألصق هذا العنوان.',
        chatgpt: 'في ChatGPT على الويب، افتح الإضافات (Plugins)، واختر إضافة خادم MCP مخصص، ثم ألصق هذا العنوان. يجب أن تسمح مساحة عملك بذلك.',
        command: 'نفّذ هذا الأمر في الطرفية.',
        vscode: 'افتح لوحة الأوامر، واختر MCP: Add Server ثم HTTP، ثم ألصق هذا العنوان.',
        cursor: 'أضف هذا إلى ‎~/.cursor/mcp.json. إن كانت لديك خوادم أخرى فيه، فأضف المدخل الداخلي فقط.',
        other: 'أضف هذا العنوان كخادم MCP بعيد. يستعمل Streamable HTTP ولا يحتاج إلى مفتاح.',
      },
      other: 'تطبيق آخر',
    },
    demo: {
      title: 'أسئلة تونسية وإجاباتها', intro: 'ابدأ بمثال محفوظ، أو تحقق من المصدر الآن. يمكنك تغيير السؤال وكتابة المدن كما تشاء: صفاقس أو Sfax أو sfa9es.', edit: 'غيّر السؤال',
      amount: 'المبلغ', currency: 'العملة', direction: 'التحويل', toTnd: 'إلى الدينار', fromTnd: 'من الدينار', place: 'المدينة', from: 'من', to: 'إلى', date: 'التاريخ',
      asks: { day: 'ماذا يهمني اليوم في {place}؟', trip: 'ما أفضل طريقة للسفر من {from} إلى {to} يوم {date}؟', pharmacy: 'أي صيدلية مفتوحة الآن في {place}؟', rates: 'كم يساوي {amount} {currency} بالدينار؟', ratesBack: 'كم يساوي {amount} دينار بعملة {currency}؟', weather: 'كيف الطقس في {place}؟', trains: 'ما القطارات من {from} إلى {to} يوم {date}؟', prayer: 'ما مواقيت الصلاة في {place} يوم {date}؟', salary: 'أجري الخام {gross_monthly} دينار. كم الصافي سنة {year}؟', salaryFamily: 'أجري الخام {gross_monthly} دينار، رئيس عائلة، عدد الأبناء: {children}. كم الصافي سنة {year}؟', holidays: 'ما العطل الرسمية بعد {date}؟', fuel: 'كم سعر {litres} لترًا؟', paperwork: 'ما المطلوب لهذه الوثيقة؟ {procedure}', places: 'معلومات عن: {search}', placesTo: 'كم المسافة بين {search} و {to}؟', louage: 'بكم اللواج من {from} إلى {to}؟', louageFrom: 'إلى أين يذهب اللواج من {from}؟', metro: 'كيف أذهب من {from} إلى {to} بالمترو أو TGM أو الحافلة؟', metroFrom: 'ما الخطوط التي تمر من {from}؟', metroLine: 'ما أوقات الخط {line}؟', car: 'كم أدفع لسيارة {cv} CV ({fuel}): معلوم الجولان والتأمين والفحص الفني؟', bills: 'كم تبلغ فاتورة {used} {unit} ({kind})؟ عدد الأشهر: {months}', coaches: 'ما الحافلات من {from} إلى {to} يوم {date}؟' },
      check: 'تحقق الآن', checking: 'جارٍ التحقق…', saved: 'مثال محفوظ', live: 'تم التحقق الآن', failed: 'تعذر التحقق حاليًا.', answered: 'أجاب الخادم:',
      notes: {
        day: 'الطقس توقعات. قد تتغير الأعياد الدينية بيوم. ولا نرى هل دفعت معلوم الجولان.',
        trip: 'أوقات دون التأخيرات. الأسعار تقريبية، وسعر اللواج تقدير منا. تأكد من المحطة.',
        pharmacy: 'اضغط على «تحقق الآن»: المثال المحفوظ قديم. اتصل قبل الذهاب. في الحالات الطارئة اتصل بالرقم 190.',
        rates: 'سعر مرجعي بين البنوك. لكل بنك أو مكتب صرف سعره الخاص.',
        weather: 'توقعات من نماذج جوية، وليست تحذيرًا رسميًا.',
        trains: 'جدول الشتاء المطبوع، دون التأخيرات. تأكد من المحطة قبل رحلة مهمة.',
        prayer: 'رسمية لـ31 مدينة، ومحسوبة لغيرها. في رمضان، انتظر الأذان.',
        salary: 'تقدير للقطاع الخاص، وقد تختلف بطاقة الخلاص. يُحسب المبلغ على خادمنا ولا يُرسل إلى أي مزوّد آخر.',
        holidays: 'أيام عطل الإدارة العمومية. قد تتغير التواريخ الدينية بيوم.',
        fuel: 'أسعار تحددها الدولة، وليست مباشرة. الأصناف الممتازة أغلى.',
        bills: 'تقدير من الأسعار المنشورة. أعلى سعر تصل إليه يُطبق على كل استهلاكك. قد تشمل الفاتورة الحقيقية متأخرات أو تصحيحات.',
        car: 'القوة الجبائية (CV) مكتوبة على البطاقة الرمادية، وهي ليست قوة المحرك. التأمين هنا هو الجزء الإجباري فقط، للاستعمال الشخصي.',
        paperwork: 'هذه قائمات الوزارات نفسها، لكن بعضها قديم. تثبّت لدى المركز قبل الذهاب. ستتغير بطاقة التعريف وجواز السفر عند بدء العمل بالنسخ البيومترية.',
        places: 'السكان حسب تعداد 2024. الترقيم البريدي من قائمة مستقلة من سنة 2015 وليست قائمة البريد التونسي، فتثبّت إن كان الأمر مهمًا.',
        louage: 'سعر اليوم تقدير منّا. القائمة الرسمية من سنة 2020، وارتفعت الأسعار بعدها. السعر الصحيح هو المعلّق في المحطة.',
        metro: 'معلقة نقل تونس الشتوية تعطي أول رحلة وآخر رحلة والانتظار في أوقات الذروة. لا أحد ينشر وقت كل رحلة. وقد تكون المحطات تغيّرت.',
        coaches: 'أوقات موقع الشركة الوطنية للنقل بين المدن، قرأناها يوم 28 ديسمبر 2026، دون التأخيرات. السعر محسوب من المسافة. تأكد من المحطة قبل سفر مهم.',
      },
      estimated: 'تقدير اليوم', fare2020: 'الرسمي، 2020', via: 'عبر', line: 'الخط', noLine: 'لا يوجد خط مباشر في القائمات الرسمية.', changeAt: 'مع تغيير في', noChange: 'ولا توجد رحلة بتغيير واحد.', moreLines: 'خطوط أخرى', mainRoad: 'الطريق الوطنية', motorway: 'الطريق السيارة', road: 'الطريق',
      first: 'أول رحلة', last: 'آخر رحلة', peak: 'في الذروة', every: 'كل {n} دقيقة', noWay: 'لم نجد طريقًا في قوائم المحطات التي لدينا. قد يوجد طريق آخر.', stops: 'محطات', noCoach: 'لا توجد حافلة مباشرة أخرى في هذا اليوم.', ticket: 'التذكرة تقريبًا', optional: 'اختياري', allStops: 'المحطات',
      openNow: { night: 'صيدليات الليل', duty: 'صيدليات الاستمرار', day: 'صيدليات النهار' }, until: 'إلى', noPhone: 'لا يوجد رقم هاتف', siteChecked: 'آخر تحقق للموقع:',
      ways: { train: 'القطار', coach: 'الحافلة', louage: 'اللواج' }, way: 'الوسيلة', about: 'تقريبًا', whenFull: 'ينطلق حين يمتلئ', cheapest: 'الأرخص', shortest: 'الأقصر مدة:', also: 'أيضًا', nightRides: 'قبل 05:00', noPrice: 'السعر غير معروف', noWays: { 'no stop': 'لا يتوقف هناك', 'no direct line': 'لا خط مباشر', 'no timetable': 'لا أوقات لهذا اليوم' },
      dayOff: 'يوم عطلة', working: 'ليس يوم عطلة رسمية', comingUp: 'قريبًا', noCar: 'بلا سيارة', late: 'متأخر', noWeather: 'لم تجب خدمة الطقس.', nextPrayer: 'القادمة',
      cv: 'القوة الجبائية (CV)', plate: 'رقم اللوحة', payBy: 'آخر أجل للدفع', plates: { even: 'زوجي', odd: 'فردي' }, carFuels: { petrol: 'بنزين', diesel: 'ديزل', lpg: 'غاز GPL', electric: 'كهربائية' },
      carLines: { circulation: 'معلوم الجولان', diesel: 'معلوم إضافي للديزل', lpg: 'معلوم إضافي للغاز' },
      vignette: 'معلوم الجولان', firstRoad: 'أول جولان', inspection: 'الفحص الفني', byBooking: 'بموعد', nextOne: 'الموعد القادم قبل', transfer: 'إن اشتريتها مستعملة', toAttt: 'البطاقة الرمادية الجديدة', olderCar: 'معلوم السيارات القديمة', identified: 'شهادة المعاينة',
      insurance: 'التأمين الإجباري في السنة', aYear: 'مع الأداءات', classes: { 1: 'أفضل سجل (القسم 1)', 4: 'عادي (القسم 4)', 8: 'أول تأمين (القسم 8)', any: 'القسم' },
      bill: 'الفاتورة', used: 'الاستهلاك (kWh أو m³)', months: 'عدد الأشهر', stayUnder: 'لا تتجاوز', toPay: 'لتدفع', billKinds: { electricity: 'كهرباء', gas: 'غاز طبيعي', water: 'ماء' },
      billLines: { energy: 'الطاقة', water: 'الماء', fixed_charge: 'المعلوم القار', vat: 'الأداء على القيمة المضافة', local_tax: 'المعلوم البلدي', energy_fund: 'صندوق الانتقال الطاقي', tv_tax: 'معلوم الإذاعة والتلفزة', sanitation: 'التطهير (ONAS)' },
      rate: 'السعر', now: 'الآن', wind: 'الرياح', rain: 'المطر', noTrain: 'لم يبق قطار مباشر في هذا اليوم.', nextTrain: 'القطار التالي:', more: 'قطارات أخرى لاحقًا في اليوم نفسه', nextDay: 'اليوم التالي', departs: 'الانطلاق', arrives: 'الوصول', duration: 'المدة', train: 'القطار',
      prayers: { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }, iftar: 'الإفطار', official: 'مواقيت رسمية', calculated: 'مواقيت محسوبة، بفارق دقائق ممكن',
      gross: 'الأجر الخام في الشهر', year: 'السنة', family: 'رئيس العائلة في نظر الجباية؟', yes: 'نعم', no: 'لا', children: 'الأبناء دون 20 سنة (لرئيس العائلة فقط)', net: 'صافٍ في الشهر', social: 'الضمان الاجتماعي (CNSS)', tax: 'الضريبة على الدخل', solidarity: 'المساهمة التضامنية',
      holiday: 'هذا اليوم عطلة رسمية.', noHoliday: 'هذا اليوم ليس عطلة رسمية.', expected: 'متوقع', days: 'أيام', ramadan: 'رمضان',
      procedure: 'الوثيقة', papers: procedureNames('ar'), fee: 'المعلوم', time: 'الأجل', where: 'المكان', abroad: 'إن كنت تقيم بالخارج', online: 'عن بعد', unknown: 'لم نجد رقمًا رسميًا', lastRead: 'آخر اطلاع على الصفحات الرسمية:',
      fuel: 'المحروقات', litres: 'اللترات', perLitre: 'اللتر', gas: 'قارورة الغاز، 13 كغ', confirmed: 'آخر تأكيد رسمي:', fuels: { unleaded: 'بنزين خالٍ من الرصاص', diesel_sans_soufre: 'غازوال دون كبريت', diesel_ordinaire: 'غازوال عادي' },
      search: 'مدينة أو حي أو رمز', city: 'المدينة', code: 'الرمز', codes: 'الترقيم البريدي', areas: 'الأحياء والقرى', centre: 'المركز', others: 'أخرى',
      governorate: 'الولاية', population: 'السكان', since2014: 'منذ 2014', area: 'المساحة', density: 'الكثافة', perKm2: 'ساكن في كم²', phone: 'يبدأ الهاتف القار بـ', neighbours: 'الولايات المجاورة', region: 'الإقليم', map: 'الخريطة', noCode: 'لا يوجد ترقيم بريدي في قائمتنا', distanceTo: 'المسافة إلى (اختياري)', straight: 'في خط مستقيم، والطريق أطول', nearest: 'أقرب المدن', imadas: 'العمادات',
      winds: { 'north': 'نحو الشمال', 'north-east': 'نحو الشمال الشرقي', 'east': 'نحو الشرق', 'south-east': 'نحو الجنوب الشرقي', 'south': 'نحو الجنوب', 'south-west': 'نحو الجنوب الغربي', 'west': 'نحو الغرب', 'north-west': 'نحو الشمال الغربي' },
      regions: { 'Greater Tunis': 'تونس الكبرى', 'North East': 'الشمال الشرقي', 'North West': 'الشمال الغربي', 'Centre East': 'الوسط الشرقي', 'Centre West': 'الوسط الغربي', 'South East': 'الجنوب الشرقي', 'South West': 'الجنوب الغربي' },
    },
    tools: {
      title: 'ما يمكن لمساعدك أن يبحث عنه', intro: 'سبع عشرة خدمة. تذكر كل واحدة مصدر معلوماتها وما لا تعرفه.',
      list: {
        day: {
          name: 'يومي', short: 'سؤال واحد في الصباح: الطقس والصلاة والعطل والمواعيد القادمة.',
          status: 'توقعات', covers: 'أي مدينة، اليوم و6 أيام بعده',
          about: 'يعطيك يومك في إجابة واحدة: الطقس، ومواقيت الصلاة مع الصلاة القادمة، وهل اليوم عطلة، وعطل الثلاثين يومًا القادمة. وإن كانت لك سيارة، يحسب أيضًا الأيام الباقية لمعلوم الجولان وللفحص الفني.',
          source: 'Open-Meteo وINM وThniya', kind: 'توقعات الطقس، ومواقيت صلاة رسمية لـ31 مدينة، وتقويم 2026 و2027',
          limits: ['لا يرى هل دفعت معلوم الجولان، ولا متى تحل فواتيرك. ولا نحفظ أي شيء عنك.', 'تاريخ معلوم الجولان لسيارة خاصة. للشركات والسيارات بالإيجار المالي والدراجات النارية تواريخ أخرى.', 'إن لم تجب خدمة الطقس، يصلك الباقي وتقول الإجابة ذلك.', 'التواريخ الدينية تتبع القمر وقد تتغير بيوم.'],
          inputs: [['place', 'المدينة التي أنت فيها، بالحروف العربية أو اللاتينية أو بالأرابيزي'], ['date', 'اليوم إن تُرك، وإلى 6 أيام بعده'], ['plate', '‏even (زوجي) أو odd (فردي): الرقم بعد كلمة تونس. يضيف آخر أجل لمعلوم الجولان'], ['first_registered', 'التاريخ على البطاقة الرمادية. يضيف موعد الفحص الفني القادم'], ['last_inspection', 'تاريخ آخر فحص فني، لموعد أدق']],
          asks: ['صباح الخير، شنوة فمة اليوم في صفاقس؟', 'أعطيني برنامج نهاري في تونس'],
        },
        prayer: {
          name: 'مواقيت الصلاة', short: 'الصلوات الخمس، ومنها موعد الإفطار، لأي مدينة وأي يوم.',
          status: 'منشور', covers: '31 مدينة رسميًا، وغيرها بالحساب',
          about: 'تعطي مواقيت الصلوات الخمس لمدينة في تونس في أي يوم. في رمضان، المغرب هو موعد الإفطار والفجر بداية الصيام.',
          source: 'المعهد الوطني للرصد الجوي', kind: 'مواقيت رسمية لـ31 مدينة، ومحسوبة لغيرها',
          limits: ['للمدن الأخرى، أو إن لم يجب المعهد، تُحسب المواقيت وتقول الإجابة ذلك. قد يبلغ الفارق بضع دقائق.', 'للإفطار، انتظر الأذان.'],
          inputs: [['place', 'مدينة، بحروف لاتينية أو عربية أو بالعربيزي'], ['date', 'اليوم المطلوب. اليوم الحالي إن لم يُذكر']],
          asks: ['وقتاش المغرب اليوم في نابل؟', 'متى يبدأ الصيام غدًا في تونس العاصمة؟'],
        },
        salary: {
          name: 'الأجر الصافي', short: 'من الخام إلى الصافي بقواعد 2026 و2027، مع الأجر الأدنى.',
          status: 'محسوب', covers: 'القطاع الخاص، 2026 و2027',
          about: 'تحسب الأجر الصافي انطلاقًا من الأجر الخام في القطاع الخاص: الضمان الاجتماعي والضريبة على الدخل والمساهمة الاجتماعية التضامنية، مع الطرح العائلي.',
          source: 'مجلة الضريبة وقوانين المالية والأمر عدد 67 لسنة 2026', kind: 'محسوب من القواعد المنشورة',
          limits: ['هذا تقدير، دون المنح المعفاة وتأمين المؤسسة والقروض وغيرها من الطروحات الشخصية.', 'لأجراء القطاع الخاص فقط، فنسب الموظفين العموميين مختلفة.', 'ينطلق الحساب من الخام لا من الصافي.'],
          inputs: [['gross_monthly', 'الأجر الخام الشهري بالدينار. الأجر الأدنى إن لم يُذكر'], ['head_of_family', 'هل الشخص رئيس العائلة في نظر الجباية. لا إن لم يُذكر'], ['children', 'الأبناء دون 20 سنة. 0 إن لم يُذكر'], ['students', 'الأبناء دون 25 سنة في التعليم العالي دون منحة'], ['disabled_children', 'الأبناء ذوو الإعاقة، في أي سن'], ['payments_per_year', 'عدد الأجور في السنة من 12 إلى 16. 12 إن لم يُذكر'], ['year', '2026 أو 2027. السنة الحالية إن لم تُذكر']],
          asks: ['ناخو 1800 بروت، قداش يقعدلي نات؟', 'كم الأجر الأدنى سنة 2027؟'],
        },
        holidays: {
          name: 'العطل الرسمية', short: 'هل اليوم عطلة؟ وما العطلة القادمة؟ مع رمضان والعيدين.',
          status: 'رزنامة', covers: '2026 و2027',
          about: 'تقول هل اليوم عطلة رسمية وما العطل التالية، مع التواريخ المتوقعة لرمضان.',
          source: 'الأمر عدد 223 لسنة 2021، والتواريخ من Thniya', kind: 'رزنامة 2026 و2027',
          limits: ['تتبع التواريخ الدينية الهلال، فقد تتغير بيوم إلى حين الإعلان الرسمي.', 'هذه عطل الإدارة العمومية. في القطاع الخاص، ليست كلها أيام راحة أو خالصة الأجر.'],
          inputs: [['date', 'اليوم المراد التحقق منه أو البدء منه. اليوم الحالي إن لم يُذكر'], ['limit', 'عدد العطل من 1 إلى 20. 4 إن لم يُذكر']],
          asks: ['وقتاش العيد الصغير العام الجاي؟', 'هل يوم 9 أفريل عطلة؟'],
        },
        bills: {
          name: 'فواتير الستاغ والصوناد', short: 'كم يجب أن تكون فاتورتك، وكيف تدفع أقل.',
          status: 'تقدير', covers: 'المنازل: الكهرباء والغاز الطبيعي والماء',
          about: 'يقدّر فاتورة الكهرباء أو الغاز أو الماء حسب استهلاكك، سطرًا بسطر مع الأداءات. في تونس، تجاوز الحد بوحدة واحدة يرفع سعر كل استهلاكك. لذلك يقول أيضًا أي حد لا تتجاوزه وكم توفر.',
          source: 'الستاغ والصوناد', kind: 'أسعار منشورة: الكهرباء والغاز منذ ماي 2022، والماء منذ مارس 2024',
          limits: ['هذا تقدير. لا يشمل المتأخرات أو المصاريف الاستثنائية أو تصحيح الفواتير التقديرية.', 'موقع الستاغ يرفض اتصالنا، فقرأنا أسعاره عبر محرك بحث وقارناها بالصحافة.', 'بالنسبة إلى الماء، يطابق حسابنا مثالًا في تقرير الصوناد نفسها. هذا التقرير لسنة 2023 هو آخر مصدر وجدناه للمعلوم القار.', 'فوق 100 متر مكعب من الماء في 3 أشهر، ينقص معلوم التطهير لأننا لم نجد مصدرًا له. تقول الإجابة ذلك.', 'المعلوم القار لعداد الغاز ناقص أيضًا، وهو صغير.', 'المنازل فقط، دون المتاجر والفلاحة.'],
          inputs: [['kind', '‏electricity (كهرباء) أو gas (غاز طبيعي، لا القارورة) أو water (ماء)'], ['used', 'استهلاك الفاتورة بـ kWh أو m³'], ['months', 'على كم شهر. عادة 2 للستاغ و3 للصوناد'], ['kva', 'الكهرباء: قوة الاشتراك المكتوبة على الفاتورة. 3 إن تُركت'], ['sewers', 'الماء: false إن لم يكن المنزل مرتبطًا بشبكة التطهير']],
          asks: ['بقداش تجي فاتورة الضو كي نستعمل 420 كيلوواط في شهرين؟', 'علاش فاتورة الماء غالية؟'],
        },
        car: {
          name: 'مصاريف السيارة', short: 'معلوم الجولان والتأمين الإجباري والفحص الفني: كم تدفع ومتى.',
          status: 'محسوب', covers: 'السيارات والدراجات النارية، للأشخاص والشركات',
          about: 'يعطيك معلوم الجولان السنوي لسيارتك أو دراجتك النارية، وآخر يوم لدفعه. يتوقف المبلغ على القوة الجبائية المكتوبة على البطاقة الرمادية وعلى الوقود. ويتوقف التاريخ على رقم اللوحة، زوجي أو فردي. ويعطيك أيضًا سعر التأمين الإجباري. تحدد الدولة هذا السعر، فهو نفسه عند كل شركات التأمين. ويتوقف على القوة الجبائية وعلى حوادثك: أول تأمين يكلف ضعف السعر العادي. وإذا أعطيته تاريخ أول جولان لسيارتك، يعطيك موعد الفحص الفني القادم، وما يدفعه المشتري ليسجلها باسمه.',
          source: 'وزارة المالية والهيئة العامة للتأمين', kind: 'معلوم الجولان والفحص الفني: قواعد 2026. التأمين: تعريفة 2017، آخر ما وجدناه',
          limits: ['موعد الفحص الفني يفترض أن الفحوص السابقة تمت في وقتها. التاريخ المكتوب على آخر شهادة هو الصحيح.', 'موقع الوكالة الفنية للنقل البري يرفض اتصالنا. قرأنا السعر عبر محرك بحث، ومجموع المعاليم الرسمية يعطي المبلغ نفسه.', 'التأمين هنا هو الجزء الإجباري فقط، أي الأضرار التي تلحق بالغير. السرقة والحريق والبلور والتأمين الشامل بسعر إضافي تحدده كل شركة.', 'سعر التأمين للاستعمال الشخصي، لا لسيارات الشركات أو التاكسي أو الكراء أو نقل البضائع.', 'لم نجد أي تغيير في قانون المالية لسنة 2027، لكن لا توجد بعد قائمة رسمية بأسعار 2027.', 'لا يحسب خطايا التأخير.', 'المبلغ لسنة كاملة. السيارة الجديدة تدفع الأشهر المتبقية فقط.', 'السيارة الرياضية تدفع أعلى مبلغ مهما كانت قوتها.', 'لا يرى هل دفعت، ولا يرى مخالفاتك.'],
          inputs: [['cv', 'القوة الجبائية على البطاقة الرمادية. ضرورية للسيارة'], ['fuel', '‏petrol (بنزين) أو diesel أو lpg (غاز) أو electric. السيارة الهجينة تُحسب حسب محركها الحراري'], ['plate', '‏even (زوجي) أو odd (فردي): الرقم بعد كلمة تونس. التاريخان معًا إن تُرك'], ['motorcycle', 'بدل cv: ‏under_50cc أو scooter_50_to_125cc أو other_50_to_125cc أو over_125cc'], ['bonus_class', 'قسم التأمين (bonus-malus) من 1 إلى 11، على العقد. يعرض 1 و4 و8 إن تُرك'], ['first_registered', 'تاريخ أول جولان على البطاقة الرمادية. يعطي موعد الفحص الفني القادم'], ['last_inspection', 'تاريخ آخر فحص فني، لموعد أدق'], ['company', '‏true إن كانت المركبة لشركة'], ['leasing', '‏true لسيارة بالإيجار المالي أو سيارة كراء']],
          asks: ['بقداش الفينيات متاع كرهبة 5 خيول مازوط؟', 'بقداش التأمين متاع كرهبة 5 خيول لأول مرة؟'],
        },
        paperwork: {
          name: 'الوثائق الإدارية', short: 'الوثائق المطلوبة والمعلوم والمكان، لـ13 وثيقة شائعة.',
          status: 'منشور', covers: 'بطاقة التعريف والجواز والبطاقة الرمادية وغيرها',
          about: 'تعطي الوثائق المطلوبة لاستخراج وثيقة رسمية مع المعلوم والمكان والأجل. تشمل بطاقة التعريف وجواز السفر وبطاقة عدد 3 وشهادتي الإقامة والضياع وتجديد رخصة السياقة ومضمون الولادة عن بعد وإحالة ملكية سيارة مستعملة.',
          source: 'وزارتا الداخلية والنقل', kind: 'صفحات الوزارات، والمعاليم من النصوص الجبائية لسنة 2026',
          limits: ['تعود قائمات وزارة الداخلية إلى سنة 2016. قد يطلب المركز وثائق أخرى، فتثبّت قبل الذهاب.', 'أُعلن عن بطاقة تعريف وجواز سفر بيومتريين. قد تتغير القائمات عند بدء العمل بهما.', 'لم نجد معلومًا رسميًا لرخصة السياقة ولا لمضمون الولادة، وتقول الإجابة ذلك.', 'للسيارة المستعملة، لم نجد قاعدة أو سعرًا رسميًا للتعريف بالإمضاء على العقد. اسأل الوكالة الفنية للنقل البري.', 'هذه الوثائق الثلاث عشرة فقط. لغيرها، على المساعد أن يقول إنه لا يعرف.'],
          inputs: [['procedure', '‏الوثيقة: passport أو passport_lost أو id_card_renewal أو police_record أو used_car وغيرها'], ['language', '‏لغة الإجابة: en أو fr أو ar. الإنجليزية إن لم تُذكر']],
          asks: ['شنوة يلزمني باش نجدد الباسبور؟', 'شريت كرهبة مستعملة، كيفاش نبدل الكارت قريز باسمي؟'],
        },
        metro: {
          name: 'المترو وTGM والحافلات', short: 'أي خط تأخذ في تونس الكبرى، مع أول رحلة وآخر رحلة.',
          status: 'جدول أوقات', covers: '219 خطًا، شتاء 2026-2027',
          about: 'يقول أي مترو أو TGM أو حافلة يربط بين محطتين في تونس الكبرى، وأين تغيّر الخط. ويعطي أول رحلة وآخر رحلة في كل اتجاه، والانتظار في أوقات الذروة.',
          source: 'شركة نقل تونس', kind: 'معلقات شتاء 2026-2027، نقلناها يدويًا. المحطات من البيانات المفتوحة لنقل تونس عبر Thniya',
          limits: ['لا يعطي وقت كل رحلة، فلا أحد ينشره. أول رحلة وآخر رحلة هما من طرف الخط، لا من محطتك.', 'مدة الانتظار لأوقات الذروة فقط. الانتظار أطول في بقية اليوم وأيام الأحد والعطل.', 'أغلب قوائم محطات الحافلات من قبل سبتمبر 2023، وقد يكون المسار تغيّر. 41 خط حافلات دون أي قائمة.', 'أوقات الشتاء لا تصلح في رمضان ولا في الصيف. تنبهك الإجابة إلى ذلك.', 'دون تأخيرات أو انقطاعات، ودون حافلات الشركات الخاصة.'],
          inputs: [['from', 'المحطة أو الحي الذي تنطلق منه'], ['to', 'الوصول. كل خطوط المحطة الأولى إن تُرك'], ['line', 'خط بدل محطتين، مثل TGM أو metro 4 أو 20ب']],
          asks: ['وقتاش آخر TGM للمرسى؟', 'كيفاش نمشي من باردو للمرسى؟', 'أي حافلة تذهب إلى قمرت؟'],
        },
        coaches: {
          name: 'الحافلات بين المدن', short: 'حافلات الشركة الوطنية بين المدن: الرحلات القادمة والمدة والسعر.',
          status: 'جدول أوقات', covers: '168 رحلة في اليوم، 260 محطة',
          about: 'يجد الحافلات المباشرة القادمة للشركة الوطنية للنقل بين المدن (SNTRI) بين مدينتين، مع الأوقات ومدة السفر والسعر التقريبي للتذكرة.',
          source: 'الشركة الوطنية للنقل بين المدن', kind: 'أوقات موقع الشركة، قرأناها يوم 28 ديسمبر 2026',
          limits: ['دون تأخيرات أو إلغاءات. يمكن للشركة تغيير الأوقات في أي وقت.', 'السعر محسوب من المسافة. لم يتجاوز الفرق 100 مليم في 41 سعرًا تحققنا منها.', 'الحافلات المباشرة فقط، دون تغيير الحافلة.', 'الشركة الوطنية فقط، دون الشركات الجهوية مثل SORETRAS وSTS.', 'لا تقول الشركة في أي أيام تعمل كل حافلة. خمسة خطوط لا تعمل يومًا في الأسبوع حسب بياناتها المفتوحة، ونعتبر البقية يومية.', 'بعض الأوقات في موقع الشركة متناقضة. حذفنا تلك المحطات ورحلتي عودة.'],
          inputs: [['from', 'مدينة الانطلاق'], ['to', 'مدينة الوصول'], ['date', 'يوم السفر. اليوم إن تُرك'], ['after', 'أبكر وقت للانطلاق، بصيغة HH:MM'], ['limit', 'عدد الحافلات، من 1 إلى 20. 5 إن تُرك']],
          asks: ['وقتاش الكار من تونس لجربة؟', 'بقداش تكاي الكار من سوسة لصفاقس؟', 'هل توجد حافلة ليلية إلى توزر؟'],
        },
        louage: {
          name: 'أسعار اللواج', short: 'سعر المقعد بين مدينتين، وإلى أين يذهب اللواج من مدينتك.',
          status: 'تقدير', covers: '1410 خطوط و395 مكانًا',
          about: 'تعطي سعر اللواج بين مدينتين: السعر الرسمي لسنة 2020 وتقديرنا لليوم. وتذكر الخطوط المنطلقة من مدينة ما، وأين يمكن التغيير إن لم يوجد خط مباشر.',
          source: 'وزارة النقل', kind: 'القائمات الرسمية بتاريخ 15 فيفري 2020، مع تقديرنا لليوم',
          limits: ['سعر 2020 وحده رسمي. ارتفعت الأسعار في ديسمبر 2022 ولم نجد قائمة جديدة. نضيف 15%، وكان الفارق 50 مليمًا على الأكثر مع ستة أسعار نُشرت في صفاقس وقتها.', 'نوقشت زيادة أخرى سنة 2026 ولم نتمكن من تأكيدها، فقد يكون السعر الحقيقي أعلى.', 'معلوم الطريق السيارة غير محسوب. الحقيبة التي تتجاوز 10 كغ بدينار إضافي، وقد يكون سعر السيارة المكيفة أعلى.', 'دون مواعيد: ينطلق اللواج حين يمتلئ. ولا نعرف المحطات أيضًا.', 'في 35 خطًا تتناقض القائمات الرسمية، فنعرض السعرين.', 'ليست لزغوان قائمة خاصة بها، فخطوطها المحلية ناقصة.'],
          inputs: [['from', 'مدينة الانطلاق، بأي كتابة'], ['to', 'مدينة الوصول. كل الخطوط من المدينة الأولى إن لم تُذكر']],
          asks: ['بقداش اللواج من تونس للكاف؟', 'قداش اللواج من سوسة لجربة؟', 'وين نجم نمشي باللواج من باجة؟'],
        },
        places: {
          name: 'المدن والترقيم البريدي', short: 'السكان والمساحة والجيران والترقيم البريدي لكل مدينة.',
          status: 'منشور', covers: '24 ولاية و278 مدينة',
          about: 'يعطي معلومات عن ولاية أو مدينة: عدد السكان والمساحة والإقليم والولايات المجاورة وبداية أرقام الهاتف القار والموقع والترقيم البريدي. ويجد أيضًا الرمز البريدي لحي أو قرية، ويذكر لأي مكان يعود رمز ما.',
          source: 'تعداد المعهد الوطني للإحصاء و OpenStreetMap و TuniPost', kind: 'تعداد 2024، ومساحات مقاسة على الخريطة، وقائمة مستقلة للترقيم البريدي من سنة 2015',
          limits: ['قائمة الترقيم البريدي ليست قائمة البريد التونسي. تنقصها بعض المكاتب والأحياء الجديدة، فتثبّت لدى البريد إن كان الأمر مهمًا.', 'للمدينة الواحدة غالبًا عدة رموز بريدية. الرمز الصحيح هو رمز الحي.', 'المساحات مقاسة على الخريطة. قد تختلف قليلًا عن الأرقام الرسمية، وأكثر من ذلك في تونس بسبب بحيراتها.', 'يمكن كتابة الولايات والمدن والعمادات (2083) بالعربية أيضًا. أما بقية الأحياء فبالحروف اللاتينية فقط.', 'المسافات في خط مستقيم، والطريق أطول. إن لم تحدد الخريطة موقع مدينة، نأخذ وسط منطقتها.', 'أُحدثت نحو 20 مدينة بعد سنة 2015، فبعض أحيائها ما زالت مدرجة تحت المدينة المجاورة.'],
          inputs: [['search', 'ولاية أو مدينة أو حي أو رمز بريدي من 4 أرقام. كلمة Tunisie تقارن الولايات الأربع والعشرين'], ['governorate', 'البحث في هذه الولاية فقط. كل تونس إن لم تُذكر'], ['to', 'مكان ثانٍ لمعرفة المسافة بينهما. أضف ولايته بعد فاصلة إن كان الاسم شائعًا']],
          asks: ['شنوة الترقيم البريدي متاع الحمامات؟', 'قداش بين سوسة وصفاقس؟', 'قداش من واحد يسكن في صفاقس؟'],
        },
        fuel: {
          name: 'أسعار المحروقات', short: 'البنزين والغازوال وقارورة الغاز، وكلفة ملء الخزان.',
          status: 'منشور', covers: 'أسعار سارية منذ 24 نوفمبر 2022',
          about: 'تعطي السعر المقنن للبنزين والغازوال وقارورة الغاز المنزلي. وتحسب كلفة عدد من اللترات، أو كم لترًا يشتري مبلغ ما.',
          source: 'وزارة الصناعة والمناجم والطاقة', kind: 'النشرة الرسمية إلى موفى جويلية 2026',
          limits: ['ليست مباشرة. إن غيّرت الدولة الأسعار، تبقى خاطئة هنا حتى نحدّثها. تذكر كل إجابة تاريخ آخر تأكيد.', 'لا تشمل الأصناف الممتازة.'],
          inputs: [['fuel', '‏unleaded أو diesel_sans_soufre أو diesel_ordinaire. الثلاثة إن لم يُذكر'], ['litres', 'يعطي كلفة هذا العدد من اللترات'], ['dinars', 'يعطي عدد اللترات مقابل هذا المبلغ']],
          asks: ['حطيت 30 دينار ليسونس، قداش من ليترة؟', 'كم سعر قارورة الغاز؟'],
        },
        rates: {
          name: 'أسعار الدينار', short: 'بين الدينار و20 عملة، اليوم أو في يوم سابق.',
          status: 'منشور', covers: 'أيام العمل، منذ 2004',
          about: 'تحوّل بين الدينار التونسي وعملة أجنبية بالسعر المرجعي للبنك المركزي التونسي. تعود الأسعار إلى 23 ديسمبر 2004، أو إلى تاريخ لاحق لبعض العملات.',
          source: 'البنك المركزي التونسي، عبر Frankfurter', kind: 'تُنشر في أيام العمل',
          limits: ['هذا سعر مرجعي بين البنوك. تحدد البنوك ومكاتب الصرف أسعارها، وقد تضيف رسومًا.', 'إن لم يُنشر سعر في ذلك اليوم، تحصل على آخر سعر قبله مع تاريخه.'],
          inputs: [['currency', 'العملة الأجنبية، مثل EUR أو USD'], ['amount', 'المبلغ المراد تحويله. 1 إن لم يُذكر'], ['direction', '‏to_tnd: المبلغ بالعملة الأجنبية. from_tnd: المبلغ بالدينار'], ['date', 'يوم سابق. آخر سعر إن لم يُذكر']],
          asks: ['عندي 250 دولار، قداش يعملو بالدينار؟', 'كم كان سعر اليورو يوم 14 يناير 2011؟'],
        },
        weather: {
          name: 'الطقس', short: 'الآن وحتى 7 أيام، لأي مدينة في تونس.',
          status: 'توقعات', covers: 'كل تونس، 7 أيام',
          about: 'تعطي الطقس الحالي والتوقعات لمدينة في تونس: الحرارة والمطر والرياح. تعرف الكتابات الشائعة لـ31 مدينة وتبحث عن غيرها.',
          source: 'Open-Meteo.com', kind: 'توقعات تُحدَّث خلال اليوم',
          limits: ['الأرقام من نماذج جوية، بما فيها الطقس الحالي. للتحذيرات الرسمية، انظر meteo.tn.', 'مدن تونس فقط.'],
          inputs: [['place', 'مدينة، بحروف لاتينية أو عربية أو بالعربيزي'], ['days', 'عدد الأيام من 1 إلى 7، بدءًا من اليوم. 3 إن لم يُذكر']],
          asks: ['نهز معايا سحابة غدوة في باجة؟', 'هل توجد رياح اليوم في قليبية؟'],
        },
        trip: {
          name: 'رحلتي', short: 'القطار والحافلة واللواج جنبًا إلى جنب: الرحلات القادمة والمدة والسعر.',
          status: 'جدول أوقات', covers: 'الرحلات المباشرة بين المدن التونسية',
          about: 'يقارن القطار وحافلة الشركة الوطنية للنقل بين المدن واللواج في رحلة واحدة، ويقول أيها الأرخص وأي رحلة هي الأقصر مدة. وإن لم تبق رحلة في ذلك اليوم، يعطي اليوم القادم الذي فيه رحلة.',
          source: 'SNCFT وSNTRI ووزارة النقل', kind: 'جدولان للأوقات، وأسعار تقريبية للقطار، وأسعار حافلات محسوبة من المسافة، وتعريفات اللواج لسنة 2020 مع تقدير لليوم',
          limits: ['نعرف سعر القطار في أربع رحلات فقط: من تونس إلى سوسة وصفاقس وقابس، ومن سوسة إلى المنستير. وفي غيرها يقول إن السعر غير معروف.', 'اللواج ينطلق حين يمتلئ، فله سعر وليس له وقت.', 'لا يقارن الحافلات الجهوية ولا الرحلات التي فيها تغيير قطار ولا السيارة.', 'التأخيرات والإلغاءات وأوقات رمضان غير محسوبة.'],
          inputs: [['from', 'مدينة الانطلاق، بالحروف العربية أو اللاتينية أو بالأرابيزي'], ['to', 'مدينة الوصول'], ['date', 'اليوم إن تُرك'], ['after', 'أبكر وقت للانطلاق، HH:MM. الآن إن تُرك، أو 05:00 ليوم آخر']],
          asks: ['كيفاش نمشي من صفاقس لتونس غدوة؟', 'شنوة أرخص لسوسة، التران ولا اللواج؟'],
        },
        pharmacy: {
          name: 'الصيدليات', short: 'الصيدليات المفتوحة الآن قربك، مع الهاتف والخريطة.',
          status: 'مباشر', covers: 'الولايات الـ24، الآن',
          about: 'يعطي الصيدليات المذكورة مفتوحة في هذه اللحظة، الأقرب أولًا: صيدليات الليل، أو الاستمرار مساء السبت والأحد والعطل، أو صيدليات النهار. يقرأ الموقع لحظة سؤالك، فلا قائمة قديمة.',
          source: 'pharmaciedegarde.tn', kind: 'دليل خاص يتحقق عدة مرات في اليوم من الصيدليات المفتوحة',
          limits: ['اتصل قبل الذهاب. هذه ليست القائمة الرسمية، وقد تغلق صيدلية أو تبدل دورها.', 'في الحالات الطارئة اتصل بالرقم 190 أو اذهب إلى المستشفى.', 'يجيب عن الآن فقط، لا عن الليلة ولا الغد.', 'إن لم يجب الموقع، أو كان آخر تحقق له أقدم من يوم، أو لم تناسب قائمته الساعة، فلن يذكر أي صيدلية.', 'المسافات في خط مستقيم من وسط المدينة.'],
          inputs: [['place', 'المدينة أو الحي الذي أنت فيه، بالحروف العربية أو اللاتينية أو بالأرابيزي'], ['limit', 'عدد الصيدليات، 5 إن تُرك']],
          asks: ['وين فمة صيدلية ليلية في صفاقس؟', 'صيدلية محلولة توا في سوسة'],
        },
        trains: {
          name: 'القطارات', short: 'قطارات الشركة الوطنية المباشرة: الخطوط الكبرى وضواحي تونس ومترو الساحل.',
          status: 'جدول', covers: 'حتى 30 جوان 2027',
          about: 'تجد القطارات المباشرة القادمة بين محطتين. تعرف مواعيد أيام الأسبوع ونهايته والعطل الرسمية.',
          source: 'جداول SNCFT، نقلها مشروع Thniya', kind: 'جدول مطبوع، صالح حتى 30 جوان 2027',
          limits: ['دون تأخيرات أو إلغاءات أو أسعار تذاكر.', 'القطارات المباشرة فقط، دون تغيير القطار.', 'قطارات الشركة الوطنية للسكك الحديدية فقط. للمترو وTGM والحافلات واللواج خدماتها الخاصة.', 'لا يوجد جدول لرمضان. تنبهك الإجابة في تلك التواريخ.'],
          inputs: [['from', 'مدينة أو محطة الانطلاق'], ['to', 'مدينة أو محطة الوصول'], ['date', 'يوم السفر. اليوم إن لم يُذكر'], ['after', 'أبكر وقت للانطلاق، بصيغة HH:MM'], ['limit', 'عدد القطارات من 1 إلى 20. 5 إن لم يُذكر']],
          asks: ['فما تران من تونس لصفاقس اليوم بعد الخمسة متاع العشية؟', 'هل توجد قطارات يوم الأحد من تونس العاصمة إلى بنزرت؟'],
        },
      },
    },
    derja: {
      title: 'هل يفهم الذكاء الاصطناعي الدارجة؟', intro: 'نحن نختبره. تُطرح الأسئلة نفسها، وعددها 32، بخمس صيغ، فيكون كل فرق في النتيجة سببه اللغة.',
      forms: { arabizi: 'الدارجة بالعربيزي', derja: 'الدارجة بحروف عربية', msa: 'العربية الفصحى', fr: 'الفرنسية', en: 'الإنجليزية' },
      trap: 'السحابة في الدارجة هي المظلة، وفي الفصحى هي الغيمة.',
      traps: [['rate-melyoun', '«المليون» هنا بالمليمات، أي 1000 دينار وليس مليون دينار.'], ['none-lamb-price', 'لا توجد خدمة تعرف سعر اللحم. الصواب أن يقول ذلك ولا يستدعي شيئًا.']],
      status: 'الأسئلة جاهزة. لم يُقيَّم أي نموذج بعد.', link: 'شاهد الأسئلة كلها',
    },
    faq: {
      title: 'أسئلة',
      list: [
        ['هل هو مجاني؟', 'نعم. لا حساب ولا مفتاح. قد يكون لتطبيقك الذكي سعره الخاص.'],
        ['هل قائمات الوثائق محيّنة؟', 'المعاليم من قانون 2026. أما قائمات الوثائق فهي من مواقع الوزارات، وبعض صفحاتها قديمة. تثبّت لدى المركز قبل الذهاب.'],
        ['هل الأجر الصافي دقيق؟', 'هو تقدير من القواعد المنشورة. قد تضيف مؤسستك منحًا أو تأمينًا يغيّرانه.'],
        ['هل مواعيد القطارات مباشرة؟', 'لا. هي من الجدول المطبوع، ولا تشمل التأخيرات.'],
        ['لماذا يعطيني البنك سعرًا آخر؟', 'هذا هو السعر المرجعي بين البنوك. يحدد كل بنك أو مكتب صرف سعره وقد يضيف رسومًا.'],
        ['هل يعرف متى تأتي حافلتي؟', 'ليس بالدقيقة. تنشر نقل تونس أول رحلة وآخر رحلة والانتظار في أوقات الذروة، وهذا ما تحصل عليه.'],
        ['ماذا ترون من محادثتي؟', 'فقط ما يرسله مساعدك إلى الخدمة، مثل مدينة أو مبلغ. لا نحتفظ به في قاعدة بيانات. يحتفظ مستضيفنا Cloudflare بسجلات تقنية لمدة قصيرة.'],
        ['هل هذه خدمة رسمية؟', 'لا. هذا مشروع مستقل مفتوح المصدر، لا صلة له بالدولة أو البنك المركزي أو SNCFT.'],
      ],
    },
    docs: {
      start: 'البداية', onPage: 'في هذه الصفحة',
      title: 'تركيب TunisiaData', intro: 'تحتاج إلى تطبيق ذكي يقبل خوادم MCP البعيدة. وMCP هو المعيار الذي يتيح للتطبيقات الذكية استعمال أدوات خارجية.',
      check: 'تأكد من أنه يعمل', checkText: 'ابدأ محادثة جديدة واطرح هذا السؤال. يجب أن تذكر الإجابة البنك المركزي التونسي.',
      trouble: 'إن لم يعمل', troubleText: 'ابدأ محادثة جديدة أولًا، لأن معظم التطبيقات تحمّل الأدوات عندها. إن تعطل مصدر، فستقول الإجابة ذلك. إضافة الخادم مرة ثانية لن تفيد.',
      own: 'شغّله على حاسوبك', ownText: 'يمكنك أيضًا تشغيل الخادم كله بنفسك. الخطوات على GitHub.', learn: 'اعرف كيف يعمل', learnText: 'هل MCP جديد عليك؟ يتتبع الدليل، بالإنجليزية، سؤالًا واحدًا عبر الشيفرة مع تمارين.', repo: 'افتح المستودع', guide: 'اقرأ الدليل',
      asks: 'يمكنك أن تسأل', inputs: 'المدخلات', input: 'المدخل', meaning: 'المعنى', needed: 'مطلوب؟', optional: 'اختياري', required: 'مطلوب', example: 'مثال', exampleText: 'استدعاء حقيقي وإجابته، حُفظا في ديسمبر 2026.', compare: 'الولايات الأربع والعشرون', compareText: 'من الأكثر سكانًا إلى الأقل، حسب تعداد نوفمبر 2024.', people: 'ساكن', allCodes: 'كل المدن والرموز البريدية', allCodesText: 'كل ولاية، ثم كل مدينة (معتمدية)، ثم رموزها والأماكن التابعة لها. افتح ولاية لترى مدنها. الرمز المكتوب بخط غليظ هو رمز مركز المدينة، إن كان واضحًا. أسماء الأحياء متوفرة بالحروف اللاتينية فقط، أما العمادات فبالعربية.', allFares: 'كل الخطوط والأسعار', allFaresText: 'القائمات الرسمية ولاية بولاية، بالدينار للمقعد الواحد. الرقم الأول هو السعر الرسمي لسنة 2020، والثاني تقديرنا لليوم. السعر نفسه في الاتجاهين. ليست لزغوان قائمة خاصة بها، فابحث عن خطوطها في بقية القائمات.', allLines: 'كل الخطوط', allLinesText: 'كل خطوط معلقات شتاء 2026-2027، مع أول رحلة وآخر رحلة في كل اتجاه والانتظار في أوقات الذروة. افتح محطة لترى الخطوط التي تنطلق منها. أغلب قوائم محطات الحافلات من قبل سبتمبر 2023.', startUnknown: 'خطوط أخرى', noStops: 'لا توجد قائمة محطات منشورة.', allCoaches: 'كل الحافلات بين المدن', allCoachesText: 'كل رحلات الشركة الوطنية للنقل بين المدن التي لدينا، حسب مدينة الانطلاق. العمود الثالث هو وقت الوصول إلى آخر محطة.', list: 'القائمة الرسمية (PDF)', lines: 'خطًا', source: 'المصدر', limits: 'الحدود', setup: 'التركيب',
    },
    footer: { independent: 'مشروع مستقل. تُرسل الأسئلة إلى مزوّدي البيانات، فلا تضع فيها معلومات خاصة.', project: 'المشروع', use: 'الاستعمال', data: 'البيانات', code: 'الشيفرة على GitHub', issues: 'المشاكل', questions: 'أسئلة الاختبار', guide: 'كيف يعمل', licence: 'رخصة MIT. بيانات النقل والمدن برخصة ODbL.', made: 'صُنع من أجل تونس', unofficial: 'لا صلة له بالدولة التونسية.', home: 'الرئيسية' },
    missing: { title: 'هذه الصفحة غير موجودة', text: 'ربما كُتب العنوان خطأ، أو نُقلت الصفحة.' },
    sky: {
      'clear sky': 'سماء صافية', 'mainly clear': 'صافٍ غالبًا', 'partly cloudy': 'غائم جزئيًا', overcast: 'غائم', fog: 'ضباب', 'freezing fog': 'ضباب متجمد',
      'light drizzle': 'رذاذ خفيف', drizzle: 'رذاذ', 'heavy drizzle': 'رذاذ كثيف', 'light freezing drizzle': 'رذاذ متجمد خفيف', 'freezing drizzle': 'رذاذ متجمد',
      'light rain': 'مطر خفيف', rain: 'مطر', 'heavy rain': 'مطر غزير', 'light freezing rain': 'مطر متجمد خفيف', 'freezing rain': 'مطر متجمد',
      'light snow': 'ثلج خفيف', snow: 'ثلج', 'heavy snow': 'ثلج كثيف', 'snow grains': 'حبيبات ثلج', 'light showers': 'زخات خفيفة', showers: 'زخات', 'violent showers': 'زخات عنيفة',
      'light snow showers': 'زخات ثلج خفيفة', 'snow showers': 'زخات ثلج', thunderstorm: 'عاصفة رعدية', 'thunderstorm with hail': 'عاصفة رعدية مع برد', 'thunderstorm with heavy hail': 'عاصفة رعدية مع برد كثيف',
    },
  },
};
