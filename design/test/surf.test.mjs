/**
 * Checks on the Surf's Up theme, in the manner of Cartowolf's own:
 * thresholds are WCAG 2 ratios (4.5:1 text, 3:1 marks) and OKLab gaps under
 * protan, deutan and tritan simulation (0.08 between categories, 0.035 between ramp steps).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { contrast, hexToOklab, over, worstCaseDeltaE } from "../lib/color.mjs";
import { DESIGN_ROOT, THEMES, loadSurfTokens, render } from "../scripts/build-surf.mjs";

const TEXT = 4.5;
const MARK = 3;
const CATEGORY_GAP = 0.08;
const STEP_GAP = 0.035;
const BREAKS = ["reef", "point", "beach", "rivermouth"];
const tokens = loadSurfTokens();
const cartowolf = fs.readFileSync(path.join(DESIGN_ROOT, "cartowolf", "tokens.css"), "utf8");

/**
 * A Cartowolf custom property as written in the vendored tokens.css.
 * @param {"light" | "dark"} theme
 * @param {string} name
 */
function cw(theme, name) {
  const start = theme === "light" ? cartowolf.indexOf('[data-theme="light"] {') : cartowolf.lastIndexOf('[data-theme="dark"] {');
  const block = cartowolf.slice(start, cartowolf.indexOf("\n}", start));
  const match = block.match(new RegExp(`--cw-${name}:\\s*([^;]+);`));
  assert.ok(match, `--cw-${name} missing in ${theme}`);
  return match[1].trim();
}

/** @param {string} value hex or rgba() -> { hex, alpha } */
function parseColor(value) {
  const rgba = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!rgba) return { hex: value, alpha: 1 };
  const hex = `#${[rgba[1], rgba[2], rgba[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
  return { hex, alpha: rgba[4] === undefined ? 1 : Number(rgba[4]) };
}

test("generated files are current", () => {
  const { css, json } = render();
  assert.equal(fs.readFileSync(path.join(DESIGN_ROOT, "dist", "tokens.surf.css"), "utf8"), css);
  assert.equal(fs.readFileSync(path.join(DESIGN_ROOT, "dist", "tokens.surf.json"), "utf8"), json);
});

test("depth stops descend and match the ramp length", () => {
  const stops = tokens["depth-stops-m"];
  assert.equal(stops[0], 0);
  for (let i = 1; i < stops.length; i += 1) assert.ok(stops[i] < stops[i - 1], `stop ${i} is not deeper than stop ${i - 1}`);
  for (const theme of THEMES) assert.equal(tokens[theme].depth.length, stops.length);
});

for (const theme of THEMES) {
  const t = tokens[theme];

  test(`${theme}: depth ramp runs in one direction, shallow is light`, () => {
    const L = t.depth.map((/** @type {string} */ hex) => hexToOklab(hex).L);
    for (let i = 1; i < L.length; i += 1) assert.ok(L[i] < L[i - 1], `step ${i + 1} is not darker than step ${i}`);
  });

  test(`${theme}: depth steps stay apart under colour-vision simulation`, () => {
    for (let i = 1; i < t.depth.length; i += 1) {
      const worst = worstCaseDeltaE(t.depth[i - 1], t.depth[i]);
      assert.ok(worst.value >= STEP_GAP, `steps ${i} and ${i + 1}: ${worst.value.toFixed(3)} under ${worst.vision}`);
    }
  });

  test(`${theme}: break types stay apart under colour-vision simulation`, () => {
    for (let i = 0; i < BREAKS.length; i += 1) {
      for (let j = i + 1; j < BREAKS.length; j += 1) {
        const worst = worstCaseDeltaE(t.data[BREAKS[i]], t.data[BREAKS[j]]);
        assert.ok(worst.value >= CATEGORY_GAP, `${BREAKS[i]} vs ${BREAKS[j]}: ${worst.value.toFixed(3)} under ${worst.vision}`);
      }
    }
  });

  test(`${theme}: every marker is separated from its casing, and its fill, casing or rim from every ground`, () => {
    const grounds = [...t.depth, t.map.land, t.map.sand, t.map.greenspace];
    for (const kind of BREAKS) {
      const fill = t.data[kind];
      assert.ok(contrast(fill, t.data.casing) >= MARK, `${kind} on casing: ${contrast(fill, t.data.casing).toFixed(2)}`);
      for (const ground of grounds) {
        const best = Math.max(contrast(fill, ground), contrast(t.data.casing, ground), contrast(t.data.rim, ground));
        assert.ok(best >= MARK, `${kind} on ${ground}: fill ${contrast(fill, ground).toFixed(2)}, casing ${contrast(t.data.casing, ground).toFixed(2)}, rim ${contrast(t.data.rim, ground).toFixed(2)}`);
      }
    }
    assert.ok(contrast(t.data.selection, t.data.casing) >= MARK);
  });

  test(`${theme}: map labels are legible on their halo`, () => {
    assert.ok(contrast(t.map.label, t.map["label-halo"]) >= TEXT);
    assert.ok(contrast(t.map["label-muted"], t.map["label-halo"]) >= TEXT);
    assert.ok(contrast(t.map["label-water"], t.map["label-water-halo"]) >= TEXT);
    // Near a coast the sea is pale, so sea names switch to a dark text on a pale halo above zoom 8.
    assert.ok(contrast(t.map["label-shallow"], t.map["label-shallow-halo"]) >= TEXT);
    for (const shallow of t.depth.slice(0, 3)) assert.ok(contrast(t.map["label-shallow"], shallow) >= TEXT, `sea name on ${shallow}`);
  });

  test(`${theme}: the coast is drawn, because pale land and pale shallows are too close on their own`, () => {
    assert.ok(contrast(t.map.coast, t.map.land) >= MARK, `coast line on land: ${contrast(t.map.coast, t.map.land).toFixed(2)}`);
    for (const hex of t.depth.slice(2, 4)) {
      const worst = worstCaseDeltaE(t.map.land, hex);
      assert.ok(worst.value >= CATEGORY_GAP, `land beside ${hex}: ${worst.value.toFixed(3)} under ${worst.vision}`);
    }
  });

  test(`${theme}: interface text holds 4.5:1 on the overlay over every basemap colour`, () => {
    const overlay = parseColor(cw(theme, "overlay"));
    for (const ground of [...t.depth, t.map.land, t.map.space]) {
      const surface = over(overlay.hex, overlay.alpha, ground);
      for (const name of ["text", "text-muted", "accent-text"]) {
        const ratio = contrast(parseColor(cw(theme, name)).hex, surface);
        assert.ok(ratio >= TEXT, `${name} on overlay over ${ground}: ${ratio.toFixed(2)}`);
      }
    }
  });
}
