import type { ExpressionSpecification, FilterSpecification, GeoJSONSource, LayerSpecification, Map as MapLibreMap } from "maplibre-gl";
import { surf, withAlpha } from "../theme";
import type { RegionId, SpotCollection, ThemeId } from "../types";
import { addIcons } from "./icons";
import { SOURCES } from "./style";
import { EMPTY_SWELL } from "./swell";

export const SPOT_LAYER = "spots";
const LABEL_LAYERS = ["spot-labels-3", "spot-labels-2", "spot-labels-1"] as const;
const SELECTED_LAYERS = ["spot-selected-ring", "spot-selected", "spot-selected-label"] as const;

/** Tier 1 labels from the globe view; tiers 2 and 3 join as the map zooms in. */
const LABEL_MINZOOM: Record<1 | 2 | 3, number> = { 1: 1.5, 2: 4, 3: 6 };

export interface SpotFilter {
  /** 1 to 12, or 0 for the whole year. */
  month: number;
  region: RegionId | "all";
  selectedId: string | null;
}

function inSeason(month: number): ExpressionSpecification {
  return month === 0 ? ["literal", true] : ["in", `|${month}|`, ["get", "ms"]];
}

function regionFilter(region: SpotFilter["region"]): ExpressionSpecification {
  return region === "all" ? ["literal", true] : ["==", ["get", "region"], region];
}

const byTier = (t1: number, t2: number, t3: number): ExpressionSpecification => ["match", ["get", "tier"], 1, t1, 2, t2, t3];

/** Add sources, images and layers for the breaks and the swell window. Idempotent per style. */
export function addSpotLayers(map: MapLibreMap, theme: ThemeId, spots: SpotCollection): void {
  const t = surf[theme];
  addIcons(map, theme);
  if (!map.getSource(SOURCES.spots)) map.addSource(SOURCES.spots, { type: "geojson", data: spots, promoteId: "id" });
  if (!map.getSource(SOURCES.swell)) map.addSource(SOURCES.swell, { type: "geojson", data: EMPTY_SWELL });

  const label = (tier: 1 | 2 | 3): LayerSpecification => ({
    id: `spot-labels-${tier}`,
    type: "symbol",
    source: SOURCES.spots,
    minzoom: LABEL_MINZOOM[tier],
    layout: {
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Medium"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 1.5, tier === 1 ? 11 : 10.5, 8, tier === 1 ? 14 : 12.5, 12, 15],
      "text-variable-anchor": ["top", "bottom", "left", "right", "top-left", "top-right"],
      "text-radial-offset": ["interpolate", ["linear"], ["zoom"], 1.5, 0.55, 10, 0.95],
      "text-justify": "auto",
      "text-max-width": 8,
      "text-padding": 4,
      "text-optional": true,
    },
    paint: { "text-color": t.map.label, "text-halo-color": withAlpha(t.map["label-halo"], 0.92), "text-halo-width": 1.6, "text-halo-blur": 0.4 },
  });

  const layers: LayerSpecification[] = [
    {
      id: "swell-window",
      type: "fill",
      source: SOURCES.swell,
      filter: ["==", ["get", "kind"], "window"],
      paint: { "fill-color": t.data.swell, "fill-opacity": theme === "dark" ? 0.14 : 0.22 },
    },
    {
      id: "swell-fronts",
      type: "line",
      source: SOURCES.swell,
      filter: ["==", ["get", "kind"], "front"],
      layout: { "line-cap": "round" },
      paint: {
        "line-color": t.data["swell-line"],
        "line-width": ["interpolate", ["linear"], ["zoom"], 8, 1, 12, 2.2],
        "line-opacity": ["*", ["get", "a"], 0.75],
      },
    },
    {
      id: SPOT_LAYER,
      type: "symbol",
      source: SOURCES.spots,
      layout: {
        "icon-image": ["concat", "spot-", ["get", "type"]],
        "icon-size": ["interpolate", ["linear"], ["zoom"], 1, byTier(0.42, 0.32, 0.26), 6, byTier(0.62, 0.52, 0.46), 11, byTier(0.82, 0.74, 0.68)],
        "icon-allow-overlap": true,
        // Markers always draw, and basemap labels give way to them.
        "icon-ignore-placement": false,
        "symbol-sort-key": ["-", 4, ["get", "tier"]],
      },
    },
    label(3),
    label(2),
    label(1),
    {
      id: "spot-selected-ring",
      type: "circle",
      source: SOURCES.spots,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 11, 11, 17],
        "circle-color": withAlpha(t.data.casing, 0.35),
        "circle-stroke-color": t.data.selection,
        "circle-stroke-width": 2,
      },
    },
    {
      id: "spot-selected",
      type: "symbol",
      source: SOURCES.spots,
      layout: {
        "icon-image": ["concat", "spot-", ["get", "type"]],
        "icon-size": ["interpolate", ["linear"], ["zoom"], 1, 0.6, 11, 0.9],
        "icon-allow-overlap": true,
        "icon-ignore-placement": false,
      },
    },
    {
      id: "spot-selected-label",
      type: "symbol",
      source: SOURCES.spots,
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Medium"],
        "text-size": 15,
        "text-variable-anchor": ["top", "bottom", "left", "right"],
        "text-radial-offset": 1.5,
        "text-justify": "auto",
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: { "text-color": t.map.label, "text-halo-color": t.map["label-halo"], "text-halo-width": 2 },
    },
  ];
  for (const layer of layers) if (!map.getLayer(layer.id)) map.addLayer(layer);
}

/** Apply the season, region and selection to the layers. */
export function applySpotFilter(map: MapLibreMap, filter: SpotFilter): void {
  if (!map.getLayer(SPOT_LAYER)) return;
  const region = regionFilter(filter.region);
  const season = inSeason(filter.month);
  const notSelected: ExpressionSpecification = ["!=", ["get", "id"], filter.selectedId ?? ""];
  map.setFilter(SPOT_LAYER, ["all", region, notSelected] as FilterSpecification);
  map.setPaintProperty(SPOT_LAYER, "icon-opacity", ["case", season, 1, 0.28]);
  for (const id of LABEL_LAYERS) map.setFilter(id, ["all", region, season, notSelected, ["==", ["get", "tier"], Number(id.slice(-1))]] as FilterSpecification);
  const selected: FilterSpecification = ["==", ["get", "id"], filter.selectedId ?? ""];
  for (const id of SELECTED_LAYERS) map.setFilter(id, selected);
}

export function setSwell(map: MapLibreMap, data: GeoJSON.FeatureCollection): void {
  (map.getSource(SOURCES.swell) as GeoJSONSource | undefined)?.setData(data);
}
