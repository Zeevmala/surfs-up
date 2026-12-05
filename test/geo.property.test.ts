import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { EARTH_RADIUS_M, arc, destination, distance, formatCoordinates, sector } from "../src/lib/geo";
import type { LonLat } from "../src/types";

// Generated cases for the invariants of src/lib/geo.ts. Input domain: WGS 84 (EPSG:4326)
// [lon, lat] in degrees, the whole sphere including both poles and both sides of the
// antimeridian. The seed is fixed so the gate is deterministic.
const RUN = { seed: 20261205, numRuns: 500 } as const;
const HALF_TURN_M = Math.PI * EARTH_RADIUS_M;
/** 1 mm: far below anything drawn, far above rounding in double precision. */
const TOLERANCE_M = 1e-3;

const lat = fc.double({ min: -90, max: 90, noNaN: true });
const lon = fc.double({ min: -180, max: 180, noNaN: true });
const anywhere = fc.tuple(lon, lat) as fc.Arbitrary<LonLat>;
/** Within half a degree of the antimeridian, on either side of it. */
const atAntimeridian = fc
  .tuple(fc.double({ min: 179.5, max: 180, noNaN: true }), fc.boolean(), fc.double({ min: -80, max: 80, noNaN: true }))
  .map(([x, east, y]): LonLat => [east ? x : -x, y]);
/** Within a tenth of a degree of a pole. */
const atPole = fc
  .tuple(lon, fc.double({ min: 89.9, max: 90, noNaN: true }), fc.boolean())
  .map(([x, y, north]): LonLat => [x, north ? y : -y]);
const point = fc.oneof({ arbitrary: anywhere, weight: 3 }, atAntimeridian, atPole);
const bearing = fc.double({ min: -720, max: 720, noNaN: true });
/** Up to 90% of the way to the antipode; beyond that the bearing back is ill-conditioned, and nothing here draws that far. */
const reach = fc.double({ min: 0, max: 0.9 * HALF_TURN_M, noNaN: true });
/** The lengths the map draws: a swell window is 9 km. */
const drawn = fc.double({ min: 1, max: 500_000, noNaN: true });

describe("distance, for any two points on the sphere", () => {
  it("is never negative and never longer than half a great circle", () => {
    fc.assert(
      fc.property(point, point, (a, b) => {
        const d = distance(a, b);
        expect(d).toBeGreaterThanOrEqual(0);
        expect(d).toBeLessThanOrEqual(HALF_TURN_M + TOLERANCE_M);
      }),
      RUN,
    );
  });

  it("is zero from a point to itself and the same in both directions", () => {
    fc.assert(
      fc.property(point, point, (a, b) => {
        expect(distance(a, a)).toBe(0);
        expect(Math.abs(distance(a, b) - distance(b, a))).toBeLessThan(TOLERANCE_M);
      }),
      RUN,
    );
  });

  it("does not change when a longitude is written one turn further round", () => {
    fc.assert(
      fc.property(point, point, fc.constantFrom(-360, 360), (a, b, turn) => {
        expect(Math.abs(distance(a, b) - distance(a, [b[0] + turn, b[1]]))).toBeLessThan(TOLERANCE_M);
      }),
      RUN,
    );
  });

  it("obeys the triangle inequality", () => {
    fc.assert(
      fc.property(point, point, point, (a, b, c) => {
        expect(distance(a, c)).toBeLessThanOrEqual(distance(a, b) + distance(b, c) + TOLERANCE_M);
      }),
      RUN,
    );
  });
});

describe("destination, from any point on any bearing", () => {
  it("lands at the distance it was asked for", () => {
    fc.assert(
      fc.property(point, bearing, reach, (origin, b, d) => {
        expect(Math.abs(distance(origin, destination(origin, b, d)) - d)).toBeLessThan(TOLERANCE_M);
      }),
      RUN,
    );
  });

  it("returns a latitude on the sphere and a longitude within half a turn of the origin's", () => {
    fc.assert(
      fc.property(point, bearing, reach, (origin, b, d) => {
        const [x, y] = destination(origin, b, d);
        expect(Math.abs(y)).toBeLessThanOrEqual(90);
        expect(Math.abs(x - origin[0])).toBeLessThanOrEqual(180 + 1e-9);
      }),
      RUN,
    );
  });

  it("does not depend on how many turns the bearing has made", () => {
    fc.assert(
      fc.property(point, bearing, drawn, (origin, b, d) => {
        expect(distance(destination(origin, b, d), destination(origin, b + 360, d))).toBeLessThan(TOLERANCE_M);
      }),
      RUN,
    );
  });
});

describe("arc and sector, at the lengths the map draws", () => {
  const steps = fc.integer({ min: 1, max: 48 });
  const spread = fc.double({ min: 1, max: 180, noNaN: true });

  it("keeps every arc point at the radius", () => {
    fc.assert(
      fc.property(point, drawn, bearing, spread, steps, (center, radius, b, width, n) => {
        const points = arc(center, radius, b, b + width, n);
        expect(points).toHaveLength(n + 1);
        for (const p of points) expect(Math.abs(distance(center, p) - radius)).toBeLessThan(TOLERANCE_M);
      }),
      RUN,
    );
  });

  it("closes the sector on its centre and never leaves the radius", () => {
    fc.assert(
      fc.property(point, drawn, bearing, spread, steps, (center, radius, b, width, n) => {
        const ring = sector(center, radius, b, width, n);
        expect(ring).toHaveLength(n + 3);
        expect(ring[0]).toEqual(center);
        expect(ring[ring.length - 1]).toEqual(center);
        for (const p of ring) expect(distance(center, p)).toBeLessThanOrEqual(radius + TOLERANCE_M);
      }),
      RUN,
    );
  });

  it("draws a ring at the antimeridian as one piece, with no jump of a whole turn", () => {
    fc.assert(
      fc.property(atAntimeridian, drawn, bearing, spread, (center, radius, b, width) => {
        const ring = sector(center, radius, b, width);
        for (let i = 1; i < ring.length; i += 1) expect(Math.abs(ring[i]![0] - ring[i - 1]![0])).toBeLessThan(180);
      }),
      RUN,
    );
  });
});

describe("formatCoordinates", () => {
  it("writes latitude first and reads back to within half a unit of the fourth decimal", () => {
    fc.assert(
      fc.property(anywhere, (p) => {
        const match = /^(\d+\.\d{4})° ([NS]) (\d+\.\d{4})° ([EW])$/.exec(formatCoordinates(p));
        expect(match).not.toBeNull();
        const [, y, ns, x, ew] = match!;
        expect(Math.abs((ns === "S" ? -1 : 1) * Number(y) - p[1])).toBeLessThanOrEqual(5.0001e-5);
        expect(Math.abs((ew === "W" ? -1 : 1) * Number(x) - p[0])).toBeLessThanOrEqual(5.0001e-5);
      }),
      RUN,
    );
  });
});
