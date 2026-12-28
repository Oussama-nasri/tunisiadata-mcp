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

/** `main` is the code of the centre of the chief town. */
export interface Governorate { id: string; fr: string; ar: string; main: string; cities: City[] }
/** A délégation. `main` is the code of the place that gives it its name, null when none does.
 * Each code comes with the neighbourhoods and villages it serves, in Latin letters only. */
export interface City { fr: string; ar: string; main: string | null; codes: Record<string, string[]> }
