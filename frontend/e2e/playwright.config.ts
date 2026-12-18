import { defineConfig } from '@playwright/test'

// Three projects, each with a script of its own in package.json, because Playwright
// has no worker count per project. CI gives each one its own runners (record 0468),
// and `npm test` runs the three in a row. Three files in MOTION count frames and read
// layout mid-move, and under a second worker's CPU load they failed in 2 of 10
// runs at two workers and 7 to 8 of 10 at four, while every other file passed
// at four (measured 2026-10-27, run 40623715965, issue #794). The fourth,
// rowTap, taps a card while the phone sheet moves, and failed 1 of 10 at four
// workers and 0 of 10 at two (run 40626408663, 2026-10-27). So `chromium`
// runs the rest on four workers, which passed ten runs of ten with those four
// apart (run 40733848241, 2026-10-28), and `motion` runs them apart from it. The
// scripts are joined by `&&`, so the playwright-report/ left behind is always the
// failed one's. No retries: a retry would hide exactly the flake this
// suite is meant to show (record 0232).
const MOTION = ['**/panelMotion.spec.ts', '**/centring.spec.ts', '**/chartTap.spec.ts', '**/rowTap.spec.ts']
// The render probe runs on request (`make perf`), never in CI.
const PERF = 'perf/**'

export default defineConfig({
  testDir: '.',
  testIgnore: [PERF],
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8000',
    // The zone Vitest pins and the suite's isoDay counts days in.
    timezoneId: 'America/Los_Angeles',
    viewport: { width: 1280, height: 720 },
    // A dark device, so a page with no stored theme opens dark, as every spec
    // written before the app followed the device expects (#843). A spec that
    // means light stores it, or asks for a light device itself.
    colorScheme: 'dark',
    // The page registers a service worker (record 0349), and on WebKit the
    // requests of a page it controls pass Playwright's routes by: the image
    // answered /api/destinations with real peaks and the stubbed forecasts
    // never began (PR 1048). Every host here is answered from fixtures, so no
    // test wants the worker.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // `fullyParallel` splits a file's tests between workers and between CI's
    // shards. By file, the first of four shards held twice the work of the
    // last (issue #1061). No test here shares state with its neighbours, and
    // a new one must not either.
    { name: 'chromium', testIgnore: [PERF, ...MOTION], fullyParallel: true, use: { browserName: 'chromium' } },
    { name: 'motion', testMatch: MOTION, use: { browserName: 'chromium' } },
    // Safari's engine on the phone tests that need no DevTools (record 0371),
    // marked @webkit in their titles. It is not an iPhone: Safari's moving
    // toolbar and its real insets can only be checked on a device.
    { name: 'webkit', testMatch: ['**/safeArea.spec.ts'], grep: /@webkit/, use: { browserName: 'webkit' } },
  ],
})
