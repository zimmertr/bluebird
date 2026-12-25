/**
 * The cold-load gate (issue #337).
 *
 * `pr.yml` runs this against the image the PR built, so what is measured is
 * the app as it will actually be served: the same bundle, the same static
 * mount, the same `Cache-Control` middleware. A PR that makes the first screen
 * heavier or slower fails here instead of being noticed months later, which is
 * how a 1.4 MB icon shipped on every cold load for months before anyone
 * measured one.
 *
 * Two deliberate choices make this a gate rather than a weather report:
 *
 * 1. **Every third-party host is blocked.** The map tiles, the Open-Meteo
 *    services, the radar and snow tiles, the elevation and imagery tiles and
 *    Nominatim are someone else's servers on someone else's day,
 *    and a gate that fails when OpenFreeMap is slow teaches everyone to ignore
 *    it. What is left is exactly what this repository ships.
 * 2. **The default mobile preset, not desktop.** Lighthouse's throttling is a
 *    simulation rather than a real slow link, so it is reproducible to the
 *    millisecond (measured 2026-09-14: three runs of the same image landed
 *    within 2 ms of each other), and a phone on a weak connection is the
 *    reader this app is built for.
 *
 * The byte assertions are the sharp edge: they are deterministic, so they are
 * set close to what the app costs today. The timing assertions are loose,
 * because the simulation's inputs still include the runner's own CPU, and a
 * flaky gate is worse than no gate. Both are errors. Re-measure and move a
 * number when a change earns it; never widen one to make a red run green.
 *
 * This job is a required check on `main` (issue #375). It became one after
 * its run-to-run spread was read off 12 CI runs, 36 audits, on 2026-10-06
 * (Lighthouse 12.6.1, the amd64 runner, every budget at the values below):
 * every byte value was identical to the byte in all 36; the per-run medians
 * ran FCP 3,479–3,637 ms, LCP 3,652–4,486 ms, TBT 8–45 ms
 * and CLS 0.024 in every run; accessibility scored 1.0 in all 36. One single
 * audit's TBT reached 2,097 ms, which is why the gate takes three runs
 * rather than one. It reads the best of the three, not the median: Lighthouse
 * CI's `aggregationMethod` defaults to `optimistic` and nothing here sets it.
 * Read off CI on 2026-12-23 (PR #1149, `23a01cf9`): the three runs scored
 * 0.42, 0.70 and 0.62, and the performance assertion reported 0.70. Over the 60 PR runs before that (2026-09-24
 * to 2026-09-30) the job passed 54 and failed 0; the other 6 were cancelled
 * by concurrency. Nothing in that record earned a move from `error` to
 * `warn`, so no assertion was relaxed to make the gate required.
 */
