#!/usr/bin/env node
/**
 * Builds the low-zoom land mask and the reef lines from Natural Earth 1:10m (public domain).
 * Sources are fetched into .cache/ (not committed); outputs go to public/data/.
 * Natural Earth is EPSG:4326 and stays so. Simplification is Visvalingam, weighted, in mapshaper.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mapshaper from "mapshaper";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson";
const CACHE = path.join(ROOT, ".cache");

/** @param {string} name */
async function fetchLayer(name) {
  const file = path.join(CACHE, `${name}.geojson`);
  if (!fs.existsSync(file)) {
    const response = await fetch(`${BASE}/${name}.geojson`);
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    fs.mkdirSync(CACHE, { recursive: true });
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  return file;
}

const land = await fetchLayer("ne_10m_land");
const islands = await fetchLayer("ne_10m_minor_islands");
const reefs = await fetchLayer("ne_10m_reefs");
const out = path.join(ROOT, "public", "data");

await mapshaper.runCommands(
  `-i ${land} ${islands} combine-files -merge-layers force -drop fields=* -explode -simplify weighted 28% keep-shapes -clean -o ${out}/land.geojson precision=0.001 force`,
);
await mapshaper.runCommands(`-i ${reefs} -drop fields=* -simplify 40% -o ${out}/reefs.geojson precision=0.001 force`);
for (const name of ["land.geojson", "reefs.geojson"]) console.log(`${name}: ${(fs.statSync(path.join(out, name)).size / 1e6).toFixed(2)} MB`);
