import { formatCoordinates } from "../lib/geo";
import { BREAK_LABEL, shapePath } from "../map/icons";
import type { BreakType, LonLat, RegionId, SpotFeature } from "../types";
import { h, icon, placeName, s } from "./dom";
import { DIRECTION_LABEL, LEVEL_LABEL, MONTHS, MONTHS_SHORT, REGION_LABEL, REGION_ORDER, compassName, seasonLabel } from "./labels";

/** Past this turn from the swell direction, the card says where the swell reaches the break from. */
const WRAP_DEG = 20;

export interface PanelState {
  spots: SpotFeature[];
  /** 1 to 12, or 0 for the whole year. */
  month: number;
  region: RegionId | "all";
  query: string;
  selected: SpotFeature | null;
}

export interface PanelActions {
  select(id: string | null): void;
  setRegion(region: RegionId | "all"): void;
  setQuery(query: string): void;
  step(delta: 1 | -1): void;
  copyLink(): Promise<boolean>;
}

/** The marker shape of a break type as a small inline SVG, coloured by the theme token. */
export function shapeSwatch(type: BreakType): SVGElement {
  return s(
    "svg",
    { viewBox: "0 0 20 20", width: 16, height: 16, class: "su-shape", "aria-hidden": "true" },
    s("path", { d: shapePath(type), style: `fill: var(--surf-data-${type}); stroke: var(--surf-data-casing); stroke-width: 1.5` }),
  );
}

export function inSeason(spot: SpotFeature, month: number): boolean {
  return month === 0 || spot.properties.months.includes(month);
}

/** Breaks that pass the region and text filters, in tour order (the order of the gazetteer). */
export function visibleSpots(state: PanelState): SpotFeature[] {
  const query = state.query.trim().toLocaleLowerCase();
  return state.spots.filter((spot) => {
    const p = spot.properties;
    if (state.region !== "all" && p.region !== state.region) return false;
    if (query === "") return true;
    return [p.name, p.place, p.country].some((text) => text.toLocaleLowerCase().includes(query));
  });
}

function compass(swellDeg: number, point: string): SVGElement {
  return s(
    "svg",
    { viewBox: "0 0 48 48", width: 48, height: 48, class: "su-compass", role: "img", "aria-label": `Swell from the ${compassName(point)}` },
    s("circle", { cx: 24, cy: 24, r: 20, class: "su-compass__ring" }),
    s("path", { d: "M24 2v5 M46 24h-5 M24 46v-5 M2 24h5", class: "su-compass__ticks" }),
    s("text", { x: 24, y: 15.5, class: "su-compass__north", "text-anchor": "middle" }, "N"),
    s("g", { transform: `rotate(${swellDeg} 24 24)` }, s("path", { d: "M24 5v15 M19.500 14.500l4.500 5.500 4.500-5.500", class: "su-compass__arrow" })),
    s("circle", { cx: 24, cy: 24, r: 2.5, class: "su-compass__centre" }),
  );
}

function monthStrip(months: number[], current: number): HTMLElement {
  const label = `Best season: ${seasonLabel(months)}`;
  return h(
    "div",
    { className: "su-months", role: "img", "aria-label": label },
    ...MONTHS.map((_, index) => {
      const month = index + 1;
      const classes = ["su-months__cell", months.includes(month) ? "is-on" : "", month === current ? "is-current" : ""].filter(Boolean).join(" ");
      return h("span", { className: classes }, h("span", { className: "su-months__bar" }), h("span", { className: "su-months__letter" }, (MONTHS_SHORT[index] ?? "").charAt(0)));
    }),
  );
}

const COMPASS_16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"] as const;

/** The 16-point compass name of a bearing. */
export function compassPoint(bearingDeg: number): string {
  return COMPASS_16[Math.round((((bearingDeg % 360) + 360) % 360) / 22.5) % 16] ?? "N";
}

