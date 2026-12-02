import type { Map as MapLibreMap } from "maplibre-gl";
import { surf } from "../theme";
import type { BreakType, ThemeId } from "../types";

/** Break types in legend order. Shape is the second cue beside colour. */
export const BREAK_TYPES: BreakType[] = ["reef", "point", "beach", "rivermouth"];

export const BREAK_LABEL: Record<BreakType, string> = {
  reef: "Reef break",
  point: "Point break",
  beach: "Beach break",
  rivermouth: "River mouth",
};

/** Outline of each shape in a unit box centred on 0,0 (radius 1). */
const SHAPES: Record<BreakType, [number, number][] | "circle"> = {
  reef: [[0, -1.08], [1.08, 0], [0, 1.08], [-1.08, 0]],
  point: [[0, -1.12], [1.06, 0.82], [-1.06, 0.82]],
  beach: "circle",
  rivermouth: [[-0.84, -0.84], [0.84, -0.84], [0.84, 0.84], [-0.84, 0.84]],
};

/** SVG path data for a shape in a 20 x 20 box, for the legend and the list. */
export function shapePath(type: BreakType): string {
  const shape = SHAPES[type];
  const r = 7;
  if (shape === "circle") return `M ${10 - r} 10 a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
  return `${shape.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${(10 + x * r).toFixed(2)} ${(10 + y * r).toFixed(2)}`).join(" ")} Z`;
}

export const ICON_PIXEL_RATIO = 2;
const ICON_SIZE = 56;

/**
 * Draw one marker: fill in the break-type colour, a casing, and a hairline rim outside it.
 * The rim is what holds 3:1 on mid-depth water, where neither fill nor casing does.
 */
function drawIcon(type: BreakType, theme: ThemeId): ImageData {
  const data = surf[theme].data;
  const canvas = document.createElement("canvas");
  canvas.width = ICON_SIZE;
  canvas.height = ICON_SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D canvas is unavailable");
  const c = ICON_SIZE / 2;
  const r = 15;
  const trace = () => {
    const shape = SHAPES[type];
    ctx.beginPath();
    if (shape === "circle") ctx.arc(c, c, r, 0, Math.PI * 2);
    else shape.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(c + x * r, c + y * r) : ctx.lineTo(c + x * r, c + y * r)));
    ctx.closePath();
  };
  ctx.lineJoin = "round";
  trace();
  ctx.strokeStyle = data.rim;
  ctx.lineWidth = 10;
  ctx.stroke();
  trace();
  ctx.strokeStyle = data.casing;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = data[type];
  ctx.fill();
  return ctx.getImageData(0, 0, ICON_SIZE, ICON_SIZE);
}

export function iconName(type: BreakType): string {
  return `spot-${type}`;
}

/** Add the four marker images for a theme. Call again after every style change. */
export function addIcons(map: MapLibreMap, theme: ThemeId): void {
  for (const type of BREAK_TYPES) {
    const name = iconName(type);
    if (map.hasImage(name)) map.removeImage(name);
    map.addImage(name, drawIcon(type, theme), { pixelRatio: ICON_PIXEL_RATIO });
  }
}
