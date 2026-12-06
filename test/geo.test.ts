import { describe, expect, it } from "vitest";
import { EARTH_RADIUS_M, arc, destination, distance, formatCoordinates, sector } from "../src/lib/geo";
import type { LonLat } from "../src/types";

describe("destination", () => {
  it("moves one degree of latitude per 111.195 km due north", () => {
    const [lon, lat] = destination([10, 0], 0, (Math.PI / 180) * EARTH_RADIUS_M);
    expect(lon).toBeCloseTo(10, 9);
    expect(lat).toBeCloseTo(1, 9);
  });

  it("is the inverse of distance on every bearing", () => {
    const origin: LonLat = [-158.053, 21.665];
    for (let bearing = 0; bearing < 360; bearing += 45) {
      expect(distance(origin, destination(origin, bearing, 9000))).toBeCloseTo(9000, 3);
    }
  });

  it("keeps longitude continuous across the antimeridian instead of wrapping", () => {
    // Cloudbreak, Fiji, is 2.8 degrees west of the antimeridian; 400 km east crosses it.
    const [lon, lat] = destination([177.188, -17.886], 90, 400_000);
    expect(lon).toBeGreaterThan(180);
    expect(lon).toBeLessThan(182);
    expect(Math.abs(lat + 17.886)).toBeLessThan(0.2);
  });

  it("returns the origin for zero distance", () => {
    expect(destination([34.767, 32.089], 123, 0)).toEqual([34.767, 32.089]);
  });

  it("stays finite at a pole", () => {
    const [lon, lat] = destination([0, 90], 180, 1000);
    expect(Number.isFinite(lon)).toBe(true);
    expect(lat).toBeLessThan(90);
  });
});

describe("arc and sector", () => {
  it("puts every arc point at the radius", () => {
    const center: LonLat = [24.932, -34.032];
    for (const point of arc(center, 9000, 160, 205)) expect(distance(center, point)).toBeCloseTo(9000, 3);
  });

  it("closes the sector on its centre", () => {
    const center: LonLat = [-9.085, 39.612];
    const ring = sector(center, 9000, 292.5, 45, 8);
    expect(ring[0]).toEqual(center);
    expect(ring[ring.length - 1]).toEqual(center);
    expect(ring).toHaveLength(8 + 3);
  });

  it("draws a sector that spans the antimeridian as one piece", () => {
    const ring = sector([179.9, -17], 30_000, 90, 45);
    const lons = ring.map((p) => p[0]);
    expect(Math.max(...lons) - Math.min(...lons)).toBeLessThan(1);
  });
});

describe("formatCoordinates", () => {
  it("writes latitude first with hemisphere letters and four decimals", () => {
    expect(formatCoordinates([-158.053, 21.665])).toBe("21.6650° N 158.0530° W");
    expect(formatCoordinates([115.088, -8.815])).toBe("8.8150° S 115.0880° E");
  });
});

describe("the build scripts", () => {
  it("take their spherical geometry from src/lib/geo.ts and keep no copy of it", async () => {
    const fs = await import("node:fs");
    for (const name of ["build-windows.mjs", "verify-spots.mjs"]) {
      const source = fs.readFileSync(new URL(`../scripts/${name}`, import.meta.url), "utf8");
      expect(source, name).toContain('from "../src/lib/geo.ts"');
      expect(source, name).not.toMatch(/Math\.(asin|atan2)\b/);
    }
  });
});
