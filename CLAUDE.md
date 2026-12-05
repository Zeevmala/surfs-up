# Surf's Up

A static web map of 131 surf breaks on a globe of the seafloor. MapLibre GL JS 6, Vite, strict TypeScript, no backend and no API key. Published with GitHub Pages at https://zeevmala.github.io/surfs-up/.

## Commands

| Command | Does | Network |
| --- | --- | --- |
| `npm run dev` | Dev server on port 5173 | tiles |
| `bash .factory/check.sh` | The gate: token check, lint, typecheck, tests, build | none |
| `npm run build:design` | `design/tokens/surf.tokens.json` to `design/dist/` | none |
| `npm run build:spots` | `data/spots.psv` + `data/windows.json` to `public/data/spots.geojson` | none |
| `npm run build:windows` | Recomputes each break's swell window from the DEM, then `build:spots` | DEM tiles |
| `npm run build:land` | Natural Earth 10 m land and reefs to `public/data/` | Natural Earth |
| `npm run verify:spots` | Checks each position against named OpenStreetMap features | OpenFreeMap |
| `npm run qa:render` | Screenshots of a running server, for a visual check | tiles |

## Layout

- `data/spots.psv`: the gazetteer, one break per line, `lat|lon` order. The only hand-edited data.
- `design/cartowolf/`: the Cartowolf design system, vendored from the factory at the commit in `VERSION`. Do not edit; re-vendor.
- `design/tokens/surf.tokens.json`: this project's map and data colours for both themes. `design/test/surf.test.mjs` holds the rules they must pass.
- `src/map/style.ts`: the whole basemap, built from tokens. `src/map/spots-layer.ts`, `swell.ts`, `icons.ts`: the data layer.
- `src/lib/geo.ts`: all spherical geometry; `test/geo.property.test.ts` holds its invariants with generated inputs (fast-check, fixed seed). `src/ui/`: panel, legend, season bar, controls.
- `docs/designs/`: approved designs. `docs/brain/`: decisions and lessons. `test/docs.test.ts` holds both to their formats and checks the counts and the site address the documents state.

## Rules specific to this project

- All coordinates are WGS 84 (EPSG:4326), `[lon, lat]` in code and GeoJSON. The map draws them on MapLibre's globe.
- Colours come from tokens. A colour that fails a design test is fixed in the token, not in the threshold.
- Generated files (`public/data/*.geojson`, `data/windows.json`, `design/dist/*`) are committed so the gate needs no network. Change the source and rerun the script. This is the one exception to the factory rule against committing data files; see `docs/brain/DECISIONS.md`.
- Depth is the Terrain Tiles DEM (ETOPO1 below sea level, about 1.8 km cells). It is a picture of the seafloor, not a chart. Do not add a claim that depends on nearshore depth.

<!-- factory:start -->
## Factory

This repo is built by a design-gated factory. Humans approve designs and merge pull requests. Unattended runs build one ticket at a time and give it a first review.

- Approved designs live in `docs/designs/`, indexed by `docs/designs/SITEMAP.md`. A ticket implements one slice of one design and links it.
- EGM artifact directory: docs/designs/drafts
- The gate is `bash .factory/check.sh`.
- Ticket labels: `needs-triage`, `needs-info`, `ready-for-agent`, `agent-in-progress`, `in-review`, `ready-for-human`.

### Brain
Shared context lives in the factory repository's `brain/` (unattended runs get a copy in `.factory-run/brain/`); this project's own is `docs/brain/`.
- Read `brain/FACTS.md`, `brain/PRINCIPLES.md`, `brain/STACK.md` and the playbook for your role before any task, and `docs/brain/DECISIONS.md` and `docs/brain/lessons/` before changing this project. Search the decisions and lessons for the ticket's key terms before you design anything.
- Never overwrite a brain entry. Add a new dated entry that says what it replaces: `(replaces YYYY-MM-DD)`, plus that entry's opening words when the date has more than one. Replace a shared decision from this project only when the ticket asks for it.
- Always date: entries start with `YYYY-MM-DD`; new lesson files are named `docs/brain/lessons/YYYY-MM-DD-issue-N.md` and start with YAML frontmatter (`date`, `ticket`, `tags`).
- State facts about the owner or the project only if they are in `brain/FACTS.md` or provable from the code. Otherwise leave them out.

### Always
- Write the failing test before the code that makes it pass.
- Run the gate commands and report what they printed before saying anything passes.
- Use the terms in `GLOSSARY.md` for names. Keep changes inside the ticket.

### Ask first
In a session with a person, ask. In an unattended run, write the question to `.factory-run/BLOCKED.md` and stop.
- Adding or upgrading a dependency the design does not name.
- Changing a public interface, a database schema, or a data format.
- Anything the ticket and the design disagree about.

### Never
- Edit `.github/`, `.factory/`, `REVIEW.md`, `.claude/approvals.yml` or `.claude/classifiers/` from an unattended run.
- Weaken or delete a test, lint rule or type check to get to green.
- Commit credentials, `.env` files, model weights or data files.
- Push to the default branch or merge a pull request.
<!-- factory:end -->
