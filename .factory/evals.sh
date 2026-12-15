#!/usr/bin/env bash
# Evals: what "works" means for this project, measured, so the project manager can gate a release
# on numbers instead of impressions. The factory runs the default branch's copy of this file daily
# (pm.yml) on a read-only runner; unattended build runs cannot edit it, so the loop never grades
# itself. Every line records one check into $EVALS_OUT; see the factory's evals/README.md.
#
# Run it yourself:  FACTORY_EVALS=../factory/evals bash .factory/evals.sh && node ../factory/evals/bin/evals-report.mjs
#
# Check ids start with a department: dev, qa, data, geo, design, site, pm.
# --kind regression (default) must keep passing; --kind capability is a target you are climbing.
# No check here touches the network: tiles, the DEM and OpenStreetMap stay out, as in check.sh.
set -uo pipefail
E="${FACTORY_EVALS:-../factory/evals}/bin"
EVALS_OUT="$(realpath -m "${EVALS_OUT:-.factory-run/evals.json}")"
export EVALS_OUT
APP_DIR=.   # monorepo: the folder that holds package.json, e.g. apps/web
rm -f "$EVALS_OUT"
cd "$APP_DIR" || { echo "evals: no folder $APP_DIR" >&2; exit 0; }
export CI=true

# Design rules first: build:design (part of the build) rewrites design/dist, so check it is current before.
node "$E/run-check.mjs" --id design.tokens-current -- node design/scripts/build-surf.mjs --check
node "$E/run-check.mjs" --id design.colour-rules -- node --test design/test/surf.test.mjs
node "$E/run-check.mjs" --id design.no-raw-colours -- npm run lint

# Code: types, unit and data tests, then the build that the size budget and the page check read.
node "$E/run-check.mjs" --id dev.typecheck -- npm run typecheck
node "$E/run-check.mjs" --id qa.unit -- npx vitest run
node "$E/run-check.mjs" --id dev.build -- npm run build

# Geometry and coordinates of each dataset the app ships, each inside the extent its data really has.
# The breaks run from Hawaii (-159.5) to New Zealand (178.1) and from Tasmania (-43.2) to Lofoten (68.3).
node "$E/geo-check.mjs" --id geo.spots --file public/data/spots.geojson --bbox -170,-50,180,72 --min-features 131
# Natural Earth land: the whole globe, Antarctica included; nothing reaches past 84N.
node "$E/geo-check.mjs" --id geo.land --file public/data/land.geojson --bbox -180,-90,180,84
# Natural Earth reefs are tropical: the data spans 30S to 28.4N.
node "$E/geo-check.mjs" --id geo.reefs --file public/data/reefs.geojson --bbox -180,-31,180,31

# land.geojson and reefs.geojson are bare GeometryCollections, which geo-check counts as one feature,
# so the count that would catch a shrunken rebuild is taken here: one geometry per land part and reef line.
counts="$(node -e '
const fs = require("node:fs");
const n = (f) => { const g = JSON.parse(fs.readFileSync(f, "utf8")); return (g.geometries ?? g.features ?? []).length; };
process.stdout.write([n("public/data/land.geojson"), n("public/data/reefs.geojson")].join(" "));
' 2>/dev/null || echo "0 0")"
read -r land_n reef_n <<<"$counts"
if [ "${land_n:-0}" -ge 6000 ] && [ "${reef_n:-0}" -ge 1000 ]; then status=pass; else status=fail; fi
node "$E/record.mjs" --id data.collection-sizes --status "$status" --value "$land_n" \
  --threshold "land >= 6000, reefs >= 1000 geometries" \
  --evidence "public/data/land.geojson: ${land_n} polygons; public/data/reefs.geojson: ${reef_n} lines"

# The committed spots.geojson is what data/spots.psv and data/windows.json build today.
node "$E/run-check.mjs" --id data.spots-current -- npx vitest run test/spots.test.ts -t "is what public/data/spots.geojson was built from"

# Provenance of each shipped dataset: a NOTICE.md row naming its source, a licence, a pinned version or
# fetch date for data fetched from elsewhere, and a rebuild script that package.json runs.
# shellcheck disable=SC2016 # the ${...} below is JavaScript, not shell
prov="$(node -e '
const fs = require("node:fs");
const notice = fs.readFileSync("NOTICE.md", "utf8").split("\n").filter((l) => l.startsWith("|"));
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8")).scripts ?? {};
const licenceFile = fs.readdirSync(".").some((f) => /^(LICEN[CS]E|COPYING)(\.|$)/i.test(f));
const licence = /public domain|licen[cs]e|CC BY|ODbL|CC0|MIT|BSD|Apache/i;
const pinned = /\b\d{4}-\d{2}-\d{2}\b|\bv?\d+\.\d+\.\d+\b/;
const sets = [
  { file: "public/data/spots.geojson", key: "data/spots.psv", script: "build:spots", fetched: false },
  { file: "public/data/land.geojson", key: "land.geojson", script: "build:land", fetched: true },
  { file: "public/data/reefs.geojson", key: "reefs.geojson", script: "build:land", fetched: true },
];
const gaps = [];
for (const s of sets) {
  const row = notice.find((l) => l.includes(s.key));
  if (!row) { gaps.push(`${s.file}: no NOTICE.md row`); continue; }
  if (!licence.test(row) && !(licenceFile && !s.fetched)) gaps.push(`${s.file}: no licence (NOTICE row for ${s.key} names none, and the repo has no LICENSE file)`);
  if (s.fetched && !pinned.test(row)) gaps.push(`${s.file}: no pinned version or fetch date`);
  const cmd = pkg[s.script];
  const file = cmd && (cmd.match(/scripts\/[\w.-]+\.mjs/g) ?? []);
  if (!cmd || !file.length || !file.every((f) => fs.existsSync(f))) gaps.push(`${s.file}: no working npm run ${s.script}`);
}
process.stdout.write(`${gaps.length}\t${gaps.length ? gaps.join("; ") : `${sets.length} datasets: source, licence, version and rebuild script each written down`}`);
' 2>&1 || printf '1\tprovenance script failed')"
gap_n="${prov%%$'\t'*}"
if [ "$gap_n" = "0" ]; then status=pass; else status=fail; fi
node "$E/record.mjs" --id data.provenance --status "$status" --value "$gap_n" --threshold "0 gaps" --evidence "${prov#*$'\t'}"

# What a visitor downloads, gzip: the app script, the MapLibre worker (.mjs) and the CSS.
# 468.6 kB on 2026-12-13; the budget is that plus about 20 %. Lower it as you trim.
[ -d dist ] && node "$E/budget-check.mjs" --id site.bundle-budget --dir dist --ext .js,.mjs,.css --max-kb 570

# The page draws at phone and desktop size, with no console errors and no serious accessibility violation.
# Vite base "./" serves from the root of whatever folder holds dist/, so --base is /.
# .maplibregl-canvas appears only once MapLibre has created its WebGL canvas inside #map.
[ -d dist ] && node "$E/page-check.mjs" --dir dist --base / --prefix design.home --wait-for .maplibregl-canvas

# The owner's scenarios: the app driven with a fixed seed, clock and position (factory evals/DRIVE.md).
# Tiles and the DEM come from fixtures in .factory/scenarios, so this too stays off the network.
[ -d dist ] && [ -d .factory/scenarios ] && node "$E/drive.mjs" --dir dist --base / --scenarios .factory/scenarios --repeat 2

exit 0
