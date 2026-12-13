# Teams

Who owns what in this repository. Department ids match the check prefixes in `.factory/evals.sh`
and the release gate in the factory's `brain/playbooks/pm.md`.

| Department | Id | Owns | Release gate items | Where it shows |
|---|---|---|---|---|
| **Project management** | `pm` | The milestone, the release gate, the critical path, the owner's questions | All; signs off release | "Road to production" issue (`pm-report`), `.claude/agents/project-manager.md` |
| Development | `dev` | Code, build, tests | Gate, CI | `.factory/check.sh`, `test/`, `src/`, `dev.*` evals |
| QA | `qa` | Acceptance criteria, regression tests, the review checklist | Regression evals, review queue | `.factory/review-checklist.md`, `.factory/evals.sh`, `qa.*` evals |
| Data | `data` | Sources, licences, fetch and rebuild scripts, freshness | Data provenance | `data/spots.psv`, `scripts/build-*.mjs`, `NOTICE.md`, `data.*` evals |
| Spatial | `geo` | CRS, geometry validity, coordinate order, units, extents | Spatial | `public/data/*.geojson`, `src/lib/geo.ts`, `geo.*` evals |
| Design | `design` | The interface and the map: brand book, accessibility, phone and desktop layout | Design | `design/tokens/`, `design/test/`, `src/map/style.ts`, `docs/designs/`, `design.*` evals and screenshots |
| Platform | `site` | Hosting, HTTPS, headers, size budget, uptime | Live | `.github/workflows/pages.yml`, `site.*` evals |

The project manager does not build. It reads every department's evidence once a day, keeps the
"Road to production" issue current and asks the owner only what the owner alone can decide.
