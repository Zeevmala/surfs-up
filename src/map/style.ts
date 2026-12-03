import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import { surf, withAlpha } from "../theme";
import type { ThemeId } from "../types";

/**
 * The basemap, generated from the theme tokens. Nothing here names a colour.
 *
 * Stack, bottom to top (Cartowolf order): land background, ocean fill, depth relief,
 * low-zoom land mask, land cover, inland water, built areas, hillshade, roads, coast,
 * reefs, boundaries, labels. Data layers are added above by spots-layer.ts.
 *
 * Sources and their CRS:
 * - dem: Terrain Tiles on AWS (terrarium encoding, Web Mercator tiles). Ocean values are ETOPO1,
 *   a 1 arc-minute grid, so depth detail is real to about zoom 7 and is shown interpolated beyond that.
 * - ofm: OpenFreeMap vector tiles, OpenMapTiles schema, from OpenStreetMap.
 * - land, reefs: Natural Earth 1:10m, EPSG:4326 GeoJSON. Used as the land mask below LAND_MASK_FADE.
 */

export const SOURCES = { dem: "dem", ofm: "ofm", land: "land", reefs: "reefs", spots: "spots", swell: "swell" } as const;

/** The first data layer goes directly above this basemap layer, so place labels stay below spot symbols. */
export const TOP_BASEMAP_LAYER = "place-town";

/** Natural Earth is too coarse to be the coast past these zooms; OpenStreetMap takes over. */
const LAND_MASK_FADE: [number, number] = [8, 9];

/** Elevation in metres above which the depth relief is not drawn. See depthRamp. */
const LAND_CUTOFF_M = -7;

const DEM_ATTRIBUTION =
  '<a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Terrain Tiles</a> (ETOPO1, NOAA; SRTM, USGS)';
const NE_ATTRIBUTION = '<a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>';

const NAME: ExpressionSpecification = ["coalesce", ["get", "name_en"], ["get", "name:latin"], ["get", "name"]];

function assetUrl(path: string): string {
  // The glyph template keeps its {fontstack} and {range} braces, so the path is appended, not parsed.
  return `${new URL(import.meta.env.BASE_URL, window.location.href).href}${path}`;
}

/** Depth ramp for the color-relief layer: tokens by elevation, land transparent. */
export function depthRamp(theme: ThemeId): ExpressionSpecification {
  const colors = surf[theme].depth;
  const stops: (number | string)[] = [];
  for (let i = surf.depthStops.length - 1; i >= 1; i -= 1) stops.push(surf.depthStops[i] as number, colors[i] as string);
  const shallow = colors[0] as string;
  // CRS/vertical datum note: land below sea level (polders, deltas) would read as shallow water, and past the
  // land-mask zooms nothing covers it. The relief is therefore transparent above LAND_CUTOFF_M; true sea in that
  // band shows the "ocean" fill beneath, which has the same colour. Deeper inland basins remain a known limit.
  stops.push(LAND_CUTOFF_M, withAlpha(shallow, 0));
  return ["interpolate", ["linear"], ["elevation"], ...stops] as unknown as ExpressionSpecification;
}

