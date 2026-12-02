# Review checklist (Surf's Up)

A violation of any item is a blocking finding.

- Coordinates: every array is `[lon, lat]`, WGS 84 (EPSG:4326), for MapLibre and GeoJSON. `data/spots.psv` stores `lat|lon`; the only place that order is converted is `toGeoJSON` in `scripts/lib/spots.mjs`.
- Distances, bearings, arcs and sectors come from `src/lib/geo.ts` (great circle on a sphere of radius 6 371 008.8 m). No arithmetic on raw degrees.
- Anything drawn near 180° is tested across the antimeridian. Longitudes are left unwrapped inside one geometry.
- No colour is written by hand in `src/` or `index.html`. Map and data colours come from `design/tokens/surf.tokens.json`, interface colours from `--cw-*`. `npm run lint` enforces it; a `cw-allow-color` marker needs a reason a reviewer accepts.
- A changed colour token keeps `design/test/surf.test.mjs` green without loosening a threshold.
- `public/data/*.geojson`, `data/windows.json` and `design/dist/*` are generated. A change to them comes with the change to their source and the script that built them, never by hand.
- A new or moved break in `data/spots.psv` was checked with `npm run verify:spots` and `npm run build:windows`, and the pull request quotes what they printed.
- No API key or token. The basemap sources are keyless; a source that needs a key needs a design first.
- Text from data is appended as text nodes (`h()` in `src/ui/dom.ts`). No `innerHTML`, no `setHTML`.
- Every tile, DEM and data source on screen is credited in the attribution control and in `NOTICE.md`.
- Interface text follows the factory's `brain/VOICE.md`: sentence case, no emoji, no claim the code cannot prove.
- A new dependency is justified in the commit message and does not duplicate one already installed.