module.exports = {
  ci: {
    collect: {
      url: ['http://localhost:8000/'],
      // Three runs, and the assertions read the best of them (Lighthouse CI's
      // default, `optimistic`). One run can catch a cold JIT or a slow
      // container start.
      numberOfRuns: 3,
      settings: {
        // The runner has no GPU, and MapLibre needs WebGL2, so Chrome draws it
        // in software. Chrome stopped falling back to SwiftShader on its own,
        // and with --disable-gpu and no fallback the map threw on mount and
        // the gate measured the error screen instead of the app (#1113).
        chromeFlags:
          '--no-sandbox --disable-dev-shm-usage --use-angle=swiftshader --enable-unsafe-swiftshader',
        blockedUrlPatterns: [
          '*openfreemap.org*',
          '*open-meteo.com*',
          '*nominatim.openstreetmap.org*',
          '*agron.iastate.edu*',
          '*mapservices.weather.noaa.gov*',
          '*tiles.mapterhorn.com*',
          '*basemap.nationalmap.gov*',
          '*tiles.maps.eox.at*',
        ],
      },
    },
    assert: {
      assertions: {
        // Measured on the image this gate landed with (2026-09-14), mobile
        // preset, third parties blocked:
        //   total 604,280 B · script 563,835 B · image 11,199 B · document 2,221 B
        // Each budget is that number plus room for a change that pays for
        // itself, not plus room for anything at all.
        // The total moved on 2026-12-22 (#1146), the first measurement of the
        // drawn app in a week: 704,235 B (script 597,842, font 49,645,
        // stylesheet 31,089). Vite 8.4.4 (#1142) adds 20,545 B on top: its
        // Rolldown 1.5 no longer folds code the lazy chunks share into main,
        // so the first load fetches 14 scripts where it fetched 5, and no
        // Rolldown option restores the old output. Every later Vite carries
        // the same Rolldown, so the budget takes it: 724,780 B plus about the
        // room the script budget has.
        // Since #956 `frontend/vite.config.ts` gathers that shared code into
        // one chunk (record 0486), so the first load fetches 9 scripts: 607,025
        // B of script where main's 14 were 617,120 B, read off Chrome's own
        // byte counts through the pod on 2026-12-22, which run 1,267 B under
        // Lighthouse's. The budgets did not move with it.
        // Since #1117 the results view is a chunk the first load does not
        // fetch (record 0487). Lighthouse in CI on 2026-12-23, three runs each
        // the same to the byte: total 715,567 B and script 608,279 B before
        // (`c00f139a`), total 703,583 B and script 596,280 B after
        // (`f743b1c1`), with the median FCP at 4,318 ms and 4,328 ms.
        // Both limits came down on 2026-12-23 (the maintainer, PR #1149), from
        // 735,000 B and 620,000 B. Lighthouse in CI on that PR's `b8079af7`,
        // three runs the same to the byte: total 706,237 B and script
        // 598,805 B. Each limit is its figure plus 8,000 B, rounded up to the
        // next 1,000. 8,000 B is enough room that the next feature is not
        // blocked at the gate, which is what #1117 was filed over, and little
        // enough that a change which adds more has to move code off the
        // first download or move the limit with its measurement.
        'resource-summary:total:size': ['error', { maxNumericValue: 715_000 }],
        'resource-summary:script:size': ['error', { maxNumericValue: 607_000 }],
        // The whole point of the first pass: the app draws one 256px logo on
        // the first screen. Anything approaching this number is a full-size
        // image that was never resized.
        'resource-summary:image:size': ['error', { maxNumericValue: 60_000 }],
        'resource-summary:stylesheet:size': ['error', { maxNumericValue: 40_000 }],
        'resource-summary:document:size': ['error', { maxNumericValue: 8_000 }],

        // Timings on the same image: FCP 3,459 ms · LCP 4,239 ms · TBT 17 ms.
        'first-contentful-paint': ['error', { maxNumericValue: 4_500 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 6_000 }],
        'total-blocking-time': ['error', { maxNumericValue: 600 }],
        // 0.1 is the Core Web Vitals "good" boundary rather than a local
        // measurement. The app measures 0.024 on the CI runner (every one of
        // 36 audits, 2026-10-06), and it stays low by giving every image its
        // intrinsic size.
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],

        // The score moves with Lighthouse's own scoring curve, which changes
        // between versions, so it informs rather than gates.
        'categories:performance': ['warn', { minScore: 0.75 }],

        // Unlike performance, this one gates. Its audits are pass or fail
        // checks on the page's markup rather than a curve over timings, so the
        // score moves only when the page does. Measured at 1.0 on the first
        // screen in three of three runs. Lighthouse weights its audits 1, 3, 7
        // and 10, so at 0.99 any failure of weight 3 or more turns this red;
        // only a weight-1 audit fits in the margin.
        'categories:accessibility': ['error', { minScore: 0.99 }],
      },
    },
    upload: {
      // Keep the reports in the workflow's own artifacts. The hosted
      // alternative publishes a public URL for every run.
      target: 'filesystem',
      outputDir: './.lighthouseci',
    },
  },
}
