# Sources and licences

| What | Where | Licence and credit |
| --- | --- | --- |
| Vector tiles | fetched from `tiles.openfreemap.org` | Data © OpenStreetMap contributors, ODbL 1.0. Schema © OpenMapTiles, CC BY 4.0. Served by OpenFreeMap. |
| Elevation and depth | fetched from Terrain Tiles on AWS (`elevation-tiles-prod`) | Mapzen/Tilezen Joerd. ETOPO1 (NOAA, public domain) below sea level; SRTM (NASA/USGS, public domain) and other sources on land, listed in Joerd's `docs/attribution.md`. |
| Land and reefs | `public/data/land.geojson`, `reefs.geojson` | Natural Earth 5.1.2, public domain. Simplified with mapshaper. |
| Map label glyphs | `public/fonts/` | Noto Sans, SIL Open Font License 1.1. Glyph files from protomaps/basemaps-assets. |
| Interface fonts | `design/cartowolf/fonts/`, `design/fonts-ext/` | IBM Plex, SIL Open Font License 1.1 (`design/cartowolf/licenses/`). Files from Fontsource 5.3.0. |
| Design system | `design/cartowolf/` | Cartowolf, from the factory repository at the commit in `design/cartowolf/VERSION`. Its own third-party material is in `design/cartowolf/NOTICE.md`. |
| Map library | `node_modules/maplibre-gl` | MapLibre GL JS 6.20.0, BSD-3-Clause. |
| Break list | `data/spots.psv` | Compiled for this project. Positions were compared with OpenStreetMap names; no OpenStreetMap geometry is included. |

The map shows the on-screen credits in its attribution control.
