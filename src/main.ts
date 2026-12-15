import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "../design/cartowolf/fonts.css";
import "../design/fonts-ext/fonts-ext.css";
import "../design/cartowolf/tokens.css";
import "../design/cartowolf/bundle.css";
import "../design/dist/tokens.surf.css";
import "./styles.css";
import { BREAK_LABEL } from "./map/icons";
import { SPOT_LAYER, addSpotLayers, applySpotFilter, setSwell } from "./map/spots-layer";
import { buildStyle } from "./map/style";
import { EMPTY_SWELL, swellWindow } from "./map/swell";
import { currentTheme, restoreTheme, setTheme } from "./theme";
import type { LonLat, RegionId, SpotCollection, SpotFeature } from "./types";
import { renderControls, renderLegend, renderSeason } from "./ui/chrome";
import { REGION_LABEL } from "./ui/labels";
import { inSeason, renderPanel, visibleSpots, type PanelState } from "./ui/panel";

const SPOT_ZOOM = 11.2;
const PHONE = window.matchMedia("(max-width: 960px)");
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)");
/** Degrees of longitude per second the globe drifts before the first interaction. */
const IDLE_SPIN_DEG_PER_S = 2.2;
/** Milliseconds for one wave front to take the place of the next. */
const SWELL_PERIOD_MS = 2400;

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
}

interface AppState extends PanelState {
  legendOpen: boolean;
}

function readHash(): { spot: string | null; month: number | null; region: string | null } {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const m = params.get("m");
  const month = m !== null && /^\d{1,2}$/.test(m) && Number(m) <= 12 ? Number(m) : null;
  return { spot: params.get("spot"), month, region: params.get("r") };
}

