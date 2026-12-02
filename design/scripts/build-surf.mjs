#!/usr/bin/env node
/**
 * Generates what the app consumes from design/tokens/surf.tokens.json:
 *   dist/tokens.surf.css   custom properties (--surf-*) per theme
 *   dist/tokens.surf.json  the same values for the MapLibre style builder
 * Run with --check to fail when the generated files are stale.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DESIGN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const THEMES = /** @type {const} */ (["light", "dark"]);

/** @returns {any} */
export function loadSurfTokens() {
  return JSON.parse(fs.readFileSync(path.join(DESIGN_ROOT, "tokens", "surf.tokens.json"), "utf8"));
}

/**
 * @param {any} tokens
 * @param {"light" | "dark"} theme
 * @returns {string[]} CSS declarations
 */
function declarations(tokens, theme) {
  const t = tokens[theme];
  const out = [];
  t.depth.forEach((/** @type {string} */ hex, /** @type {number} */ i) => out.push(`--surf-depth-${i + 1}: ${hex};`));
  for (const group of ["map", "data"]) {
    for (const [key, hex] of Object.entries(t[group])) out.push(`--surf-${group}-${key}: ${hex};`);
  }
  return out;
}

/** @returns {{ css: string, json: string }} */
export function render() {
  const tokens = loadSurfTokens();
  const block = (/** @type {string} */ selector, /** @type {"light"|"dark"} */ theme, indent = "") =>
    `${indent}${selector} {\n${declarations(tokens, theme).map((d) => `${indent}  ${d}`).join("\n")}\n${indent}}`;
  const css = [
    "/* Surf's Up theme: generated from design/tokens/surf.tokens.json by design/scripts/build-surf.mjs. Do not edit. */",
    block(':root,\n[data-theme="light"]', "light"),
    `@media (prefers-color-scheme: dark) {\n${block(':root:not([data-theme="light"])', "dark", "  ")}\n}`,
    block('[data-theme="dark"]', "dark"),
    "",
  ].join("\n\n");
  const json = `${JSON.stringify(
    {
      depthStops: tokens["depth-stops-m"],
      ...Object.fromEntries(THEMES.map((theme) => [theme, { depth: tokens[theme].depth, map: tokens[theme].map, data: tokens[theme].data }])),
    },
    null,
    2,
  )}\n`;
  return { css, json };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { css, json } = render();
  const targets = [
    [path.join(DESIGN_ROOT, "dist", "tokens.surf.css"), css],
    [path.join(DESIGN_ROOT, "dist", "tokens.surf.json"), json],
  ];
  if (process.argv.includes("--check")) {
    const stale = targets.filter(([file, text]) => !fs.existsSync(file) || fs.readFileSync(file, "utf8") !== text);
    if (stale.length > 0) {
      console.error(`Stale generated files: ${stale.map(([f]) => path.relative(DESIGN_ROOT, f)).join(", ")}. Run npm run build:design.`);
      process.exit(1);
    }
  } else {
    fs.mkdirSync(path.join(DESIGN_ROOT, "dist"), { recursive: true });
    for (const [file, text] of targets) fs.writeFileSync(file, text);
    console.log(`Wrote ${targets.map(([f]) => path.relative(DESIGN_ROOT, f)).join(", ")}`);
  }
}
