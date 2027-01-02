import { McpServer } from '@modelcontextprotocol/server';
import type { Deps } from './core.ts';
import { registerBills } from './tools/bills.ts';
import { registerCar } from './tools/car.ts';
import { registerCoaches } from './tools/coaches.ts';
import { registerDay } from './tools/day.ts';
import { registerExchangeRate } from './tools/exchange-rate.ts';
import { registerCuts } from './tools/cuts.ts';
import { registerStrikes } from './tools/strikes.ts';
import { registerHistory } from './tools/history.ts';
import { registerEvents } from './tools/events.ts';
import { registerChanged } from './tools/changed.ts';
import { registerFood } from './tools/food.ts';
import { registerFuel } from './tools/fuel.ts';
import { registerHolidays } from './tools/holidays.ts';
import { registerLouage } from './tools/louage.ts';
import { registerMetro } from './tools/metro.ts';
import { registerPaperwork } from './tools/paperwork.ts';
import { registerPayCheck } from './tools/paycheck.ts';
import { registerPharmacy } from './tools/pharmacy.ts';
import { registerPlaces } from './tools/places.ts';
import { registerPrayer } from './tools/prayer.ts';
import { registerSalary } from './tools/salary.ts';
import { registerJobs } from './tools/jobs.ts';
import { registerSchool } from './tools/school.ts';
import { registerComingHome } from './tools/coming-home.ts';
import { registerBusiness } from './tools/business.ts';
import { registerNewYear } from './tools/new-year.ts';
import { registerOpen } from './tools/open.ts';
import { registerFarm } from './tools/farm.ts';
import { registerCustoms } from './tools/customs.ts';
import { registerRamadan } from './tools/ramadan.ts';
import { registerTv } from './tools/tv.ts';
import { registerCheap } from './tools/cheap.ts';
import { registerCheck } from './tools/check.ts';
import { registerComplaint } from './tools/complaint.ts';
import { registerRumour } from './tools/rumour.ts';
import { registerPlans } from './tools/plans.ts';
import { registerBanks } from './tools/banks.ts';
import { registerStudent } from './tools/student.ts';
import { registerTrains } from './tools/trains.ts';
import { registerTrip } from './tools/trip.ts';
import { registerUniversity } from './tools/university.ts';
import { registerWeather } from './tools/weather.ts';

export const version = '0.48.0';
const liveDeps: Deps = { fetch: (url, init) => fetch(url, init), now: () => new Date() };

/** One server object per request: it holds no state, so any machine can answer. */
export function makeServer(deps: Deps = liveDeps): McpServer {
  const server = new McpServer(
    { name: 'tunisiadata-mcp', version },
    {
      instructions:
        'Everyday facts about Tunisia: dinar exchange rates, weather, trains, the metro, TGM and buses of Tunis, coaches between towns, prayer times, net salary, the pay of public and private jobs, whether a pay is under the legal minimum, which office takes a complaint, rumours already checked, public holidays, fuel prices, food prices, announced water and power cuts and their history, strikes, electricity, gas and water bills, car tax, insurance and inspection, what to bring for official papers, university admission scores, school holidays and exam dates, student scholarships, housing and meals, bank fees, phone and internet plans, customs rules for Tunisians abroad, a checklist for their visit home, measured rain and field work for farmers, which kinds of business have a website, where a kind of shop is rare or common, what changed for each kind of person on 1 January 2027, louage fares, and governorates and cities with their population and postal codes. ' +
        'Users may write in Tunisian Derja, in Arabic letters or in Arabizi (9 = ق, 7 = ح, 3 = ع, 5 = خ). Answer in the language and script they used. ' +
        'For a greeting in the morning or a question about the whole day, start with tunisia_my_day. For how to get from one town to another, start with tunisia_trip. For a pharmacy open now, call tunisia_pharmacies: never name one from memory. For a water or power cut, call tunisia_water_power_cuts, and never say that there is no cut. For how often it was cut before, call tunisia_cuts_history. For a farmer, a field, a crop or how much it has rained, call tunisia_farmers_day, and never name a pesticide or a dose. For which shops or businesses are online, call tunisia_business_online. For somebody who wants to open a shop, or asks what a town lacks, call tunisia_where_to_open, and never tell them it will work. For the finance law of 2027, a new tax, or what is new this year, call tunisia_new_rules_2027. For a strike, call tunisia_strikes, and never say that there is none. For what a job pays, public or private, call tunisia_job_salary; tunisia_net_salary turns a known private-sector gross into a net. For someone who asks if their pay is legal or too low, call tunisia_pay_check. For anyone with a grievance against a shop, a boss, a bank, a landlord, an operator or an office, or who is in danger, call tunisia_complaint: never give an office, a phone number or a time limit from memory. For a message that goes round, or before you call any story about Tunisia true or false, call tunisia_rumour_check, with the claim in French and in Arabic. For a university score or what a student can study, call tunisia_university_scores. For school holidays, the bac or other exam dates, call tunisia_school_calendar. For a student scholarship, loan, foyer or restaurant, call tunisia_student_life. For what a bank charges, call tunisia_bank_fees. For a phone or internet plan, call tunisia_phone_plans. For a Tunisian abroad who plans a visit, call tunisia_coming_home; for what they can bring home, or a car to keep, call tunisia_customs. ' +
        'Name the source, and mention any note that affects the answer. "lyoum" is today, "ghodwa" is tomorrow, "taw" is now.',
    },
  );
  registerDay(server, deps);
  registerTrip(server, deps);
  registerPharmacy(server, deps);
  registerCuts(server, deps);
  registerHistory(server, deps);
  registerStrikes(server, deps);
  registerFood(server);
  registerExchangeRate(server, deps);
  registerWeather(server, deps);
  registerTrains(server, deps);
  registerPrayer(server, deps);
  registerSalary(server, deps);
  registerJobs(server, deps);
  registerPayCheck(server, deps);
  registerComplaint(server);
  registerRumour(server, deps);
  registerHolidays(server, deps);
  registerFuel(server);
  registerBills(server);
  registerCar(server, deps);
  registerPaperwork(server);
  registerUniversity(server, deps);
  registerSchool(server, deps);
  registerStudent(server, deps);
  registerBanks(server);
  registerPlans(server, deps);
  registerComingHome(server, deps);
  registerFarm(server, deps);
  registerOpen(server, deps);
  registerNewYear(server, deps);
  registerBusiness(server, deps);
  registerCustoms(server, deps);
  registerRamadan(server, deps);
  registerTv(server, deps);
  registerCheap(server, deps);
  registerCheck(server, deps);
  registerEvents(server, deps);
  registerChanged(server, deps);
  registerPlaces(server);
  registerLouage(server);
  registerMetro(server, deps);
  registerCoaches(server, deps);
  return server;
}