async function start(): Promise<void> {
  restoreTheme();
  maplibregl.setWorkerUrl(workerUrl);

  const response = await fetch(`${import.meta.env.BASE_URL}data/spots.geojson`);
  if (!response.ok) throw new Error(`Could not load the breaks: HTTP ${response.status}`);
  const collection = (await response.json()) as SpotCollection;
  const byId = new Map<string, SpotFeature>(collection.features.map((spot) => [spot.properties.id, spot]));

  const hash = readHash();
  const state: AppState = {
    spots: collection.features,
    month: hash.month ?? new Date().getMonth() + 1,
    region: hash.region !== null && hash.region in REGION_LABEL ? (hash.region as RegionId) : "all",
    query: "",
    selected: hash.spot ? (byId.get(hash.spot) ?? null) : null,
    legendOpen: !PHONE.matches,
  };

  const panel = element("panel");
  const panelBody = element("panel-body");
  const legend = element("legend");
  const tooltip = element("tooltip");
  element("brand-line").textContent = `${collection.features.length} breaks worth crossing an ocean for`;

  /** The zoom at which the globe fills the free part of the window. */
  const worldZoom = () => (PHONE.matches ? 1.25 : Math.min(2.9, Math.max(1.6, Math.log2(window.innerHeight / 215))));
  const padding = (): maplibregl.PaddingOptions =>
    PHONE.matches
      ? { top: 64, bottom: panel.offsetHeight, left: 0, right: 0 }
      : { top: 0, bottom: 0, left: panel.offsetWidth + 16, right: 0 };

  const map = new maplibregl.Map({
    container: "map",
    style: buildStyle(currentTheme()),
    center: state.selected ? (state.selected.geometry.coordinates as LonLat) : [-150, 12],
    zoom: state.selected ? SPOT_ZOOM : worldZoom(),
    minZoom: 0.8,
    maxZoom: 15,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
  });
  map.setPadding(padding());
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new maplibregl.AttributionControl({ compact: PHONE.matches }), "bottom-right");
  // On a phone the attribution starts folded behind its button, so it does not cover the map.
  if (PHONE.matches) {
    void map.once("load", () => {
      const attribution = map.getContainer().querySelector(".maplibregl-ctrl-attrib");
      attribution?.classList.remove("maplibregl-compact-show");
      attribution?.removeAttribute("open");
    });
  }
  (window as unknown as { __map: maplibregl.Map }).__map = map;
  // Test hook for the factory's scenario driver (evals/DRIVE.md); present only when the driver sets __FACTORY__.
  if ((window as unknown as { __FACTORY__?: unknown }).__FACTORY__) {
    (window as unknown as { __factory: { state: () => unknown } }).__factory = {
      state: () => {
        const center = map.getCenter();
        return {
          loaded: map.loaded(),
          month: state.month,
          region: state.region,
          query: state.query,
          selected: state.selected?.properties.id ?? null,
          visible: visibleSpots(state).length,
          theme: currentTheme(),
          legendOpen: state.legendOpen,
          center: [Number(center.lng.toFixed(4)), Number(center.lat.toFixed(4))],
          zoom: Number(map.getZoom().toFixed(2)),
        };
      },
    };
  }

  // ----- camera -----
  let interacted = state.selected !== null;
  const stopSpin = () => {
    interacted = true;
  };
  for (const type of ["pointerdown", "wheel", "keydown", "touchstart"]) window.addEventListener(type, stopSpin, { once: true, passive: true });

  const flyToSpot = (spot: SpotFeature) => {
    const target = { center: spot.geometry.coordinates as LonLat, zoom: Math.max(map.getZoom(), SPOT_ZOOM) };
    if (REDUCED_MOTION.matches) map.jumpTo(target);
    else map.flyTo({ ...target, curve: 1.5, speed: 0.9, maxDuration: 6500 });
  };
  const flyToWorld = () => {
    const target = { center: [map.getCenter().lng, 12] as LonLat, zoom: worldZoom() };
    if (REDUCED_MOTION.matches) map.jumpTo(target);
    else map.flyTo({ ...target, curve: 1.3, speed: 1.1 });
  };

  // ----- drawing -----
  const writeHash = () => {
    const params = new URLSearchParams();
    if (state.selected) params.set("spot", state.selected.properties.id);
    params.set("m", String(state.month));
    if (state.region !== "all") params.set("r", state.region);
    window.history.replaceState(null, "", `#${params.toString()}`);
  };

  const drawSwell = (phase = 0) => {
    if (!map.getSource("swell")) return;
    const spot = state.selected;
    setSwell(map, spot ? swellWindow(spot.geometry.coordinates as LonLat, spot.properties.windowDeg, phase) : EMPTY_SWELL);
  };

  const actions = {
    select(id: string | null) {
      stopSpin();
      state.selected = id ? (byId.get(id) ?? null) : null;
      draw();
      if (state.selected) {
        flyToSpot(state.selected);
        panelBody.querySelector<HTMLElement>("#card-title")?.focus({ preventScroll: true });
      }
    },
    setRegion(region: RegionId | "all") {
      state.region = region;
      draw();
    },
    setQuery(query: string) {
      state.query = query;
      renderPanel(panelBody, state, actions);
    },
    step(delta: 1 | -1) {
      const tour = visibleSpots({ ...state, query: "" });
      const pool = tour.length > 0 ? tour : state.spots;
      const index = state.selected ? pool.indexOf(state.selected) : -1;
      const next = pool[(index + delta + pool.length) % pool.length];
      if (next) actions.select(next.properties.id);
    },
    async copyLink(): Promise<boolean> {
      try {
        await navigator.clipboard.writeText(window.location.href);
        return true;
      } catch {
        return false;
      }
    },
  };

  const setMonth = (month: number) => {
    state.month = month;
    draw();
  };

  function draw(): void {
    renderPanel(panelBody, state, actions);
    renderSeason(element("season"), { month: state.month, inSeason: state.spots.filter((spot) => inSeason(spot, state.month)).length, total: state.spots.length }, setMonth);
    applySpotFilter(map, { month: state.month, region: state.region, selectedId: state.selected?.properties.id ?? null });
    drawSwell();
    writeHash();
    document.title = state.selected ? `${state.selected.properties.name} · Surf's Up` : "Surf's Up: the world's surf breaks on a map of the seafloor";
  }

  const drawControls = () =>
    renderControls(element("controls"), currentTheme(), state.legendOpen, {
      zoom: (delta) => map.easeTo({ zoom: map.getZoom() + delta, duration: REDUCED_MOTION.matches ? 0 : 320 }),
      world: () => {
        stopSpin();
        flyToWorld();
      },
      toggleTheme: () => {
        setTheme(currentTheme() === "dark" ? "light" : "dark");
        map.setStyle(buildStyle(currentTheme()), { diff: false });
        drawControls();
      },
      toggleLegend: () => {
        state.legendOpen = !state.legendOpen;
        legend.hidden = !state.legendOpen;
        return state.legendOpen;
      },
    });

  renderLegend(legend);
  legend.hidden = !state.legendOpen;
  drawControls();
  draw();

  // Layers are added on every style load, so a theme switch restores them.
  map.on("style.load", () => {
    addSpotLayers(map, currentTheme(), collection);
    applySpotFilter(map, { month: state.month, region: state.region, selectedId: state.selected?.properties.id ?? null });
    drawSwell();
  });

  // ----- pointer -----
  const spotAt = (point: maplibregl.Point): SpotFeature | null => {
    if (!map.getLayer(SPOT_LAYER)) return null;
    const reach = PHONE.matches ? 14 : 8;
    const hits = map.queryRenderedFeatures([[point.x - reach, point.y - reach], [point.x + reach, point.y + reach]], { layers: [SPOT_LAYER, "spot-labels-1", "spot-labels-2", "spot-labels-3"] });
    const id = hits[0]?.properties?.id as string | undefined;
    return id ? (byId.get(id) ?? null) : null;
  };
  map.on("click", (event) => {
    const spot = spotAt(event.point);
    if (spot) actions.select(spot.properties.id);
  });
  map.on("mousemove", (event) => {
    const spot = spotAt(event.point);
    map.getCanvas().style.cursor = spot ? "pointer" : "";
    tooltip.hidden = spot === null;
    if (spot) {
      tooltip.textContent = `${spot.properties.name} · ${BREAK_LABEL[spot.properties.type]}`;
      tooltip.style.transform = `translate(${event.originalEvent.clientX + 14}px, ${event.originalEvent.clientY + 14}px)`;
    }
  });
  map.on("mouseout", () => {
    tooltip.hidden = true;
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.selected) actions.select(null);
  });

  // ----- motion: idle spin and the swell fronts -----
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(64, now - last);
    last = now;
    if (!REDUCED_MOTION.matches && !document.hidden) {
      if (!interacted && map.loaded() && !map.isMoving()) {
        const center = map.getCenter();
        map.jumpTo({ center: [center.lng + (IDLE_SPIN_DEG_PER_S * dt) / 1000, center.lat] });
      }
      if (state.selected && map.getZoom() > 7) drawSwell((now % (SWELL_PERIOD_MS * 4)) / SWELL_PERIOD_MS);
    }
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);

  // The attribution sits above the sheet on a phone; the camera padding follows the panel.
  new ResizeObserver(() => {
    document.documentElement.style.setProperty("--su-sheet-h", PHONE.matches ? `${panel.offsetHeight}px` : "0px");
    map.setPadding(padding());
  }).observe(panel);
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (!document.documentElement.dataset.theme) {
      map.setStyle(buildStyle(currentTheme()), { diff: false });
      drawControls();
    }
  });
}

start().catch((error: unknown) => {
  console.error(error);
  const message = document.createElement("p");
  message.className = "su-noscript cw-body";
  message.textContent = "The map could not start. Reload the page; if it persists, the browser may not support WebGL 2.";
  document.body.append(message);
});
