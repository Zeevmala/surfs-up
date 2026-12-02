type Child = Node | string | null | undefined | false;
type Attrs = Record<string, string | number | boolean | null | undefined>;

function apply(node: Element, attrs: Attrs, children: Child[]): void {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    node.setAttribute(key === "className" ? "class" : key, value === true ? "" : String(value));
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child);
  }
}

/** Create an HTML element. Text children are appended as text, never parsed as markup. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  apply(node, attrs, children);
  return node;
}

/**
 * Text of a place name. The IBM Plex Sans latin subset gives the ʻokina (U+02BB) a 600-unit
 * advance, more than the letter a, so "Haleʻiwa" opens up into three words. The character stays
 * U+02BB for copying and screen readers; the span only tightens its side bearings.
 */
export function placeName(text: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  text.split("\u02bb").forEach((part, index) => {
    if (index > 0) fragment.append(h("span", { className: "su-okina" }, "\u02bb"));
    fragment.append(part);
  });
  return fragment;
}

/** Create an SVG element. */
export function s(tag: string, attrs: Attrs = {}, ...children: Child[]): SVGElement {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  apply(node, attrs, children);
  return node;
}

const ICON_PATHS = {
  plus: ["M10 4v12", "M4 10h12"],
  minus: ["M4 10h12"],
  globe: ["M10 2.500a7.500 7.500 0 1 0 0 15a7.500 7.500 0 0 0 0-15Z", "M2.500 10h15", "M10 2.500c2.300 2.100 3.400 4.600 3.400 7.500s-1.100 5.400-3.400 7.500c-2.300-2.100-3.400-4.600-3.400-7.500s1.100-5.400 3.400-7.500Z"],
  sun: ["M10 6.500a3.500 3.500 0 1 0 0 7a3.500 3.500 0 0 0 0-7Z", "M10 2v1.500", "M10 16.500V18", "M2 10h1.500", "M16.500 10H18", "M4.300 4.300l1.100 1.100", "M14.600 14.600l1.100 1.100", "M4.300 15.700l1.100-1.100", "M14.600 5.400l1.100-1.100"],
  moon: ["M16.500 11.800A7 7 0 0 1 8.200 3.500a7 7 0 1 0 8.300 8.300Z"],
  layers: ["M10 3l7.500 4L10 11 2.500 7 10 3Z", "M2.500 11L10 15l7.500-4"],
  back: ["M12 4l-6 6 6 6"],
  previous: ["M12 4l-6 6 6 6"],
  next: ["M8 4l6 6-6 6"],
  link: ["M8.500 11.500a3 3 0 0 0 4.200 0l3-3a3 3 0 0 0-4.200-4.200l-1 1", "M11.500 8.500a3 3 0 0 0-4.200 0l-3 3a3 3 0 0 0 4.200 4.200l1-1"],
} as const;

export type IconName = keyof typeof ICON_PATHS;

/** A 20px stroke icon, per the Cartowolf brand book: 1.75px, round caps and joins, currentColor. */
export function icon(name: IconName): SVGElement {
  return s(
    "svg",
    { viewBox: "0 0 20 20", width: 20, height: 20, fill: "none", stroke: "currentColor", "stroke-width": 1.75, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" },
    ...ICON_PATHS[name].map((d) => s("path", { d })),
  );
}