/** Smallest angle between two bearings, degrees. */
export function bearingGap(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function sentence(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

function row(term: string, ...detail: (Node | string)[]): HTMLElement {
  return h("div", { className: "cw-place-card__row" }, h("dt", {}, term), h("dd", {}, ...detail));
}

function renderCard(state: PanelState, spot: SpotFeature, actions: PanelActions): HTMLElement {
  const p = spot.properties;
  const position = spot.geometry.coordinates as LonLat;
  const copy = h("button", { className: "cw-button cw-button--quiet", type: "button" }, icon("link"), "Copy link");
  copy.addEventListener("click", async () => {
    const copied = await actions.copyLink();
    copy.lastChild?.replaceWith(copied ? "Link copied" : "Copy failed");
  });
  const back = h("button", { className: "cw-button cw-button--quiet su-card__back", type: "button" }, icon("back"), "All breaks");
  back.addEventListener("click", () => actions.select(null));
  const previous = h("button", { className: "cw-button", type: "button", "aria-label": "Previous break" }, icon("previous"));
  previous.addEventListener("click", () => actions.step(-1));
  const next = h("button", { className: "cw-button cw-button--primary", type: "button" }, "Next break", icon("next"));
  next.addEventListener("click", () => actions.step(1));

  return h(
    "article",
    { className: "su-card", "aria-labelledby": "card-title" },
    back,
    h("p", { className: "cw-overline su-card__region" }, `${REGION_LABEL[p.region]} · ${p.country}`),
    h("h2", { className: "cw-title-1 su-card__title", id: "card-title", tabindex: -1 }, placeName(p.name)),
    h("p", { className: "cw-body su-card__place" }, placeName(p.place)),
    h(
      "p",
      { className: "su-card__badges" },
      h("span", { className: "cw-badge" }, shapeSwatch(p.type), BREAK_LABEL[p.type]),
      h("span", { className: "cw-badge" }, LEVEL_LABEL[p.level]),
      !inSeason(spot, state.month) && state.month !== 0 ? h("span", { className: "cw-badge cw-badge--warning" }, `Out of season in ${MONTHS[state.month - 1]}`) : null,
    ),
    h("p", { className: "cw-body su-card__note" }, p.note),
    h(
      "div",
      { className: "su-card__swell" },
      compass(p.swellDeg, p.swell),
      h(
        "dl",
        { className: "cw-place-card__rows su-card__rows" },
        row("Swell from", `${sentence(compassName(p.swell))} (${p.swell})`),         bearingGap(p.swellDeg, p.windowDeg) >= WRAP_DEG ? row("Wraps in from", sentence(compassName(compassPoint(p.windowDeg)))) : null,
        row("Wave", DIRECTION_LABEL[p.dir]),
        row("Season", seasonLabel(p.months)),
      ),
    ),
    monthStrip(p.months, state.month),
    h("p", { className: "cw-data su-card__coords" }, formatCoordinates(position)),
    h("div", { className: "cw-place-card__actions su-card__actions" }, previous, next, copy),
  );
}

function renderList(state: PanelState, actions: PanelActions): HTMLElement {
  const spots = visibleSpots(state);
  const search = h("input", { className: "su-field", type: "search", id: "spot-search", placeholder: "Search breaks, places, countries", value: state.query, autocomplete: "off", "aria-label": "Search breaks" });
  search.addEventListener("input", () => actions.setQuery(search.value));
  const region = h(
    "select",
    { className: "su-field", id: "spot-region", "aria-label": "Region" },
    h("option", { value: "all" }, "All regions"),
    ...REGION_ORDER.map((id) => h("option", { value: id, selected: id === state.region }, REGION_LABEL[id])),
  );
  region.addEventListener("change", () => actions.setRegion(region.value as RegionId | "all"));

  const items = spots.map((spot) => {
    const p = spot.properties;
    const on = inSeason(spot, state.month);
    const button = h(
      "button",
      { className: `su-list__item${on ? "" : " is-off"}`, type: "button", "data-id": p.id },
      shapeSwatch(p.type),
      h("span", { className: "su-list__text" }, h("span", { className: "su-list__name" }, placeName(p.name)), h("span", { className: "su-list__meta" }, p.country)),
      h("span", { className: "cw-label su-list__season" }, seasonLabel(p.months)),
    );
    button.addEventListener("click", () => actions.select(p.id));
    return h("li", {}, button);
  });

  return h(
    "div",
    { className: "su-list" },
    h("div", { className: "su-list__filters" }, search, region),
    h("p", { className: "cw-label su-list__count", "aria-live": "polite" }, spots.length === 1 ? "1 break" : `${spots.length} breaks`),
    spots.length === 0 ? h("p", { className: "cw-body su-list__empty" }, "No break matches. Clear the search or choose all regions.") : h("ul", { className: "su-list__items" }, ...items),
  );
}

/**
 * Draw the panel body: the selected break, or the list of breaks.
 * The search field keeps focus and caret across redraws while typing.
 */
export function renderPanel(container: HTMLElement, state: PanelState, actions: PanelActions): void {
  const active = document.activeElement;
  const typing = active instanceof HTMLInputElement && active.id === "spot-search" ? { start: active.selectionStart, end: active.selectionEnd } : null;
  const scroll = state.selected ? 0 : container.scrollTop;
  container.replaceChildren(state.selected ? renderCard(state, state.selected, actions) : renderList(state, actions));
  container.scrollTop = scroll;
  if (typing) {
    const field = container.querySelector<HTMLInputElement>("#spot-search");
    field?.focus();
    field?.setSelectionRange(typing.start, typing.end);
  }
}
