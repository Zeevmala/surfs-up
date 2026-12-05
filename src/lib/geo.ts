import type { LonLat } from "../types";

/** Mean Earth radius, metres (IUGG). Spherical formulas below are accurate to about 0.3 %. */
export const EARTH_RADIUS_M = 6_371_008.8;
const RAD = Math.PI / 180;

/**
 * The point reached from `origin` after `distanceM` along the great circle that leaves on `bearingDeg`.
 * Input and output are WGS84 [lon, lat] in degrees. The output longitude is not wrapped to ±180:
 * it stays continuous with the origin, so a ring that crosses the antimeridian draws as one piece.
 */
export function destination(origin: LonLat, bearingDeg: number, distanceM: number): LonLat {
  const lat1 = origin[1] * RAD;
  const bearing = bearingDeg * RAD;
  const angular = distanceM / EARTH_RADIUS_M;
  // The destination as a vector in the origin's own frame: toward the pole in the meridian plane,
  // east, and along the axis. atan2 on the components keeps full precision at the poles, where
  // asin of a value next to 1 loses the last metres and the longitude with them.
  const meridian = Math.cos(angular) * Math.cos(lat1) - Math.sin(angular) * Math.sin(lat1) * Math.cos(bearing);
  const east = Math.sin(angular) * Math.sin(bearing);
  const axis = Math.cos(angular) * Math.sin(lat1) + Math.sin(angular) * Math.cos(lat1) * Math.cos(bearing);
  const lat2 = Math.atan2(axis, Math.hypot(meridian, east));
  const dLon = Math.atan2(east, meridian);
  return [origin[0] + dLon / RAD, lat2 / RAD];
}

/** Great-circle distance in metres between two WGS84 [lon, lat] points (haversine). */
export function distance(a: LonLat, b: LonLat): number {
  const dLat = (b[1] - a[1]) * RAD;
  const dLon = (b[0] - a[0]) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * An arc of constant distance from `center`, between two bearings, as a line of [lon, lat].
 * `fromDeg` to `toDeg` runs clockwise.
 */
export function arc(center: LonLat, radiusM: number, fromDeg: number, toDeg: number, steps = 24): LonLat[] {
  const points: LonLat[] = [];
  for (let i = 0; i <= steps; i += 1) points.push(destination(center, fromDeg + ((toDeg - fromDeg) * i) / steps, radiusM));
  return points;
}

/** A closed sector (pie slice) ring around `bearingDeg`, `spreadDeg` wide in total. */
export function sector(center: LonLat, radiusM: number, bearingDeg: number, spreadDeg: number, steps = 24): LonLat[] {
  return [center, ...arc(center, radiusM, bearingDeg - spreadDeg / 2, bearingDeg + spreadDeg / 2, steps), center];
}

/** "21.6650° N 158.0530° W": latitude first, four decimals, hemisphere letters. */
export function formatCoordinates([lon, lat]: LonLat): string {
  const part = (value: number, positive: string, negative: string) => `${Math.abs(value).toFixed(4)}° ${value < 0 ? negative : positive}`;
  return `${part(lat, "N", "S")} ${part(lon, "E", "W")}`;
}
