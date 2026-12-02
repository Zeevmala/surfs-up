import type { Feature, FeatureCollection, LineString, Polygon } from "geojson";
import { arc, sector } from "../lib/geo";
import type { LonLat } from "../types";

/** How far out to sea the swell window is drawn, metres. */
export const SWELL_RADIUS_M = 9_000;
/** Total angular width of the window, degrees. One 16-point compass step either side. */
export const SWELL_SPREAD_DEG = 45;
const FRONTS = 4;

export type SwellFeature = Feature<Polygon, { kind: "window" }> | Feature<LineString, { kind: "front"; a: number }>;

/**
 * The swell window of a break: a sector opening towards the direction the swell comes from,
 * and wave fronts inside it. `phase` (0 to 1) moves the fronts towards the break; each front
 * fades in at the outer edge and out as it arrives.
 * All coordinates are WGS84 [lon, lat]; the shapes are built from great-circle destinations.
 */
export function swellWindow(center: LonLat, fromDeg: number, phase = 0): FeatureCollection<Polygon | LineString> {
  const features: SwellFeature[] = [
    {
      type: "Feature",
      properties: { kind: "window" },
      geometry: { type: "Polygon", coordinates: [sector(center, SWELL_RADIUS_M, fromDeg, SWELL_SPREAD_DEG)] },
    },
  ];
  for (let i = 0; i < FRONTS; i += 1) {
    // t runs 1 (outer edge) to 0 (at the break).
    const t = 1 - ((i + phase) % FRONTS) / FRONTS;
    const radius = SWELL_RADIUS_M * (0.12 + 0.88 * t);
    features.push({
      type: "Feature",
      properties: { kind: "front", a: Number(Math.sin(Math.PI * t).toFixed(3)) },
      geometry: { type: "LineString", coordinates: arc(center, radius, fromDeg - SWELL_SPREAD_DEG / 2, fromDeg + SWELL_SPREAD_DEG / 2) },
    });
  }
  return { type: "FeatureCollection", features };
}

export const EMPTY_SWELL: FeatureCollection<Polygon | LineString> = { type: "FeatureCollection", features: [] };
