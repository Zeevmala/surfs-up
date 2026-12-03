// Renders the app in headless Chromium for a visual check. Not part of the gate: it needs the tile
// hosts. Start `npm run dev` or `npm run preview` first.
//
//   node scripts/qa-render.mjs [outDir] ["name::hash::theme::WxH" ...]
//   QA_URL=http://localhost:4173/ QA_SCALE=2 node scripts/qa-render.mjs shots
//
// Headless Chromium draws with SwiftShader, so these frames prove layout, colour and data, not speed.
import fs from "node:fs";
import { createRequire } from "node:module";

const DEFAULT_VIEWS = [
  "globe-light::m=12",
  "globe-dark::m=7::dark",
  "pipeline::spot=pipeline&m=12",
  "j-bay::spot=j-bay&m=7",
  "uluwatu-dark::spot=uluwatu&m=7::dark",
  "cloudbreak-antimeridian::spot=cloudbreak&m=6",
  "phone::m=12::light::390x844",
  "phone-card::spot=nazare&m=11::dark::390x844",
];

const { chromium } = createRequire(import.meta.url)("playwright");
const [outDir = "qa-shots", ...requested] = process.argv.slice(2);
const views = requested.length > 0 ? requested : DEFAULT_VIEWS;
const base = process.env.QA_URL ?? "http://localhost:5173/";
const scale = Number(process.env.QA_SCALE ?? 1);
fs.mkdirSync(outDir, { recursive: true });

let problems = 0;
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const view of views) {
  const [name, hash = "", theme = "light", size = "1280x800"] = view.split("::");
  const [width, height] = size.split("x").map(Number);
  // Reduced motion stops the swell animation, so the map can report that it has finished loading.
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: theme, reducedMotion: "reduce", hasTouch: width <= 960 });
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() !== "error" || message.text().includes("GPU stall")) return;
    problems += 1;
    console.log(`[${name}] console error: ${message.text().slice(0, 240)}`);
  });
  page.on("pageerror", (error) => {
    problems += 1;
    console.log(`[${name}] page error: ${error.message.slice(0, 300)}`);
  });
  await page.goto(`${base}#${hash}`);
  await page
    .waitForFunction(() => window.__map && window.__map.loaded() && window.__map.areTilesLoaded(), null, { timeout: 120_000 })
    .catch(() => {
      problems += 1;
      console.log(`[${name}] the map did not finish loading in 120 s`);
    });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${outDir}/${name}.png` });
  console.log(`rendered ${name}`);
  await context.close();
}
await browser.close();
if (problems > 0) {
  console.error(`${problems} problem(s)`);
  process.exit(1);
}
