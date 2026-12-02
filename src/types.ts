import type { Feature, FeatureCollection, Point } from "geojson";

export type BreakType = "reef" | "point" | "beach" | "rivermouth";
export type WaveDirection = "L" | "R" | "LR";
export type RegionId =
  | "pacific" | "north-america" | "central-america" | "south-america" | "europe" | "africa" | "indian-ocean" | "asia" | "oceania";
export type ThemeId = "light" | "dark";

/** Properties of one break in public/data/spots.geojson. Geometry is EPSG:4326, [lon, lat]. */
export interface SpotProperties {
  id: string;
  name: string;
  place: string;
  country: string;
  region: RegionId;
  type: BreakType;
  dir: WaveDirection;
  /** 16-point compass direction the best swell comes from. */
  swell: string;
  /** The same as a bearing, degrees clockwise from north. */
  swellDeg: number;
  /** Open-water bearing nearest to swellDeg as seen from the break, degrees clockwise from north. */
  windowDeg: number;
  /** Best months, 1 to 12. */
  months: number[];
  /** "|11|12|1|": the month list in a form a style expression can search. */
  ms: string;
  level: 1 | 2 | 3 | 4;
  tier: 1 | 2 | 3;
  note: string;
}

export type SpotFeature = Feature<Point, SpotProperties>;
export type SpotCollection = FeatureCollection<Point, SpotProperties>;

/** [longitude, latitude], WGS84 degrees. */
export type LonLat = [number, number];
