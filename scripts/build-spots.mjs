#!/usr/bin/env node
/** data/spots.psv + data/windows.json -> public/data/spots.geojson */
import fs from "node:fs";
import { parseSpots, toGeoJSON } from "./lib/spots.mjs";

const spots = parseSpots(fs.readFileSync(new URL("../data/spots.psv", import.meta.url), "utf8"));
const windows = JSON.parse(fs.readFileSync(new URL("../data/windows.json", import.meta.url), "utf8"));
fs.writeFileSync(new URL("../public/data/spots.geojson", import.meta.url), `${JSON.stringify(toGeoJSON(spots, windows))}\n`);
console.log(`Wrote public/data/spots.geojson: ${spots.length} breaks`);
