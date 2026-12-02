/**
 * Reads elevations from Terrain Tiles (terrarium PNG, Web Mercator XYZ, EPSG:3857 tiling of WGS84 input).
 * Used at build time only. Needs the `pngjs` package.
 */
import { PNG } from "pngjs";

const TILE = 256;
const cache = new Map();

/** @param {number} z @param {number} x @param {number} y */
async function tile(z, x, y) {
  const key = `${z}/${x}/${y}`;
  if (!cache.has(key)) {
    cache.set(
      key,
      (async () => {
        const response = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${key}.png`);
        if (!response.ok) throw new Error(`terrarium ${key}: HTTP ${response.status}`);
        return PNG.sync.read(Buffer.from(await response.arrayBuffer()));
      })(),
    );
  }
  return cache.get(key);
}

/**
 * Elevation in metres at a WGS84 position, nearest pixel at the given zoom.
 * Longitude is wrapped to ±180 first, so rays that cross the antimeridian read the right tile.
 * @param {number} lon @param {number} lat @param {number} [z]
 */
export async function elevation(lon, lat, z = 10) {
  const n = 2 ** z;
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  const fx = ((wrapped + 180) / 360) * n;
  const rad = (lat * Math.PI) / 180;
  const fy = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  const x = Math.min(n - 1, Math.floor(fx));
  const y = Math.min(n - 1, Math.max(0, Math.floor(fy)));
  const png = await tile(z, x, y);
  const px = Math.min(TILE - 1, Math.floor((fx - x) * TILE));
  const py = Math.min(TILE - 1, Math.floor((fy - y) * TILE));
  const i = (py * TILE + px) * 4;
  return png.data[i] * 256 + png.data[i + 1] + png.data[i + 2] / 256 - 32768;
}
