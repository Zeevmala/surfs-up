#!/usr/bin/env node
/**
 * Cross-checks every break's position against named OpenStreetMap features.
 * Reads the OpenFreeMap zoom-14 vector tiles around each break and looks for a feature whose
 * name shares a distinctive word with the break's name or place. Prints the nearest match and its
 * distance, or the names found nearby when nothing matches. Network tool: not part of the gate.
 *
 * Usage: node scripts/verify-spots.mjs [--near] [id ...]   (--near also lists the closest named features)
 * Distances are great-circle (haversine) metres between WGS84 positions.
 */
import fs from "node:fs";
import { VectorTile } from "@mapbox/vector-tile";
import * as pbfModule from "pbf";
const Pbf = pbfModule.PbfReader ?? pbfModule.default ?? pbfModule.Pbf;
import { parseSpots } from "./lib/spots.mjs";

const Z = 14;
const LAYERS = ["poi", "place", "water_name", "park", "mountain_peak", "transportation_name", "waterway"];
const GENERIC = new Set([
  "beach", "playa", "praia", "plage", "bay", "point", "punta", "ponta", "pointe", "the", "de", "do", "da", "del", "la", "le", "el", "les", "of", "and",
  "north", "south", "east", "west", "head", "heads", "island", "isla", "ilha", "cape", "cabo", "capo", "port", "puerto", "porto", "saint", "san", "santa",
  "pier", "harbour", "rock", "rocks", "reef", "right", "left", "main", "break", "surf", "surfers", "peak", "shore", "coast", "new", "lighthouse",
]);
const R = 6_371_008.8;

const normalise = (text) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[ʻ'’`]/g, "").toLowerCase();
const words = (text) => normalise(text).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !GENERIC.has(w));
function haversine(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b[1] - a[1]) * rad) / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(((b[0] - a[0]) * rad) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function tileOf(lon, lat) {
  const n = 2 ** Z;
  const rad = (lat * Math.PI) / 180;
  return [Math.floor(((lon + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n)];
}

const tilejson = await (await fetch("https://tiles.openfreemap.org/planet")).json();
const template = tilejson.tiles[0];
const spots = parseSpots(fs.readFileSync(new URL("../data/spots.psv", import.meta.url), "utf8"));
const listNear = process.argv.includes("--near");
const only = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
let unmatched = 0;

for (const spot of spots) {
  if (only.length > 0 && !only.includes(spot.id)) continue;
  const [tx, ty] = tileOf(spot.lon, spot.lat);
  const wanted = new Set([...words(spot.name), ...words(spot.place.split(",")[0])]);
  /** @type {{ name: string, layer: string, metres: number, at: number[] }[]} */
  const named = [];
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      const n = 2 ** Z;
      const url = template.replace("{z}", Z).replace("{x}", (((tx + dx) % n) + n) % n).replace("{y}", ty + dy);
      const response = await fetch(url);
      if (!response.ok) continue;
      const buffer = new Uint8Array(await response.arrayBuffer());
      if (buffer.length === 0) continue;
      const vt = new VectorTile(new Pbf(buffer));
      for (const layerName of LAYERS) {
        const layer = vt.layers[layerName];
        if (!layer) continue;
        for (let i = 0; i < layer.length; i += 1) {
          const feature = layer.feature(i);
          const name = feature.properties.name_en || feature.properties["name:latin"] || feature.properties.name;
          if (typeof name !== "string") continue;
          const geometry = feature.toGeoJSON((((tx + dx) % n) + n) % n, ty + dy, Z).geometry;
          let coords = geometry.coordinates;
          while (Array.isArray(coords[0])) coords = coords[Math.floor(coords.length / 2)];
          named.push({ name, layer: layerName, metres: haversine([spot.lon, spot.lat], coords), at: coords });
        }
      }
    }
  }
  const matches = named.filter((f) => words(f.name).some((w) => wanted.has(w))).sort((a, b) => a.metres - b.metres);
  if (matches[0]) {
    const m = matches[0];
    console.log(`ok   ${spot.id.padEnd(18)} ${String(Math.round(m.metres)).padStart(5)} m  "${m.name}" (${m.layer}) at ${m.at[1].toFixed(4)}, ${m.at[0].toFixed(4)}`);
    if (listNear) {
      const near = [...new Map(named.sort((a, b) => a.metres - b.metres).map((f) => [f.name, f])).values()].slice(0, 14);
      console.log(`     nearby: ${near.map((f) => `${f.name} ${Math.round(f.metres)} m [${f.at[1].toFixed(4)}, ${f.at[0].toFixed(4)}]`).join("; ")}`);
    }
  } else {
    unmatched += 1;
    const near = [...new Map(named.sort((a, b) => a.metres - b.metres).map((f) => [f.name, f])).values()].slice(0, 7);
    console.log(`??   ${spot.id.padEnd(18)} no name match. Nearby: ${near.map((f) => `${f.name} ${Math.round(f.metres)} m`).join("; ") || "nothing named"}`);
  }
}
console.log(`\n${unmatched} without a name match.`);
