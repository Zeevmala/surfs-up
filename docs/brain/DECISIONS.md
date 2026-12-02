# Decisions

Decisions for this project, and why. Append; never edit an entry. To reverse one, add a new entry that names the one it replaces. Decisions that apply to every project live in the factory's `brain/DECISIONS.md`.

Format: `YYYY-MM-DD — decision. Why. (replaces YYYY-MM-DD, if it does)`

- 2026-12-02 — The basemap is OpenFreeMap vector tiles, the Terrain Tiles DEM and Natural Earth, styled by hand in `src/map/style.ts`, not Protomaps with the Cartowolf flavor adapter. Why: the sea must be shaded by depth in our own palette in two themes, which needs a `raster-dem` source and MapLibre's `color-relief` layer; and a Protomaps planet file needs object storage, which static-first hosting does not have. The Cartowolf tokens, components and colour lint are still used as they are.
- 2026-12-02 — Map and data colours live in a project token file, `design/tokens/surf.tokens.json`, with their own tests. Why: Cartowolf's basemap tokens describe a flat water colour; this map needs a nine-step depth ramp and marker colours tested against every step of it.
- 2026-12-02 — Generated data and tokens are committed. Why: the gate must run with no network, and a reviewer can read a data change in the diff. Tests fail when a generated file is stale.
- 2026-12-02 — The gazetteer is curated by hand, 131 breaks, with positions checked against OpenStreetMap names but no OpenStreetMap geometry copied. Why: the owner chose a curated list over a bulk import; and it keeps the data free of share-alike terms.
- 2026-12-02 — The depth ramp is transparent above −7 m, and sea means DEM elevation of 0 m or less. Why: SRTM stores the sea surface as 0, and polders and deltas a few metres below sea level must not be painted as water. Cost: land deeper than −7 m is tinted above zoom 9. Accepted and listed as a known limit.
- 2026-12-02 — The drawn swell window is the open-water bearing nearest the swell direction, computed from the DEM, not the swell direction itself. Why: drawn from the raw direction the sector crossed land at 24 breaks, which is wrong on its face. The card names both when they differ by more than 20°.
- 2026-12-02 — Break type is encoded by shape and colour together. Why: four hues cannot stay 0.08 OKLab apart under all three colour-vision simulations and also hold 3:1 on nine depth colours; shape carries the class when colour cannot.
- 2026-12-02 — Map labels use Noto Sans glyphs hosted with the app; the interface uses IBM Plex. Why: MapLibre needs signed-distance-field glyph files and none exist for IBM Plex yet. Listed as a follow-up.
- 2026-12-02 — IBM Plex latin-ext subsets are added in `design/fonts-ext/` beside the vendored Cartowolf fonts. Why: break names need ā, ī, ū and ñ, which the latin subset lacks. The vendored folder stays untouched.
- 2026-12-02 — MapLibre GL JS is pinned to 6.20.0. Why: `color-relief` and globe are recent; a minor upgrade changes rendering and must be looked at, not absorbed.
