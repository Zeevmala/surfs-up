# Surf's Up

**Live map: [zeevmala.github.io/surfs-up](https://zeevmala.github.io/surfs-up/)**

A web map of 131 surf breaks on a globe of the seafloor. The sea is shaded by depth, the land stays quiet, and each break is marked by what it breaks over: reef, point, beach or river mouth.

Pick a month and the breaks out of season dim. Pick a break and the map flies to it and draws its swell window, the stretch of open water its best swell arrives through.

Static site: MapLibre GL JS 6, Vite, strict TypeScript. No backend, no API key.

## Run it

```sh
npm ci
npm run dev                # http://localhost:5173
bash .factory/check.sh     # the gate: token check, lint, typecheck, tests, build
```

Node 22.18 or later. The gate needs no network. The map itself loads tiles from OpenFreeMap and Terrain Tiles on AWS.

## What is measured

- 131 breaks: 51 reef, 45 point, 31 beach, 4 river mouth, in nine regions.
- 16 design tests on the two colour themes (contrast, colour-vision simulation, ramp order) and 64 unit, property, data and document tests. The property tests draw 500 generated cases each, with a fixed seed.
- Every break has sea and land within 2.5 km and an open-water ray to 8.5 km within 120° of its swell direction, checked against the elevation model. At 14 breaks the swell wraps in from more than 20° off its direction.
- Build output 7.0 MB (bytes of every file in `dist/`), of which 2.8 MB is land and reef geometry, 1.7 MB is label glyphs, 2.0 MB is script, styles and interface fonts, and 0.4 MB is the preview image. The script is 305 kB gzipped.

## What it is not

- Not a forecast. Season, swell direction and level are editorial summaries.
- Not a chart. Depth comes from ETOPO1, about 1.8 km per cell; it shows the setting of a break, not its reef.
- Not complete. The list is curated. Add a break by adding a line to `data/spots.psv`, then `npm run verify:spots` and `npm run build:windows`.

Known limits and the reasoning behind the basemap are in [the design](docs/designs/2026-12-02-surf-map.md). Decisions are in [docs/brain/DECISIONS.md](docs/brain/DECISIONS.md).

## Publish

`.github/workflows/pages.yml` runs the gate and deploys `dist/` to [zeevmala.github.io/surfs-up](https://zeevmala.github.io/surfs-up/) on every push to `main`. In the repository settings set Pages > Source to "GitHub Actions".

## Credits

Map data © OpenStreetMap contributors, © OpenMapTiles, served by OpenFreeMap. Elevation from Terrain Tiles (ETOPO1, NOAA; SRTM, USGS). Land and reefs from Natural Earth. Fonts: IBM Plex and Noto Sans. Full list in [NOTICE.md](NOTICE.md).

## Licence

The code and the gazetteer are under the [MIT licence](LICENSE). Map data, elevation, Natural Earth geometry and the fonts keep their own terms, listed in [NOTICE.md](NOTICE.md).