export function buildStyle(theme: ThemeId): StyleSpecification {
  const t = surf[theme];
  const m = t.map;
  const shallow = t.depth[0] as string;
  const dark = theme === "dark";

  const waterLabel = {
    "text-color": m["label-water"],
    "text-halo-color": withAlpha(m["label-water-halo"], 0.85),
    "text-halo-width": 1.2,
    "text-halo-blur": 0.6,
  };
  // Above zoom 8 a sea name sits on pale coastal water, where light text on a blue halo smears.
  const SHALLOW_LABEL_ZOOM = 8;
  const coastalWaterLabel = {
    "text-color": ["step", ["zoom"], m["label-water"], SHALLOW_LABEL_ZOOM, m["label-shallow"]],
    "text-halo-color": ["step", ["zoom"], withAlpha(m["label-water-halo"], 0.85), SHALLOW_LABEL_ZOOM, withAlpha(m["label-shallow-halo"], 0.85)],
    "text-halo-width": 1.2,
    "text-halo-blur": 0.6,
  } satisfies NonNullable<Extract<LayerSpecification, { type: "symbol" }>["paint"]>;
  const landLabel = (color: string) => ({ "text-color": color, "text-halo-color": m["label-halo"], "text-halo-width": 1.5 });

  const layers: LayerSpecification[] = [
    { id: "background", type: "background", paint: { "background-color": m.land } },
    {
      id: "ocean",
      type: "fill",
      source: SOURCES.ofm,
      "source-layer": "water",
      filter: ["==", ["get", "class"], "ocean"],
      paint: { "fill-color": shallow, "fill-antialias": false },
    },
    {
      id: "depth",
      type: "color-relief",
      source: SOURCES.dem,
      paint: { "color-relief-color": depthRamp(theme), "color-relief-opacity": 1 },
    },
    {
      id: "land-mask",
      type: "fill",
      source: SOURCES.land,
      maxzoom: LAND_MASK_FADE[1],
      paint: {
        "fill-color": m.land,
        "fill-antialias": false,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], LAND_MASK_FADE[0], 1, LAND_MASK_FADE[1], 0],
      },
    },
    {
      id: "landcover-green",
      type: "fill",
      source: SOURCES.ofm,
      "source-layer": "landcover",
      minzoom: 3,
      filter: ["in", ["get", "class"], ["literal", ["wood", "grass", "wetland"]]],
      paint: { "fill-color": m.greenspace, "fill-antialias": false, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 3, 0.35, 9, 0.7] },
    },
    {
      id: "landcover-ice",
      type: "fill",
      source: SOURCES.ofm,
      "source-layer": "landcover",
      filter: ["==", ["get", "class"], "ice"],
      paint: { "fill-color": m.ice, "fill-antialias": false },
    },
    {
      id: "landcover-sand",
      type: "fill",
      source: SOURCES.ofm,
      "source-layer": "landcover",
      minzoom: 8,
      filter: ["==", ["get", "class"], "sand"],
      paint: { "fill-color": m.sand, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0.5, 11, 1] },
    },
    {
      id: "built",
      type: "fill",
      source: SOURCES.ofm,
      "source-layer": "landuse",
      minzoom: 9,
      filter: ["in", ["get", "class"], ["literal", ["residential", "commercial", "industrial", "retail"]]],
      paint: { "fill-color": m.built, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.4, 12, 0.8] },
    },
    {
      id: "lakes",
      type: "fill",
      source: SOURCES.ofm,
      "source-layer": "water",
      filter: ["!=", ["get", "class"], "ocean"],
      paint: { "fill-color": m.lake },
    },
    {
      id: "rivers",
      type: "line",
      source: SOURCES.ofm,
      "source-layer": "waterway",
      minzoom: 8,
      filter: ["in", ["get", "class"], ["literal", ["river", "canal"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": m.lake, "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.6, 14, 3] },
    },
    {
      id: "hillshade",
      type: "hillshade",
      source: SOURCES.dem,
      paint: {
        "hillshade-illumination-direction": 315,
        "hillshade-illumination-anchor": "map",
        "hillshade-exaggeration": ["interpolate", ["linear"], ["zoom"], 0, 0.55, 5, 0.42, 8, 0.3, 12, 0.2],
        "hillshade-shadow-color": withAlpha(m.shade, dark ? 0.75 : 0.5),
        "hillshade-highlight-color": withAlpha(m.light, dark ? 0.22 : 0.45),
        "hillshade-accent-color": withAlpha(m.shade, dark ? 0.5 : 0.25),
      },
    },
    {
      id: "road-casing",
      type: "line",
      source: SOURCES.ofm,
      "source-layer": "transportation",
      minzoom: 11,
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary", "secondary"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": m["road-casing"], "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 11, 1.6, 15, 9] },
    },
    {
      id: "road",
      type: "line",
      source: SOURCES.ofm,
      "source-layer": "transportation",
      minzoom: 8,
      filter: [
        "<=",
        ["match", ["get", "class"], ["motorway", "trunk"], 8, ["primary", "secondary"], 10, ["tertiary", "minor", "pier"], 12, 99],
        ["zoom"],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": m.road,
        // Streets are context, not content: they stay thin and partly transparent so the land recedes.
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0.5, 11, ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], 1, 0.6]],
        "line-width": [
          "interpolate",
          ["exponential", 1.5],
          ["zoom"],
          8,
          0.5,
          11,
          ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], 1, 0.4],
          15,
          ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], 6, 2.5],
        ],
      },
    },
    {
      id: "coast-low",
      type: "line",
      source: SOURCES.land,
      maxzoom: LAND_MASK_FADE[1],
      layout: { "line-join": "round" },
      paint: {
        "line-color": m.coast,
        "line-width": ["interpolate", ["linear"], ["zoom"], 0, 0.3, 5, 0.7, 8, 0.9],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], LAND_MASK_FADE[0] - 0.5, 0.8, LAND_MASK_FADE[0] + 0.3, 0],
      },
    },
    {
      id: "coast-high",
      type: "line",
      source: SOURCES.ofm,
      "source-layer": "water",
      minzoom: LAND_MASK_FADE[0],
      filter: ["==", ["get", "class"], "ocean"],
      layout: { "line-join": "round" },
      paint: {
        "line-color": m.coast,
        "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.9, 14, 1.4],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], LAND_MASK_FADE[0] + 0.3, 0, LAND_MASK_FADE[1], 0.8],
      },
    },
    {
      id: "reefs",
      type: "line",
      source: SOURCES.reefs,
      minzoom: 3,
      maxzoom: 10,
      layout: { "line-cap": "round" },
      paint: {
        "line-color": withAlpha(m.light, dark ? 0.55 : 0.9),
        "line-width": ["interpolate", ["linear"], ["zoom"], 3, 0.6, 9, 1.6],
        "line-dasharray": [0.2, 2],
      },
    },
    {
      id: "boundary",
      type: "line",
      source: SOURCES.ofm,
      "source-layer": "boundary",
      minzoom: 2,
      filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]],
      paint: {
        "line-color": m.boundary,
        "line-opacity": 0.7,
        "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.4, 8, 1],
        "line-dasharray": [3, 2],
      },
    },
    {
      id: "water-name-ocean",
      type: "symbol",
      source: SOURCES.ofm,
      "source-layer": "water_name",
      filter: ["all", ["==", ["geometry-type"], "Point"], ["==", ["get", "class"], "ocean"]],
      layout: {
        "text-field": NAME,
        "text-font": ["Noto Sans Italic"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 1, 13, 5, 19],
        "text-letter-spacing": 0.28,
        "text-max-width": 6,
        "text-transform": "uppercase",
      },
      paint: { ...waterLabel, "text-opacity": 0.92 },
    },
    {
      id: "water-name-sea",
      type: "symbol",
      source: SOURCES.ofm,
      "source-layer": "water_name",
      minzoom: 3,
      filter: ["all", ["==", ["geometry-type"], "Point"], ["in", ["get", "class"], ["literal", ["sea", "bay", "strait"]]]],
      layout: {
        "text-field": NAME,
        "text-font": ["Noto Sans Italic"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 3, 11, 9, 14],
        "text-letter-spacing": 0.12,
        "text-max-width": 7,
      },
      paint: coastalWaterLabel,
    },
    {
      id: "place-country",
      type: "symbol",
      source: SOURCES.ofm,
      "source-layer": "place",
      minzoom: 2,
      maxzoom: 8,
      filter: ["==", ["get", "class"], "country"],
      layout: {
        "text-field": NAME,
        "text-font": ["Noto Sans Medium"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 2, 10, 6, 13],
        "text-letter-spacing": 0.14,
        "text-transform": "uppercase",
        "text-max-width": 7,
        "symbol-sort-key": ["get", "rank"],
      },
      paint: { ...landLabel(m["label-muted"]), "text-opacity": 0.85 },
    },
    {
      id: "place-city",
      type: "symbol",
      source: SOURCES.ofm,
      "source-layer": "place",
      minzoom: 5,
      filter: ["all", ["==", ["get", "class"], "city"], ["<=", ["coalesce", ["get", "rank"], 99], ["step", ["zoom"], 3, 7, 6, 9, 99]]],
      layout: {
        "text-field": NAME,
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 5, 10.5, 12, 14],
        "text-max-width": 8,
        "symbol-sort-key": ["get", "rank"],
      },
      paint: landLabel(m["label-muted"]),
    },
    {
      id: TOP_BASEMAP_LAYER,
      type: "symbol",
      source: SOURCES.ofm,
      "source-layer": "place",
      minzoom: 10,
      filter: ["in", ["get", "class"], ["literal", ["town", "village", "suburb", "island"]]],
      layout: {
        "text-field": NAME,
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 10, 10.5, 14, 13],
        "text-max-width": 8,
        "symbol-sort-key": ["get", "rank"],
      },
      paint: landLabel(m["label-muted"]),
    },
  ];

  return {
    version: 8,
    name: `Surf's Up (${theme})`,
    projection: { type: "globe" },
    glyphs: assetUrl("fonts/{fontstack}/{range}.pbf"),
    sky: {
      "sky-color": m.atmosphere,
      "horizon-color": m.atmosphere,
      "fog-color": m.atmosphere,
      "sky-horizon-blend": 0.6,
      "horizon-fog-blend": 0.6,
      "fog-ground-blend": 0.9,
      "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, dark ? 0.9 : 0.7, 5, 0.4, 7, 0],
    },
    sources: {
      [SOURCES.dem]: {
        type: "raster-dem",
        tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 10,
        attribution: DEM_ATTRIBUTION,
      },
      [SOURCES.ofm]: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      [SOURCES.land]: { type: "geojson", data: assetUrl("data/land.geojson"), maxzoom: 9, tolerance: 0.5, attribution: NE_ATTRIBUTION },
      [SOURCES.reefs]: { type: "geojson", data: assetUrl("data/reefs.geojson"), maxzoom: 9 },
    },
    layers,
  };
}
