#!/usr/bin/env node
/**
 * For every break, finds the open-water bearing nearest to the direction its swell comes from,
 * and checks that the position lies on a coast. Writes data/windows.json (committed; the gate does not use the network).
 *
 * Why: a swell often reaches a break by wrapping round a headland, so the direction it comes from can lie
 * over land as seen from the break (Jeffreys Bay, Noosa). The map draws the swell window where the sea is.
 *
 * Method: rays every 5 degrees, sampled on Terrain Tiles at zoom 10 (about 150 m per pixel at the equator;
 * ocean values are ETOPO1 at 1 arc-minute, so "water" here is coarse). Ray points are great-circle destinations.
 */
import fs from "node:fs";
import { elevation } from "./lib/dem.mjs";
import { parseSpots } from "./lib/spots.mjs";

const RAD = Math.PI / 180;
const R = 6_371_008.8;
const RAY_KM = [1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5];
const OPEN_FRACTION = 0.85;
const NEAR_KM = 2.5;
/** Breaks on reefs whose island is smaller than the DEM resolves; the land half of the coast check is skipped. */
const OFFSHORE = new Set(["cloudbreak", "restaurants"]);

/** Vertical datum note: SRTM-derived tiles store sea as exactly 0 m, ETOPO1 cells as negative. Both are sea. */
const isSea = (/** @type {number} */ metres) => metres <= 0;

/** Great-circle destination; [lon, lat] degrees in and out. */
function destination([lon, lat], bearing, metres) {
  const d = metres / R;
  const lat1 = lat * RAD;
  const sinLat2 = Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(bearing * RAD);
  const lat2 = Math.asin(sinLat2);
  const dLon = Math.atan2(Math.sin(bearing * RAD) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * sinLat2);
  return [lon + dLon / RAD, lat2 / RAD];
}

async function waterFraction(origin, bearing) {
  let water = 0;
  for (const km of RAY_KM) {
    const [lon, lat] = destination(origin, bearing, km * 1000);
    if (isSea(await elevation(lon, lat))) water += 1;
  }
  return water / RAY_KM.length;
}

const spots = parseSpots(fs.readFileSync(new URL("../data/spots.psv", import.meta.url), "utf8"));
const out = {};
const problems = [];
for (const spot of spots) {
  const origin = [spot.lon, spot.lat];
  // Coast check: within NEAR_KM there must be both sea and land.
  let sea = 0;
  let land = 0;
  for (let bearing = 0; bearing < 360; bearing += 30) {
    for (const km of [0.6, 1.2, NEAR_KM]) {
      const [lon, lat] = destination(origin, bearing, km * 1000);
      if (isSea(await elevation(lon, lat))) sea += 1;
      else land += 1;
    }
  }
  if (sea === 0 || (land === 0 && !OFFSHORE.has(spot.id))) problems.push(`${spot.id}: no ${sea === 0 ? "sea" : "land"} within ${NEAR_KM} km of ${spot.lat}, ${spot.lon}`);

  let windowDeg = null;
  for (let offset = 0; offset <= 120 && windowDeg === null; offset += 5) {
    for (const sign of offset === 0 ? [1] : [1, -1]) {
      const bearing = (spot.swellDeg + sign * offset + 360) % 360;
      if ((await waterFraction(origin, bearing)) >= OPEN_FRACTION) {
        windowDeg = bearing;
        break;
      }
    }
  }
  if (windowDeg === null) problems.push(`${spot.id}: no open water within 120 degrees of its ${spot.swell} swell`);
  out[spot.id] = { windowDeg, seaShare: Number((sea / (sea + land)).toFixed(2)) };
  process.stdout.write(".");
}
console.log("");
fs.writeFileSync(new URL("../data/windows.json", import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
const turned = spots.filter((s) => out[s.id].windowDeg !== null && out[s.id].windowDeg !== s.swellDeg);
console.log(`Wrote data/windows.json: ${spots.length} breaks, ${turned.length} with a window turned from the swell direction`);
for (const s of turned) console.log(`  ${s.id}: swell ${s.swell} (${s.swellDeg}) -> window ${out[s.id].windowDeg}`);
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n${problems.map((p) => `  ${p}`).join("\n")}`);
  process.exitCode = 1;
}
