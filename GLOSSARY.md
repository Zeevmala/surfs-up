# Glossary

Names used in code, data and interface text. Use these; do not introduce a synonym.

| Term | Meaning |
| --- | --- |
| break | One surfable wave at one place: a row of `data/spots.psv`. In code a `SpotFeature`; in interface text a "break". |
| gazetteer | `data/spots.psv`, the curated list of breaks. |
| break type | What the wave breaks over: `reef`, `point`, `beach` or `rivermouth`. Drawn as diamond, triangle, circle, square. |
| wave direction | `L`, `R` or `LR`: the way the wave peels as the surfer sees it facing the shore. |
| swell direction | The compass point the swell that works best comes **from**, one of 16 points. `swellDeg` in degrees clockwise from north. |
| swell window | The open-water bearing nearest the swell direction, as seen from the break (`windowDeg`), and the 45° sector drawn around it. Computed from the DEM. |
| wrap | A swell window more than 20° away from the swell direction: the swell bends around a headland to reach the break. |
| season | The months a break is at its best, `months` as numbers 1 to 12. May wrap the year end (`11-3`). |
| in season | The break's season contains the chosen month. Out-of-season breaks are dimmed, not hidden. |
| level | 1 to 4: beginner, intermediate, advanced, expert. The level the break asks for on a good day. |
| tier | 1 to 3: label priority. Tier 1 labels first appear at zoom 1.5, tier 2 at 4, tier 3 at 6. |
| depth ramp | The nine sea colours from 0 m to −9 000 m, `depth` in the theme tokens. |
| land mask | Natural Earth land polygons drawn over the depth ramp up to zoom 9, so the coast is sharp where the DEM is coarse. |
| land cutoff | −7 m. Above it the depth ramp is transparent, so land below sea level is not painted as sea. |
| theme | `light` ("Lagoon") or `dark` ("Night swell"). |
| card | The panel's view of one selected break. |
