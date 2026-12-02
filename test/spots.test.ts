import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { BREAK_TYPES, COMPASS, REGIONS, compassToDegrees, expandMonths, parseSpots, toGeoJSON } from "../scripts/lib/spots.mjs";

const HEADER = "id|name|place|country|region|lat|lon|type|dir|swell|months|level|tier|note";
const GOOD = "pipeline|Banzai Pipeline|North Shore|United States|pacific|21.665|-158.053|reef|LR|NW|11-3|4|1|A note.";
const source = fs.readFileSync(new URL("../data/spots.psv", import.meta.url), "utf8");
const windows = JSON.parse(fs.readFileSync(new URL("../data/windows.json", import.meta.url), "utf8")) as Record<string, { windowDeg: number | null }>;

describe("expandMonths", () => {
  it("wraps the year end", () => expect(expandMonths("11-3")).toEqual([11, 12, 1, 2, 3]));
  it("handles a plain range, one month and the whole year", () => {
    expect(expandMonths("5-9")).toEqual([5, 6, 7, 8, 9]);
    expect(expandMonths("7-7")).toEqual([7]);
    expect(expandMonths("1-12")).toHaveLength(12);
  });
  it("rejects months that do not exist", () => {
    expect(() => expandMonths("0-3")).toThrow();
    expect(() => expandMonths("4-13")).toThrow();
    expect(() => expandMonths("summer")).toThrow();
  });
});

describe("compassToDegrees", () => {
  it("maps the 16 points clockwise from north", () => {
    expect(compassToDegrees("N")).toBe(0);
    expect(compassToDegrees("NW")).toBe(315);
    expect(compassToDegrees("SSW")).toBe(202.5);
  });
  it("rejects anything else", () => expect(() => compassToDegrees("NWN")).toThrow());
});

describe("parseSpots", () => {
  it("reads a line and skips comments and blank lines", () => {
    const [spot] = parseSpots(`# ${HEADER}\n\n${GOOD}\n`);
    expect(spot).toMatchObject({ id: "pipeline", lat: 21.665, lon: -158.053, swellDeg: 315, months: [11, 12, 1, 2, 3], level: 4, tier: 1 });
  });
  it.each([
    ["a missing field", GOOD.replace("|A note.", "")],
    ["a latitude past the pole", GOOD.replace("21.665", "91")],
    ["a longitude past the antimeridian", GOOD.replace("-158.053", "-181")],
    ["swapped coordinates that leave latitude out of range", GOOD.replace("21.665|-158.053", "-158.053|21.665")],
    ["an unknown break type", GOOD.replace("|reef|", "|slab|")],
    ["an unknown region", GOOD.replace("|pacific|", "|atlantis|")],
    ["an id that is not a slug", GOOD.replace("pipeline|", "Pipe Line|")],
    ["an empty note", GOOD.replace("A note.", " ")],
  ])("rejects %s and names the line", (_, line) => {
    expect(() => parseSpots(`${line}\n`)).toThrow(/data\/spots\.psv:1/);
  });
  it("rejects a duplicate id", () => expect(() => parseSpots(`${GOOD}\n${GOOD}\n`)).toThrow(/duplicate/));
});

describe("the gazetteer", () => {
  const spots = parseSpots(source);

  it("parses, with every break in a known region, type and compass point", () => {
    expect(spots.length).toBeGreaterThan(100);
    for (const spot of spots) {
      expect(REGIONS).toContain(spot.region);
      expect(BREAK_TYPES).toContain(spot.type);
      expect(COMPASS).toContain(spot.swell);
    }
  });

  it("covers every region and every break type", () => {
    expect(new Set(spots.map((s) => s.region)).size).toBe(REGIONS.length);
    expect(new Set(spots.map((s) => s.type)).size).toBe(BREAK_TYPES.length);
  });

  it("has a swell window for every break, within 120 degrees of its swell", () => {
    for (const spot of spots) {
      const windowDeg = windows[spot.id]?.windowDeg;
      expect(typeof windowDeg, spot.id).toBe("number");
      const gap = Math.abs((windowDeg as number) - spot.swellDeg) % 360;
      expect(Math.min(gap, 360 - gap), spot.id).toBeLessThanOrEqual(120);
    }
    expect(Object.keys(windows).sort()).toEqual(spots.map((s) => s.id).sort());
  });

  it("keeps notes to one sentence-sized line with no markup", () => {
    for (const spot of spots) {
      expect(spot.note.length, spot.id).toBeLessThanOrEqual(140);
      expect(spot.note, spot.id).not.toMatch(/[<>]/);
      expect(spot.note.endsWith("."), spot.id).toBe(true);
    }
  });

  it("is what public/data/spots.geojson was built from", () => {
    const built = fs.readFileSync(new URL("../public/data/spots.geojson", import.meta.url), "utf8");
    expect(built).toBe(`${JSON.stringify(toGeoJSON(spots, windows))}\n`);
  });

  it("writes GeoJSON as [lon, lat]", () => {
    const collection = toGeoJSON(spots, windows);
    const pipeline = collection.features.find((f) => f.id === "pipeline");
    expect(pipeline?.geometry.coordinates[0]).toBeLessThan(-150);
    expect(pipeline?.geometry.coordinates[1]).toBeGreaterThan(20);
    expect(pipeline?.properties.ms).toBe("|11|12|1|2|3|");
  });
});
