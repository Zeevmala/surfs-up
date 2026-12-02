import type { RegionId, SpotProperties, WaveDirection } from "../types";

export const REGION_LABEL: Record<RegionId, string> = {
  pacific: "Pacific islands",
  "north-america": "North America",
  "central-america": "Central America and Caribbean",
  "south-america": "South America",
  europe: "Europe and Mediterranean",
  africa: "Africa",
  "indian-ocean": "Indian Ocean",
  asia: "Asia",
  oceania: "Australia and New Zealand",
};
export const REGION_ORDER = Object.keys(REGION_LABEL) as RegionId[];

export const LEVEL_LABEL: Record<SpotProperties["level"], string> = { 1: "All levels", 2: "Intermediate", 3: "Advanced", 4: "Expert only" };
export const DIRECTION_LABEL: Record<WaveDirection, string> = { L: "Left", R: "Right", LR: "Left and right" };

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
export const MONTHS_SHORT = MONTHS.map((month) => month.slice(0, 3));

const COMPASS_NAME: Record<string, string> = {
  N: "north", NNE: "north-north-east", NE: "north-east", ENE: "east-north-east", E: "east", ESE: "east-south-east", SE: "south-east", SSE: "south-south-east",
  S: "south", SSW: "south-south-west", SW: "south-west", WSW: "west-south-west", W: "west", WNW: "west-north-west", NW: "north-west", NNW: "north-north-west",
};

export function compassName(point: string): string {
  return COMPASS_NAME[point] ?? point;
}

/** "Nov–Mar" for a best-season month list, or "All year". Months arrive in season order. */
export function seasonLabel(months: number[]): string {
  if (months.length >= 12) return "All year";
  const first = months[0];
  const last = months[months.length - 1];
  if (first === undefined || last === undefined) return "";
  return first === last ? (MONTHS_SHORT[first - 1] ?? "") : `${MONTHS_SHORT[first - 1]}–${MONTHS_SHORT[last - 1]}`;
}
