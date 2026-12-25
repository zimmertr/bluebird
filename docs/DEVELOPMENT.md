# Local Development

Run the backend and frontend separately when you want hot-reload.

Backend:

```bash
cd backend
pip install -r requirements.txt
LOG_LEVEL=TRACE uvicorn app.main:app --reload --port 8000
```

While it runs, Prometheus metrics are served at `http://localhost:9464/metrics`
(its own port, never a route on the app, see
[ARCHITECTURE.md](ARCHITECTURE.md#metrics)); set `METRICS_PORT=0` to turn that
off.

With no `DATABASE_URL` the backend runs without the shared cache, as the
backend suite does: discovery asks Overpass, each overlay fetches for itself,
and every limit counts in the process
([ARCHITECTURE.md](ARCHITECTURE.md#the-shared-cache)). To try it with one, run
the database `make test-backend-db` builds and point `DATABASE_URL` at it. The
backend applies its migrations on start. The places table stays empty until a
fill, so discovery still asks Overpass.

```bash
docker build -t bluebird:test-db tests/db
docker run -d --rm --name bluebird-dev-db -p 5432:5432 -e POSTGRES_PASSWORD=test bluebird:test-db
DATABASE_URL=postgresql://postgres:test@localhost/postgres LOG_LEVEL=TRACE uvicorn app.main:app --reload --port 8000
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server comes up on `http://localhost:5173` and proxies `/api` requests to the backend on `:8000`. `npm run build` produces `dist/` the way the image does, and `npm run preview` serves that build.

To run the whole stack the way it ships instead, build the image and bring it up
detached:

```bash
docker compose up --build -d
docker compose logs -f
```

Compose starts no database, so the app runs without the shared cache, as the
backend does above with no `DATABASE_URL`.

## Tests and Checks

CI runs all of these on every PR, so run the ones your change touches first.
Each is one `make` target at the repo root, and each target runs its check
inside Docker, so nothing needs installing on the host beyond Docker and
`make`:

| Target | What it runs |
|---|---|
| `make typecheck` | `npx tsc --noEmit` over the frontend |
| `make lint-frontend` | `npm run lint` (ESLint), then the self-test that proves the rules are not vacuous |
| `make test-frontend` | `npm ci --ignore-scripts && npm test` (Vitest) |
| `make check-api` | `npm run check:api`: the frontend API types still match the committed OpenAPI snapshot |
| `make test-backend` | `pytest`, which skips the tests marked `db` |
| `make test-backend-db` | `pytest -m db`: the shared cache's tests, against a throwaway PostgreSQL with PostGIS |
| `make test-fill` | the planet fill's suite, in the fill image's test stage, against the same kind of throwaway database |
| `make check-openapi` | `python scripts/generate_openapi.py --check`: the committed snapshot still matches the app |
| `make typecheck-backend` | `mypy app` at the version `requirements-dev.txt` pins, with the settings in `backend/mypy.ini` |
| `make lint-backend` | `ruff check backend/ fill/` at the version CI pins |
| `make lighthouse` | the cold-load audit below |
| `make browser` | the browser suite below |

The `Makefile` is the list of commands, and every target has the same shape.
This is `make test-frontend`, typed out:

```bash
docker run --rm -v "$PWD":/repo -w /repo/frontend mirror.gcr.io/library/node:$(cat .node-version)-alpine \
  sh -c "npm ci --ignore-scripts && npm test"
```

One Vitest run covers two projects, split by file extension: `node` runs every
`*.test.ts` (pure logic, no DOM) and `dom` runs every `*.test.tsx` (a component
rendered in jsdom and driven with Testing Library). Add `-- --project dom` (or
`node`) to the `npm test` above to run one of them.

Six things that shape follows from:

- **Every container mounts the repo root**, never `frontend/` or `backend/`
  alone. Two browser suites read the manifests the backend commits under
  `backend/tests/data/`, the API type check reads `backend/openapi.json`, the
  backend tests that read `frontend/src`, the workflows, the `Dockerfile` and
  the license notices fail without the root, and a bare `frontend/` mount lets
  Tailwind scan a stale `dist/`. The one container that mounts nothing is
  `make test-fill`'s, whose image carries every file its suite reads.
- **The Node major lives in `.node-version` alone.** The Makefile reads it for
  every container and CI reads it through `setup-node`, so the checks run on
  the runtime the image builds the app with. The `Dockerfile` cannot read a
  file in a `FROM` line, so it keeps a literal tag, and
  `backend/tests/test_node_version.py` fails when the two disagree.
- **`lint-frontend` and `check-api` run no `npm ci`.** The linter and the type
  generator are packages apart, and each script installs its own (see the
  notes below).
- **`typecheck-backend` installs the app's own dependencies**, not mypy
  alone. The pydantic plugin and the FastAPI and Starlette signatures it
  checks against come from them, and without them those calls read as `Any`
  and hide real errors.
- **`lint-backend` runs from the repo root**, which is what CI does. The rules
  live in `backend/ruff.toml`, and `known-first-party = ["app"]` there is what
  makes the import order the same from either working directory. Ruff is
  pinned because its default rule set changes between releases.
  `fill/ruff.toml` extends those rules for the Python the fill image runs,
  Debian's 3.13, so a fix ruff suggests never needs syntax that image cannot
  parse.
- **No `npm ci` runs install scripts**, here, in CI and in the image build
  (#633). No package in the lockfiles needs its install script on Linux: the
  app's has two, `fsevents` (macOS only) and `@scarf/scarf`, which only reports
  the install to scarf.sh, and esbuild and the other native tools ship their
  binaries as optional dependencies. Every package folder under `frontend/`
  carries an `.npmrc` with `ignore-scripts=true`, which npm applies to any
  install there, and the existing calls pass `--ignore-scripts` too.

### The shared cache's tests

`make test-backend` runs without a database, the way CI's `Backend Tests`
does, and skips every test marked `db` (#760). `make test-backend-db` builds
`backend/tests/db/Dockerfile`, PostgreSQL 19 with PostGIS from PGDG, starts it
on a Docker network, runs `pytest -m db` against it through
`TEST_DATABASE_URL`, and removes it, pass or fail. The image is built here
rather than pulled as `postgis/postgis` because that one has no arm64 build, and
it installs the server again beside PostGIS, because PGDG builds each PostGIS
against its newest minor and the pinned image can lag it. A test takes the database through the `database` fixture in
`backend/tests/conftest.py`, which empties every table first, so no test sees
another's rows. The database and its network take names unique to the run,
so two sessions can run the target at once.

`make test-fill` builds the fill image twice, once as it ships and once as its
`test` stage, which adds pytest, the app's migrations and `services/http.py`.
It starts the same database under a name unique to the run, runs the suite in
the test stage against it, and removes both on the way out. The suite holds
the fill's copies of `lock_key` and `USER_AGENT` to the app's, and fills a
fixture planet end to end.

### Coverage and unused code

Three more targets measure the code rather than check it. CI runs none of
them, and none has a floor:

| Target | What it runs |
|---|---|
| `make coverage-frontend` | Vitest with V8 coverage: lines and branches per module, and an HTML report in `frontend/coverage/` |
| `make coverage-backend` | pytest with branch coverage over `app`: the lines no test reached, and an HTML report in `backend/htmlcov/` |
| `make check-unused` | Knip over `frontend/` and Vulture over `backend/app` |

A coverage report says which lines no test runs. It cannot say whether a test
that runs a line would fail if the line broke, and a floor rewards the tests
that would not. Read the report for the modules a change touches, and add a
test where a branch you wrote shows up unreached. `make coverage-backend` runs
without a database, as `make test-backend` does, so the tests marked `db` skip
and the modules only they reach read lower than they are.

The Vitest config serves every `?raw` import from a virtual module of its own.
V8 otherwise counts a source that a test reads as text as loaded with no
statements, and `branding.test.ts` reads every file under `src/` that way, so
every module no test ran reported 0 of 0 lines.

`make check-unused` fails on an export nothing imports, a file nothing
reaches, a dependency nothing uses, and a backend function, class or field
that Vulture finds no reader for. Each deliberate exception carries its reason
beside it, in `frontend/tools/knip/knip.jsonc` and
`backend/vulture_allowlist.py`. A name a framework calls (a route, a
validator, a Pydantic field) goes in the allowlist under the comment that says
why: regenerate the entries with `vulture app --make-whitelist` and keep the
groups. Knip is a package apart under `frontend/tools/knip`, like the linter,
and the target installs every package Knip reads before it runs. Run it before
a refactor lands.

### The backend's dependency lock

`backend/requirements.in` holds the backend's direct pins, and it is the file
to edit. `backend/requirements.txt` is pip-compile's lock of it: every
distribution the image installs, the indirect ones such as Starlette included,
each with its hashes. The image installs it with `--require-hashes`, and
GitHub's dependency graph reads it, which is what lets an advisory against an
indirect package raise an alert. `requirements-dev.in` adds the test tools on
top, constrained to that lock, and `requirements-dev.txt` is its lock, so the
suite runs against the versions the image ships. Never edit either `.txt` by
hand. After changing a pin in a `.in` file, rewrite both locks and commit all
four files:

```bash
make lock-backend
```

The target runs pip-compile on `python:3.15-alpine`, the image's own base, so
every environment marker resolves for the platform that installs the lock. It
keeps every pin the locks already hold; to move one indirect package, add
`--upgrade-package NAME` to both `pip-compile` commands in the target. The
version of pip-tools is the one Renovate runs (`constraints.pipTools` in
`.github/renovate.json`), because Renovate rewrites the same two files from
their `.in` files and its output must read the same way. Move the two together. `Python Lint` runs the same target and fails on any diff, so a pin in a
`.in` file that its lock doesn't hold fails the PR. pip-compile holds the dev
lock to the runtime one through `requirements-dev.in`'s `-c requirements.txt`,
and the image's `pip install --require-hashes` refuses a package without a
hash.

### Where a source check lives

Some rules are about what a file SAYS rather than what it does: a component
must not spell a hue, `App.tsx` must not key an effect on a per-keystroke
array, one module alone may call `fetch`. Those used to be Vitest files that
imported a source with `?raw` and searched its text. Since issue #408 the rule
of where one lives is the one in the root `CLAUDE.md`, decided by what the check
needs to know:

- **A ban or a presence rule over one tree's syntax is a lint.** It lives in
  `frontend/tools/eslint/`: the class bans in `eslint.config.js`, and every
  per-file check under `checks/` as a rule of its own (`plugin.js` says how a
  check is written). A lint reads the syntax tree, so a comment about a rule is
  not a violation of it, and it reports the line in the editor. Each check has
  fixtures under `fixtures/checks/`, and `selftest.js` fails unless they report
  every message the check carries, alone and at the check's real file.
- **A measurement or a comparison between two artifacts stays a test.** A
  contrast ratio, a pixel sum, a count of approved tooltips, a source against a
  value a module exports, TypeScript against Python, `index.html` against the
  sources, CSS (which ESLint does not parse).
- **A few text tests stay by decision**, named below.
- On the backend, a banned import is a ruff rule: `TID251` in
  `backend/ruff.toml` fails a bare `HTTPException` wherever a request is
  answered. `BLE` fails a broad `except` that neither re-raises nor logs its
  traceback, unless its `noqa` says why.
- A helper the backend defines once is a case in
  `backend/tests/test_single_home.py`, which fails naming the file that grew a
  second copy.

The per-file checks, by module:

| Module | Checks | What they hold |
|---|---|---|
| `checks/accessibility.js` | `glyphs-hidden`, `new-tab-anchors-named`, `model-picker-roles`, `compare-notes-no-control`, `disabled-reason-twin` | Every glyph is `aria-hidden`; a new-tab link says so; the model picker's roles and names; the chart's notes carry no control; every `aria-describedby` has an `SR_ONLY` twin |
| `checks/app.js` | `app-effect-keys`, `app-drawer`, `app-chart-selection`, `app-memoized`, `results-panels-memo-props`, `app-run-on-open`, `app-panel-point-sample`, `app-arriving-field`, `app-resize-grips`, `app-results-mode`, `table-row-memo-props`, `table-pending-row-memoized` | `App.tsx`'s effects and memoized children: no effect keyed on a per-keystroke array, stable props on the three memoized components and on the table's memoized rows, the Metrics table's one-hour flag read off the panel and the results table's off the report, one `ResizeGrip` spelling, the results bar and mode control |
| `checks/app.js` | `forecast-selection-hook`, `ranking-knobs-hook`, `results-layout-hook`, `destination-inputs-hook`, `draw-mode-hook`, `presented-report-hook`, `report-csv-rows-keys`, `analyze-command-hook`, `timeline-hook`, `chart-compare-hook`, `table-view-hook`, `url-sync-hook`, `results-view-hook`, `run-on-open-hook` | The hooks cut out of `App.tsx` (#409): each carries the requirements its subject took with it, and a count of the effects it took, so `app-effect-keys`' floor for `App.tsx` and the hook counts add up to the effects there were |
| `checks/app.js` | `app-map-stage`, `map-stage`, `map-stage-memo-props`, `analysis-overlay-clock`, `map-stage-anchors`, `chrome-bottom-offsets`, `map-legend-anchors`, `layers-popover-dismiss`, `app-transport-anchor`, `app-docked-panels` | App renders the map column once through `MapStage` and builds nothing for it; `MapStage` runs no effect, renders the rows once, and hands `MapView` only members of its inputs; the loading card runs its own clock; no bottom offset or bottom-anchored legend spelled in a component; the Layers popover closes on a click away and on Escape; the docked panel defaults and floors |
| `checks/app.js` | `grid-layer-hook`, `app-grid-gate`, `app-grid-asked-once`, `app-grid-pixels`, `app-paced-fetch`, `app-grid-pace`, `app-compare-pace`, `app-compare-pace-bar` | One flag gates the forecast grid; the grid gets decoded pixels; every paced fetch hands over `onPace` and clears its wait |
| `checks/app.js` | `app-url-writes`, `app-no-storage`, `app-pair-color`, `app-pair-color-index`, `app-pair-color-rows` | `useUrlSync.ts` writes history in one place, and `App.tsx` and its hooks name no storage; one allocator gives every comparison colour |
| `checks/data.js` | `one-api-door`, `schema-types-only`, `entries-inside-boundary`, `chart-lazy`, `chart-never-static`, `results-lazy`, `results-never-static`, `logo-hashed` | One module calls `fetch`; the generated schema is imported for types; every entry renders inside the boundary; the chart and the results load lazily; the logo is the hashed asset |
| `checks/data.js` | `area-cap-published`, `archive-reach-published`, `aqi-horizon-published`, `panel-limit-props`, `messages-limit-state`, `calendar-limit-args`, `aqi-fetch-horizon-arg` | A published limit is read from `/api/capabilities` and reaches a surface as a prop or an argument, never as a number |
| `checks/data.js` | `open-meteo-throw-tail`, `open-meteo-copy`, `comparison-blocker-copy`, `snow-mark-shared` | Error copy ends on the standing tail and avoids the retired phrases; the approved blocker lines; the snow mark comes from one module |
| `checks/data.js` | `column-drag-shared`, `column-drag-header`, `column-drag-picker`, `drag-ghost-inert`, `column-drag-draw`, `column-gesture-document`, `column-resize-handle` | Both surfaces that reorder columns use the shared gesture module and draw a drag the same way; both header gestures track the document, and the resize handle's press reaches neither the reorder nor the sort |
| `checks/data.js` | `terrain-elevation-fallback` | A fetch of places decides the terrain-height fallback per place, from its type, never for the whole fetch |
| `checks/data.js` | `clamp-one-home`, `finite-number-one-home`, `number-format-one-home`, `round-one-home`, `feet-per-meter-one-home`, `globe-one-home`, `missing-mark-one-home`, `time-units-one-home`, `retry-after-one-home`, `abort-test-one-home`, `unavailable-mark-one-home` | A rule the frontend once spelled several ways is spelled only in its home: a clamp, a finite-number test, a grouped number, a rounding, the feet-per-metre factor, the globe's bounds, the missing-value dash and the `N/A` mark, the time units and the hour floor, a `Retry-After`, and a cancel |
| `checks/map.js` | `map-view-wiring`, `map-shared-rules`, `map-home-basemap`, `map-home-popups`, `map-home-results`, `map-popups-owned`, `map-drag-owned` | `MapView.tsx` declares no helper, adds no source or layer, listens for `load` alone, opens no popup, mounts every feature once through `mountFeatures`, seeds no ref from a prop, reads the restored ring only on load, writes the controller in one effect, is exported as `memo(MapView)` and imports `map.css`; every map helper has one home; every popup the map opens, and every listener that could open one, goes through `mapPopups.ts`, which hands MapLibre an element and never a string of HTML, and only the ring's handles start a drag |
| `checks/map.js` | `map-basemap-layers`, `map-basemap-declares`, `map-grid-declares`, `map-results-declares`, `map-poi-declares`, `map-popups-declares`, `map-popups-system-declares`, `map-attribution-folded`, `map-grid-layer` | The clickable peaks and lakes share one floor, one look and one lake class, and each halo is built from its label; the top-level functions each map module may declare; the attribution folds on add; the grid switches its style by one filter and leaves the map by its layer's visibility |
| `checks/styles.js` | `style-call-site-classes`, `style-own-glyphs`, `style-icon-module`, `style-own-popover`, `style-popover-shell`, `style-one-placement`, `style-placement-caller`, `style-placement-module`, `style-page-ground`, `style-micro-not-pressed` | No call site re-widths a segment, sizes an icon or a choice, draws a glyph, positions a panel, spells the page ground or sets a button or a link at the micro step |
| `checks/styles.js` | `style-map-chrome`, `style-map-wrapper`, `style-map-legend-chip`, `style-map-rows`, `style-map-layers-chip`, `style-results-bar`, `style-app-micro`, `style-legend-ramp`, `style-layer-rows`, `style-search-box`, `style-chart-metric`, `style-axis-item`, `style-rank-cell` | The map's rows and chips, the results bar, the legend strip, the Layers rows, the search box, the chart select and the rank cell wear their roles |
| `checks/styles.js` | `value-hex`, `map-paint-named` | A colour and an app layer's paint number are written only in their owners: `colors.ts`, `chartColors.ts`, `popupChrome.ts`, `map/mapStyles.ts` and each overlay's pure module |
| `checks/styles.js` | `style-menu-unfurls`, `style-one-card`, `style-one-card-worn`, `style-no-os-theme` | Every menu unfurls out of its control as one card; only `Card.tsx` spells a card's head, foot and section heading, and the controls card and the map card each draw one `Card`; nothing paints by the operating system's theme under the app's own switch |
| `checks/styles.js` | `style-metrics-table`, `style-panel-messages`, `style-message-list`, `style-notice-once`, `style-live-region`, `style-analyze-badge`, `style-panel-no-status`, `style-draw-counter`, `style-draw-readout`, `style-coord-gutter`, `style-model-picker-quiet`, `style-window-messages` | The Metrics grid's boxes and buttons; every message is in the one list the Analyze button's badge opens, with one live region beside the badge and a blocked button greyed rather than disabled; the draw counter is the one bare `STATUS` outside it, its point count in `DrawReadout`, beside the coordinates box's flag, which rides `COORD_BOX.flagged` |

The text tests that stay, and why:

| Test | What it reads | Why it stays a test |
|---|---|---|
| `metrics.test.ts` | twelve consumer files | The precipitation `toFixed` guard: kept by the maintainer's decision |
| `branding.test.ts` | every file under `src/` | The branding scan: kept by the maintainer's decision (its backend twin, `test_branding.py`, too) |
| `styles.test.ts` | the `sources` glob | The divider and fade guards: kept by the maintainer's decision. The radius scale reads its allowed set from `RADIUS`; the tooltip counts are a count of approved tooltips |
| `styles.test.ts` | the `roleImporters` glob | Every exported role has an importer: a comparison between `styles.ts` and every other file |
| `styles.test.ts` | the five panel files | `CHOICE_ROW` and `CHOICE_INPUT` counts per file, and their total: a sum across files |
| `styles.test.ts` | `MapRows.tsx`, `LayersPopover.tsx`, `SearchBox.tsx`, `MapLegend.tsx` | The slots, the chips and the menu role each file wears, the order of the Layers rows, and the legend box, a region bounded by a comment rather than by a node |
| `styles.test.ts` | `index.css`, `map.css` | CSS, which ESLint does not parse |
| `legal.test.ts` | the pages and the provider list | The pages' claims against `LICENSE` and `dataSources.ts` |
| `coldLoad.test.ts` | `index.html` | The preconnect hints against the hosts the modules export |
| `api-compat.test.ts` | `tools/api-types/package.json` | The generator's manifest against the frontend scripts |
| `hooks/useCapabilities.test.ts` | `forecastWindow.ts` | Each window bound against the value the module exports |
| `utils/openMeteo.test.ts` | the two hooks, the three Open-Meteo modules | The coverage sentence and the unreadable-body sentence against the constants the modules export |
| `utils/openMeteoAggregate.test.ts` | `openMeteoAggregate.ts`, `aggregation.py` | The TypeScript port against the Python it mirrors |
| `utils/results/resultsSheet.test.ts` | `styles.ts` | The rows' four numbers and the legend card's cap against the numbers the arithmetic uses |
| `utils/basemapPoi.test.ts` | `map/basemap.ts` | The clickable layers against the ids `POI_LAYERS` exports, and the line-placed lake's label offset against the peak's: a comparison with a module's own constants, and a measurement |

### The cold-load budgets

CI audits the first screen with Lighthouse and fails the PR when a byte or
timing budget is crossed (issue #337). `make lighthouse` runs the same audit
locally: it builds the image, serves it on a docker network, and points
Lighthouse CI at it from a container that already carries Chromium. A failed
audit leaves the served container running, and `docker rm -f lh-target`
clears it.

The budgets themselves, and why the audit blocks every third-party host, are in
`.github/lighthouserc.js`. Reports land in `.lighthouseci/` (git-ignored); the
CI run keeps the same files as a workflow artifact. Measure before and after
whenever a change could touch what the first screen loads, and put both numbers
on the PR.

The first screen fetches one chunk, `shared`, for the code it has in common
with the lazy chunks (the results, the chart, the Summary, the tutorial, the CSV export).
`frontend/vite.config.ts` names that group, because Rolldown would otherwise cut
a chunk for every set of lazy chunks that shares some of that code, and each
file costs about 1,400 B of response headers on top of its bytes. So a new lazy
chunk adds no file to the first load. The privacy, terms, scoring and 404 pages
keep Rolldown's own chunks and load none of the app's code. Record:
[0486](architectural-decision-records/0486-the-first-screens-shared-code-is-one-chunk.md)

The results view (the bar, the table, its menus and panes) is a lazy chunk too,
fetched when a run starts or a destination is listed. Reach it through
`frontend/src/components/resultsSheetChunk.ts`: a static import of one of its
modules from the first screen's code puts about 12 KB back into the first
download, and the linter's `results-never-static` fails the ones it can see.
Record:
[0487](architectural-decision-records/0487-the-results-load-when-there-is-something-to-list.md)

### The browser suite

CI also operates the built image in a browser (issue #412): Playwright draws a
ring and analyzes, opens a share link, clicks the map under the legend card
and scrolls the card, taps the chart at a phone's width to move the map's
playhead and drags a finger across it to read an hour, opens a destination's
popup from a press on its row at a desk's width and a phone's (`rowTap.spec.ts`), opens a popup beside the forecast player and analyzes again to see it
close, fills the tutorial's marker popup with the widest numbers in fonts made
to measure like the Mac's and checks that it neither wraps a label nor scrolls
sideways at a desktop's width and a phone's (`popupFit.spec.ts`), walks the keyboard through the skip link, Analyze, the closed drawer, a row's remove
button and the Columns popover (`keyboardFocus.spec.ts`, the half of #576 that
rests on `inert` and on a hidden element refusing focus, neither of which jsdom
implements), serves fixed radar frames and holds an open radar card to one
width and the right name while the player steps back (`radarCard.spec.ts`),
and runs axe on the panel, the results,
and the Layers popover, once in each theme. Every third-party host is answered from fixtures in
`frontend/e2e/fixtures.ts`, so a run spends no Open-Meteo quota. Every page runs in
Los Angeles time, the zone Vitest pins, on a clock that starts at one fixed
instant and then runs on, so a window some days out lands on the same day on
every runner.
`make browser` runs it locally: it builds the image, serves it on a docker
network, and runs the suite from the pinned Playwright image with the repo
root mounted (the fixtures read `backend/tests/data/weather_vectors.json`). A
failed run leaves the served container running, and `docker rm -f e2e-target`
clears it. It runs the suite as `npm test` in `frontend/e2e`, which is three
scripts in a row: `test:chromium`, every spec but four on four workers, then
`test:motion`, the four that read layout mid-move on one, for the reason in
`playwright.config.ts`, then `test:webkit`, the phone tests marked `@webkit` on
Safari's engine. CI runs the same three scripts on runners of their own, with
`test:chromium` split five ways by `--shard`. The Chromium specs run in any
order and beside each other, two tests of one file included, so a test may not
lean on what another one left behind. When a job fails, its
`playwright-report-<job>` artifact holds the traces and screenshots.

The phone's safe area has its own spec, `safeArea.spec.ts` (record 0371).
Chromium is told through DevTools to report an iPhone's 34px band at the
bottom, and every surface at the foot has to keep clear by that much while
nothing else moves; the same screens with no band draw none; and Firefox for
Android's user agent, reporting its 48px navigation bar, draws none either.
None of this is an iPhone. Chromium only reports the inset it is told, and the
WebKit project is Safari's engine on Linux, not Safari. Safari's toolbar, which
grows and shrinks as the page scrolls, and a real phone's insets can only be
checked on a device.

The suite blocks the page's service worker (`serviceWorkers: 'block'` in
`playwright.config.ts`). On WebKit, a page the worker controls sends its
requests past Playwright's routes, so the image answered them itself: real
peaks from discovery, and forecasts that never began. No spec needs the
worker, since every host is answered from fixtures.

The image tag, `PLAYWRIGHT_IMAGE` in the `Makefile`, is read off the
`@playwright/test` version in `frontend/e2e/package.json`: each Playwright
release pins its own browser build, and the image carries the build for its
own version only. A Renovate bump of the package moves the tag with it. The
image brings its own Node, so this is the one container `.node-version`
does not pick. CI does not use
the image; it installs Chromium and WebKit on the runner.

The suite is a package apart from `frontend/package.json`, like the two under
`frontend/tools/`, but for a different reason: Playwright does not fight
TypeScript 7 (it strips the types itself and carries no TypeScript peer), but a
devDependency of the app would be downloaded by every `npm ci` the image build
and the Frontend job run, and neither uses it. `npm run lint` covers
`frontend/e2e/` without installing it, because the lint reads no types.

Axe fails the run on serious and critical violations only, and the app has
none today. To accept one for a while, add it to `KNOWN` in
`frontend/e2e/accessibility.spec.ts` with its issue; an entry that stops
occurring fails the run.

### The render probe

`make perf` measures what the memo rule in the root `CLAUDE.md` protects: the
synchronous work an overlay toggle and a keystroke in the coordinates box cost
with 946 destinations displayed in the table, the chart and the map, and the
same for the three live knobs a reader drives most: a flip of the ranking's
direction, a cut of the results cap to 100, and its restore (issue #409). It serves the built image the way `make browser` does and runs
`frontend/e2e/perf/renderCost.spec.ts` from the same Playwright image, with the
same fixtures, so it spends no quota either. The spec times each interaction
inside the page, from the dispatch through two task yields, seven times, and
prints the medians on a `render cost:` line. After those, and apart from
them, it pans the map with a mouse drag seven times and reports the React
commits a pan causes (`panCommits`, which should be 0: the camera reaches the
share link without React state) and the script time Chrome counts over the
drag and its settle (`panScriptMs`). It takes a few minutes, because
the client pacer spaces the 946-location fetch, which is why the smoke suite's
config ignores `perf/` and CI never runs it. Run it on `main` and on your branch
on the same machine, and put both lines in the PR: the numbers compare with
each other, not with a measurement taken on other hardware. A failed run leaves
the served container running, and `docker rm -f perf-target` clears it.

The same run measures a theme switch (`frontend/e2e/perf/themeSwitch.spec.ts`,
#786): with no report, at 946 rows in Table and in Split mode, and cut to 200 in
both. It presses the theme button ten times in each state, five each way, and prints a
`theme switch:` line with the medians: the synchronous work, the first frame
painted after the press, the end of the last transition the switch started, and
the page's element count, which is what the cost grows with (#790).

It also walks the tutorial (`frontend/e2e/perf/tourMotion.spec.ts`, #786) at a
phone's size and a desk's and prints a `tour motion` line per card: how long
the light took to stand still after the key, the frames that missed 60 Hz, and
the largest share of its path it covered in one frame. A desk glides, so a
share near 100 there is a snap; a phone cuts, so the number to read there is
how soon it lands. `CPU_SLOWDOWN=4` in the Playwright container's environment
runs it at about a mid phone's speed.

And it moves a desk's layout (`frontend/e2e/perf/layoutMotion.spec.ts`, #786)
over a 200-row report with every line charted, in both themes: the panel
closing and opening, then Table, Chart and Split each way. It prints a
`layout motion` line per move with how long the moving edge took to start and
to stop, how many places it stood in between, the longest wait between two
frames, and the main thread's work by kind from Chrome's trace, where `Paint`
is the number a layer saves. `CPU_SLOWDOWN` works here too, and shows what a
loaded machine sees.

And it drags a chart panel by its title (`frontend/e2e/perf/panelDrag.spec.ts`,
#846): four panels in 1 over 3 over 200 lines and 15 days, dark, the last
panel's title to over the second in 30 moves, three times. It prints a
`panel drag` line with the main thread per move, the React commits, box
measures and layout passes during the moves (an `idle` run of the same frames
with nothing moving gives the page's own rate), and the release's time to the
new order on screen with its longest task.

And it opens fifty cards on the map at once (`frontend/e2e/perf/mapCards.spec.ts`,
#1067), each pinned with Shift, at a desk's size and at a phone's with the
processor slowed four times. It prints a `map cards` line for each with the
medians: opening one card, opening the last ten, opening all fifty, a fold
pressed (which every open card follows), the ranking turned over, the same with
no card open, and closing them all. To run this one alone, pass its name to the
Playwright command: `npx playwright test --config perf/playwright.config.ts mapCards`.

Two rules worth knowing before you send a change: any behavior change ships with
a matching test in the same PR, and any change to a route or Pydantic model
regenerates the committed OpenAPI snapshot with
`cd backend && python scripts/generate_openapi.py`, then the frontend types read
off it with `cd frontend && npm run generate:api` (CI fails the PR otherwise, on
both counts).

A third: any change to the weather or air-quality aggregation regenerates the
shared test vectors. Change the backend first, then
`cd backend && python scripts/generate_weather_vectors.py`, and mirror the
change in the TypeScript port in `frontend/src/utils/openMeteoAggregate.ts`. Pytest
fails on a stale `backend/tests/data/weather_vectors.json` and Vitest fails on
a drifted port. Both suites read that one file, so there is no second copy to
keep in step.

A fourth, for what a vector cannot express: the numbers and the one sentence
the browser copies from the backend ride
`backend/tests/data/mirrored_constants.json`. Change a listed value on the
backend first, then
`cd backend && python scripts/generate_mirrored_constants.py`, and change the
browser's half. Pytest fails on a stale manifest and Vitest fails on a browser
value that no longer matches it. `CLAUDE.md` lists every mirrored pair and what
enforces it.

ESLint is not a frontend dependency either, and for a sharper version of the
same reason. It lives in `frontend/tools/eslint`, a private package with its own
lockfile, and `npm run lint` delegates to it. typescript-eslint reads the
TypeScript compiler API at run time and **refuses TS 7 outright**; the TS 7 npm
package no longer ships that JS API at all, so the linter carries its own
TypeScript 6. This is the side-by-side arrangement TypeScript documents for the
case. The config is `frontend/tools/eslint/eslint.config.js`, and its paths are
written for a run whose working directory is `frontend/`: ESLint reads a
`--config` file's patterns against the working directory rather than against the
file's own folder.

The generator is not a frontend dependency. It lives in
`frontend/tools/api-types`, a private package with its own lockfile, and the two
frontend scripts only delegate to it. `openapi-typescript` loads the TypeScript
compiler API at run time and peers on TypeScript 5, the app runs TypeScript 7,
and npm resolves one version of a peer. A package rather than a version inside a
script also gives Renovate something to bump. It installs on demand, so
`npm ci` in `frontend/` stays as fast as it was.

## Testing the browser path without spending quota

> A stopgap for [#224](https://github.com/zimmertr/bluebird/issues/224), which
> tracks mocking the providers properly. This covers only the browser's
> Open-Meteo calls, which is the half a backend mock cannot reach.

Open-Meteo is fetched **from the visitor's own browser against the visitor's own
IP**, so a regression-testing session spends the quota of whoever is sitting at
the machine: and anyone else behind the same address. A morning of manual
testing can leave the real app answering `Open-Meteo quota reached. Try again
later.` for the rest of the hour, which is indistinguishable from a real
outage.

Paste this into the browser console before pressing Analyze and every forecast
request is answered locally instead. **The numbers it returns are invented** (a latitude-driven gradient with a daily wave) so it is for exercising layout,
state and interaction, never for judging a forecast.

```js
(() => {
  const real = window.fetch
  const series = (lat, lon, start, end) => {
    const time = [], precipitation = [], temperature_2m = [], wind_speed_10m = [], wind_direction_10m = []
    const freezing_level_height = []
    const t0 = Date.parse(start + 'Z'), t1 = Date.parse(end + 'Z')
    for (let h = 0; t0 + h * 3600000 <= t1; h++) {
      time.push(new Date(t0 + h * 3600000).toISOString().slice(0, 16))
      precipitation.push(Math.max(0, Math.sin(h / 9) * 0.04))
      temperature_2m.push(52 - (lat - 46) * 3 + Math.sin(h / 4) * 9)
      wind_speed_10m.push(5 + Math.abs(Math.sin(h / 6)) * 10)
      wind_direction_10m.push((h * 17 + lat * 30) % 360)
      freezing_level_height.push(9000 - (lat - 46) * 500 + Math.sin(h / 5) * 1200)
    }
    return { time, precipitation, temperature_2m, wind_speed_10m, wind_direction_10m, freezing_level_height }
  }
  window.fetch = function (...args) {
    const url = String(args[0]?.url ?? args[0])
    if (!url.includes('open-meteo')) return real.apply(this, args)
    const u = new URL(url)
    const lats = (u.searchParams.get('latitude') || '').split(',').map(Number)
    const lons = (u.searchParams.get('longitude') || '').split(',').map(Number)
    const start = u.searchParams.get('start_hour')
    const end = u.searchParams.get('end_hour')
    const aqi = url.includes('air-quality')
    const body = lats.map((lat, i) => {
      const s = series(lat, lons[i], start, end)
      return {
        latitude: lat,
        longitude: lons[i],
        utc_offset_seconds: 0,
        timezone: 'GMT',
        elevation: 1000,
        hourly: aqi ? { time: s.time, us_aqi: s.time.map(() => 35) } : s,
        // The freezing level's unit follows `precipitation_unit`, so a real
        // response to these requests quotes it in feet. Declared here too, or
        // a stubbed session would exercise the meters branch alone.
        hourly_units: aqi ? {} : { freezing_level_height: 'ft' },
      }
    })
    return Promise.resolve(
      new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    )
  }
  console.log('[bluebird-forecast] Open-Meteo stubbed. Values are synthetic. Reload to undo.')
})()
```

Reload the page to remove it. Two things it will not do: the destination search
still goes to the pod (and through it to the places table, or to Overpass when
the table cannot answer), and the per-location cache
means a window you have already fetched is served from memory rather than from
the stub, so change the dates if you need a fresh fetch.

To force the paths that are otherwise hard to reach, add a branch to the
`fetch` above: return a `429` whose body reads
`{"reason": "Minutely API request limit exceeded."}` with a `Retry-After`
header to see the pacing countdown, or wrap the response in a `setTimeout` to
hold a loading state still. Gate a 429 on `!url.includes('air-quality')`, or
the air-quality fetch running alongside will swallow it and degrade silently
instead.
