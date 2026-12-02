import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { beforeAll, describe, expect, it } from "vitest";
import tokens from "../design/dist/tokens.surf.json";
import { SWELL_RADIUS_M, SWELL_SPREAD_DEG, swellWindow } from "../src/map/swell";
import { distance } from "../src/lib/geo";
import type { LonLat, SpotFeature } from "../src/types";
import { seasonLabel } from "../src/ui/labels";
import { bearingGap, compassPoint, inSeason, visibleSpots } from "../src/ui/panel";

beforeAll(() => {
  // buildStyle resolves asset URLs against the page; give it one.
  (globalThis as { window?: unknown }).window = { location: { href: "https://example.test/surfs-up/" } };
});

describe("the basemap style", () => {
  it.each(["light", "dark"] as const)("is a valid MapLibre style in the %s theme", async (theme) => {
    const { buildStyle } = await import("../src/map/style");
    const errors = validateStyleMin(buildStyle(theme));
    expect(errors.map((e) => e.message)).toEqual([]);
  });

  it.each(["light", "dark"] as const)("ramps depth in ascending elevation and ends transparent below sea level (%s)", async (theme) => {
    const { depthRamp } = await import("../src/map/style");
    const ramp = depthRamp(theme) as unknown[];
    const stops = ramp.slice(3).filter((_, i) => i % 2 === 0) as number[];
    for (let i = 1; i < stops.length; i += 1) expect(stops[i]).toBeGreaterThan(stops[i - 1] as number);
    expect(stops[0]).toBe(tokens.depthStops[tokens.depthStops.length - 1]);
    expect(stops[stops.length - 1]).toBeLessThan(0);
    expect(String(ramp[ramp.length - 1])).toMatch(/, 0\)$/);
  });

  it("keeps the glyph URL template intact", async () => {
    const { buildStyle } = await import("../src/map/style");
    expect(buildStyle("light").glyphs).toMatch(/^https:\/\/example\.test\/.*fonts\/\{fontstack\}\/\{range\}\.pbf$/);
  });
});

describe("swellWindow", () => {
  const center: LonLat = [24.932, -34.032];
  it("draws a closed window and fronts inside it", () => {
    const { features } = swellWindow(center, 185, 0.4);
    const window_ = features.find((f) => f.properties?.kind === "window");
    expect(window_?.geometry.type).toBe("Polygon");
    const fronts = features.filter((f) => f.properties?.kind === "front");
    expect(fronts).toHaveLength(4);
    for (const front of fronts) {
      const [first] = front.geometry.coordinates as LonLat[];
      const r = distance(center, first as LonLat);
      expect(r).toBeGreaterThan(0);
      expect(r).toBeLessThanOrEqual(SWELL_RADIUS_M + 1);
      expect(front.properties?.a).toBeGreaterThanOrEqual(0);
      expect(front.properties?.a).toBeLessThanOrEqual(1);
    }
    expect(SWELL_SPREAD_DEG).toBe(45);
  });
  it("is periodic in its phase", () => {
    expect(swellWindow(center, 185, 0)).toEqual(swellWindow(center, 185, 4));
  });
});

describe("labels and filters", () => {
  const spot = (id: string, months: number[], region = "pacific", name = id): SpotFeature =>
    ({ type: "Feature", id, geometry: { type: "Point", coordinates: [0, 0] }, properties: { id, name, place: "Somewhere", country: "Nowhere", region, months } }) as unknown as SpotFeature;

  it("names a season by its first and last month", () => {
    expect(seasonLabel([11, 12, 1, 2, 3])).toBe("Nov–Mar");
    expect(seasonLabel([7])).toBe("Jul");
    expect(seasonLabel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe("All year");
  });

  it("tests the season, with month 0 meaning the whole year", () => {
    const s = spot("a", [11, 12, 1]);
    expect(inSeason(s, 12)).toBe(true);
    expect(inSeason(s, 6)).toBe(false);
    expect(inSeason(s, 0)).toBe(true);
  });

  it("filters by region and by text in name, place or country, ignoring case", () => {
    const spots = [spot("pipeline", [1], "pacific", "Banzai Pipeline"), spot("nazare", [1], "europe", "Praia do Norte")];
    const base = { spots, month: 0, selected: null };
    expect(visibleSpots({ ...base, region: "europe", query: "" }).map((s) => s.id)).toEqual(["nazare"]);
    expect(visibleSpots({ ...base, region: "all", query: "  banzai " }).map((s) => s.id)).toEqual(["pipeline"]);
    expect(visibleSpots({ ...base, region: "all", query: "nowhere" })).toHaveLength(2);
    expect(visibleSpots({ ...base, region: "all", query: "zzz" })).toHaveLength(0);
  });

  it("names bearings and measures the gap across north", () => {
    expect(compassPoint(185)).toBe("S");
    expect(compassPoint(350)).toBe("N");
    expect(compassPoint(-45)).toBe("NW");
    expect(bearingGap(350, 10)).toBe(20);
    expect(bearingGap(225, 185)).toBe(40);
  });
});
