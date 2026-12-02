import { BREAK_LABEL, BREAK_TYPES } from "../map/icons";
import { surf } from "../theme";
import type { ThemeId } from "../types";
import { h, icon, s, type IconName } from "./dom";
import { MONTHS, MONTHS_SHORT } from "./labels";
import { shapeSwatch } from "./panel";

/** Depth stops that carry a tick on the legend, by index into the ramp. */
const DEPTH_TICKS = [0, 3, 5, 8];

export function renderLegend(container: HTMLElement): void {
  const steps = surf.depthStops.map((_, index) => h("span", { style: `background: var(--surf-depth-${index + 1})` }));
  const ticks = DEPTH_TICKS.map((index) => {
    const metres = Math.abs(surf.depthStops[index] ?? 0);
    return h("span", { style: `inset-inline-start: ${(index / (surf.depthStops.length - 1)) * 100}%` }, metres.toLocaleString("en-US").replace(/,/g, " "));
  });
  container.replaceChildren(
    h("p", { className: "cw-legend__title" }, "Break type"),
    h("ul", { className: "cw-legend__list" }, ...BREAK_TYPES.map((type) => h("li", { className: "cw-legend__item" }, shapeSwatch(type), BREAK_LABEL[type]))),
    h(
      "ul",
      { className: "cw-legend__list su-legend__gap" },
      h(
        "li",
        { className: "cw-legend__item" },
        s("svg", { viewBox: "0 0 20 20", width: 16, height: 16, class: "su-fan", "aria-hidden": "true" }, s("path", { d: "M10 17 L2.500 5 A14 14 0 0 1 17.500 5 Z", class: "su-fan__window" }), s("path", { d: "M5 9.500 A9 9 0 0 1 15 9.500", class: "su-fan__front" })),
        "Swell window of the selected break",
      ),
    ),
    h("p", { className: "cw-legend__title su-legend__gap" }, "Sea depth, m"),
    h("div", { className: "su-ramp", role: "img", "aria-label": "Sea depth from 0 to 9 000 metres, light to dark" }, ...steps),
    h("div", { className: "cw-legend__scale su-ramp__ticks" }, ...ticks),
  );
}

export interface SeasonState {
  month: number;
  inSeason: number;
  total: number;
}

export function renderSeason(container: HTMLElement, state: SeasonState, setMonth: (month: number) => void): void {
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.month : undefined;
  const button = (month: number, text: string, label: string) => {
    const node = h("button", { className: "su-season__month", type: "button", "aria-pressed": String(state.month === month), "aria-label": label, "data-month": month }, text);
    node.addEventListener("click", () => setMonth(month));
    return node;
  };
  const summary = state.month === 0 ? `All ${state.total} breaks, any month` : `${state.inSeason} of ${state.total} breaks in season in ${MONTHS[state.month - 1]}`;
  container.replaceChildren(
    h("p", { className: "su-season__summary", "aria-live": "polite" }, h("span", { className: "cw-overline" }, "Season"), h("span", { className: "cw-label" }, summary)),
    h(
      "div",
      { className: "su-season__months", role: "group", "aria-label": "Month" },
      ...MONTHS.map((name, index) => button(index + 1, (MONTHS_SHORT[index] ?? "").charAt(0), name)),
      button(0, "All", "Whole year"),
    ),
  );
  if (focused !== undefined) container.querySelector<HTMLElement>(`[data-month="${focused}"]`)?.focus();
}

export interface ControlActions {
  zoom(delta: 1 | -1): void;
  world(): void;
  toggleTheme(): void;
  toggleLegend(): boolean;
}

export function renderControls(container: HTMLElement, theme: ThemeId, legendOpen: boolean, actions: ControlActions): void {
  const make = (name: IconName, label: string, onClick: () => void, extra: Record<string, string> = {}) => {
    const node = h("button", { className: "cw-control__button", type: "button", "aria-label": label, title: label, ...extra }, icon(name));
    node.addEventListener("click", onClick);
    return node;
  };
  const legend = make("layers", "Legend", () => legend.setAttribute("aria-pressed", String(actions.toggleLegend())), { "aria-pressed": String(legendOpen) });
  container.replaceChildren(
    h("div", { className: "cw-control su-controls__zoom" }, make("plus", "Zoom in", () => actions.zoom(1)), make("minus", "Zoom out", () => actions.zoom(-1))),
    h(
      "div",
      { className: "cw-control" },
      make("globe", "Whole world", actions.world),
      make(theme === "dark" ? "sun" : "moon", theme === "dark" ? "Use the light theme" : "Use the dark theme", actions.toggleTheme),
      legend,
    ),
  );
}
