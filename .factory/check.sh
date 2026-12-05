#!/usr/bin/env bash
# The gate. The factory runs the default branch's copy of this file after every
# build, on a runner with a read-only token. Exit non-zero to fail the run.
# Deterministic: no tile, DEM or OpenStreetMap request. The scripts that need the
# network (build:land, build:windows, verify:spots, qa:render) are not part of it;
# their output is committed and the tests check it against its sources.
set -euo pipefail
export CI=true
APP_DIR=.
cd "$APP_DIR"

node design/scripts/build-surf.mjs --check   # generated theme tokens match their source
npm run lint                                 # no hand-written colours outside the tokens
npm run typecheck
npm run test                                 # design contrast and CVD rules, then unit, property, data and document tests
npm run build
