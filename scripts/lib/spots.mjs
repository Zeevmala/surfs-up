/**
 * Parses and validates the gazetteer source (data/spots.psv) and turns it into GeoJSON.
 * Coordinates in the source are WGS84 (EPSG:4326), latitude then longitude.
 * GeoJSON output is [longitude, latitude].
 */

export const BREAK_TYPES = /** @type {const} */ (["reef", "point", "beach", "rivermouth"]);
export const WAVE_DIRECTIONS = /** @type {const} */ (["L", "R", "LR"]);
export const REGIONS = /** @type {const} */ ([
  "pacific", "north-america", "central-america", "south-america", "europe", "africa", "indian-ocean", "asia", "oceania",
]);
export const COMPASS = /** @type {const} */ ([
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
]);
const FIELDS = ["id", "name", "place", "country", "region", "lat", "lon", "type", "dir", "swell", "months", "level", "tier", "note"];

/**
 * @typedef {object} Spot
 * @property {string} id
 * @property {string} name
 * @property {string} place
 * @property {string} country
 * @property {typeof REGIONS[number]} region
 * @property {number} lat WGS84 latitude, degrees
 * @property {number} lon WGS84 longitude, degrees
 * @property {typeof BREAK_TYPES[number]} type
 * @property {typeof WAVE_DIRECTIONS[number]} dir
 * @property {typeof COMPASS[number]} swell direction the best swell comes from
 * @property {number} swellDeg the same as a bearing, degrees clockwise from north
 * @property {number[]} months best months, 1 to 12
 * @property {1|2|3|4} level
 * @property {1|2|3} tier
 * @property {string} note
 */

/**
 * Bearing of a 16-point compass direction, degrees clockwise from north.
 * @param {string} point
 * @returns {number}
 */
export function compassToDegrees(point) {
  const index = COMPASS.indexOf(/** @type {typeof COMPASS[number]} */ (point));
  if (index < 0) throw new Error(`Unknown compass point "${point}"`);
  return index * 22.5;
}

/**
 * Expand "11-3" to [11, 12, 1, 2, 3]. The range wraps the year end.
 * @param {string} range
 * @returns {number[]}
 */
export function expandMonths(range) {
  const match = /^(\d{1,2})-(\d{1,2})$/.exec(range);
  if (!match) throw new Error(`Bad month range "${range}"`);
  const first = Number(match[1]);
  const last = Number(match[2]);
  if (first < 1 || first > 12 || last < 1 || last > 12) throw new Error(`Month out of range in "${range}"`);
  const months = [];
  for (let m = first; ; m = (m % 12) + 1) {
    months.push(m);
    if (m === last) break;
  }
  return months;
}

/**
 * Parse the pipe-separated source. Throws on the first malformed line, naming it.
 * @param {string} text
 * @returns {Spot[]}
 */
export function parseSpots(text) {
  /** @type {Spot[]} */
  const spots = [];
  const seen = new Set();
  text.split(/\r?\n/).forEach((line, index) => {
    if (line.trim() === "" || line.startsWith("#")) return;
    const where = `data/spots.psv:${index + 1}`;
    const cells = line.split("|");
    if (cells.length !== FIELDS.length) throw new Error(`${where}: expected ${FIELDS.length} fields, found ${cells.length}`);
    const raw = Object.fromEntries(FIELDS.map((field, i) => [field, cells[i].trim()]));
    for (const field of FIELDS) if (raw[field] === "") throw new Error(`${where}: empty ${field}`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(raw.id)) throw new Error(`${where}: id "${raw.id}" is not a slug`);
    if (seen.has(raw.id)) throw new Error(`${where}: duplicate id "${raw.id}"`);
    seen.add(raw.id);
    const lat = Number(raw.lat);
    const lon = Number(raw.lon);
    if (!Number.isFinite(lat) || Math.abs(lat) > 90) throw new Error(`${where}: latitude ${raw.lat}`);
    if (!Number.isFinite(lon) || Math.abs(lon) > 180) throw new Error(`${where}: longitude ${raw.lon}`);
    const oneOf = (/** @type {readonly string[]} */ allowed, /** @type {string} */ field) => {
      if (!allowed.includes(raw[field])) throw new Error(`${where}: ${field} "${raw[field]}" is not one of ${allowed.join(", ")}`);
    };
    oneOf(REGIONS, "region");
    oneOf(BREAK_TYPES, "type");
    oneOf(WAVE_DIRECTIONS, "dir");
    oneOf(COMPASS, "swell");
    oneOf(["1", "2", "3", "4"], "level");
    oneOf(["1", "2", "3"], "tier");
    let months;
    try {
      months = expandMonths(raw.months);
    } catch (error) {
      throw new Error(`${where}: ${/** @type {Error} */ (error).message}`);
    }
    spots.push({
      id: raw.id, name: raw.name, place: raw.place, country: raw.country,
      region: /** @type {Spot["region"]} */ (raw.region), lat, lon,
      type: /** @type {Spot["type"]} */ (raw.type), dir: /** @type {Spot["dir"]} */ (raw.dir),
      swell: /** @type {Spot["swell"]} */ (raw.swell), swellDeg: compassToDegrees(raw.swell), months,
      level: /** @type {Spot["level"]} */ (Number(raw.level)), tier: /** @type {Spot["tier"]} */ (Number(raw.tier)), note: raw.note,
    });
  });
  return spots;
}

/**
 * GeoJSON FeatureCollection, EPSG:4326, coordinates [lon, lat].
 * `ms` is the month list as "|11|12|1|" so a style expression can test membership.
 * `windowDeg` is the open-water bearing nearest the swell direction, from data/windows.json (see build-windows.mjs).
 * @param {Spot[]} spots
 * @param {Record<string, { windowDeg: number | null }>} windows
 */
export function toGeoJSON(spots, windows) {
  return {
    type: "FeatureCollection",
    features: spots.map((spot) => {
      const { lat, lon, ...properties } = spot;
      const windowDeg = windows[spot.id]?.windowDeg;
      if (typeof windowDeg !== "number") throw new Error(`${spot.id}: no swell window in data/windows.json. Run npm run build:windows.`);
      return {
        type: "Feature",
        id: spot.id,
        geometry: { type: "Point", coordinates: [lon, lat] },
        properties: { ...properties, windowDeg, ms: `|${spot.months.join("|")}|` },
      };
    }),
  };
}
