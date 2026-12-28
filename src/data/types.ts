export type DayType = 'weekday' | 'saturday' | 'sunday';

export interface Station {
  id: string;
  fr: string;
  ar: string;
  aliases: string[];
  lat: number;
  lon: number;
}

export interface Line {
  id: string;
  name: string;
  valid_from: string;
  valid_to: string;
}

export interface Trip {
  line: string;
  train: string;
  days: DayType[];
  /** Further limit to some weekdays, such as "mon,wed,fri". */
  weekdays?: string;
  /** The operator's own wording of when the train runs, in French. */
  runs: string;
  /** Station, arrival, departure. Minutes after midnight; 24:53 is 1493. */
  calls: [station: string, arrival: number, departure: number][];
}

export interface Span {
  from: string;
  to: string;
  name: string;
  estimated: boolean;
}

export interface TrainData {
  commit: string;
  stations: Station[];
  lines: Line[];
  trips: Trip[];
  holidays: Span[];
  ramadan: Span[];
}

/** Census of 2014 and 2024, area without the sea, and a point: the town itself when the map has it, else the middle of the area. */
export interface Facts { population_2024: number; population_2014: number; area_km2: number; lat: number; lon: number }
/** `main` is the code of the centre of the chief town, whose position is lat and lon. `phone` starts its landline numbers. */
export interface Governorate extends Facts { id: string; fr: string; ar: string; region: string; phone: string; neighbours: string[]; main: string; cities: City[] }
/** A délégation. `main` is the code of the place that gives it its name, null when none does.
 * Each code comes with the neighbourhoods and villages it serves, in Latin letters only. */
export interface City extends Facts {
  fr: string; ar: string;
  /** True when lat and lon are the middle of the area, because the map has no point for the town. */
  middle?: true;
  /** Its imadas, the smallest official areas: French name, Arabic name, and the middle of each. */
  imadas: [fr: string, ar: string, lat: number, lon: number][];
  main: string | null; codes: Record<string, string[]>;
}

/** Official louage fares. Places and lists are positions in `names` and `governorates`. */
export interface Louage {
  names: [fr: string, ar: string][];
  /** Whose price lists were read. Zaghouan has none of its own. */
  governorates: string[];
  /** A line runs both ways at one fare. The lists disagree now and then: then there are several prices, in millimes, each with the lists that give it. */
  routes: [a: number, b: number, via: number[], prices: [millimes: number, lists: number[]][]][];
}

/** A stop of the metro, the TGM, a city bus or a coach. The two sides of a street are one stop. */
export type Stop = [fr: string, ar: string, aliases: string[], lat: number, lon: number];
/** From the centre: first and last. To the centre: first and last. Then the minutes between two at peak times. null is empty on the poster. */
export type CityTimes = [firstOut: string | null, firstIn: string | null, lastOut: string | null, lastIn: string | null, peak: number | null];
export interface CityLine {
  line: string; ar: string; mode: 'metro' | 'tgm' | 'bus';
  /** The end in the centre. null when the poster does not name it. */
  from: [fr: string, ar: string] | null; to: [fr: string, ar: string];
  times: CityTimes;
  /** Stops in order, away from the centre and back to it. Empty when no list is published. */
  out: number[]; back: number[];
}
/** `near` lists, for each stop, the other stops within 200 m, where people can change. */
export interface CityData { commit: string; stops: Stop[]; near: number[][]; lines: CityLine[] }
/** Minutes after midnight of the day it leaves; 25:10 is 1510. */
export type Call = [stop: number, minutes: number, km: number];
export interface CoachData { read: string; stops: Stop[]; trips: { line: string; not_on?: string; calls: Call[] }[] }
