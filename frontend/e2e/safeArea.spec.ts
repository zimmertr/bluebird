import { test, expect, resultRows, DESTINATION_NAMES } from './fixtures'
import type { Page } from '@playwright/test'

// The bands a phone keeps for its own bars (record 0371). index.css reads the
// browser's insets once, as --safe-top and the rest, and the start-up script
// zeroes them on Android, where Firefox 150 and later reports its navigation
// bar as a bottom inset though the page ends above it. None of these is an
// iPhone: Chromium is told to report an iPhone's 34px band through DevTools,
// and Safari's toolbar, which moves as the page scrolls, can only be checked
// on a device (docs/DEVELOPMENT.md).

const RING = '/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55'
const FIREFOX_ANDROID = 'Mozilla/5.0 (Android 15; Mobile; rv:150.0) Gecko/150.0 Firefox/150.0'
const IPHONE_BAND = 34

// What Chromium reports as the screen's insets, through DevTools.
async function reportInsets(page: Page, bottom: number) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, right: 0, bottom, left: 0 } })
}

const padBottom = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom))

// Every surface that keeps clear of the band, and one that must not move: the
// Analyze button over the map before a run, the results sheet's foot after
// one, the Controls sheet's scroller, and the controls chip at the top.
async function foot(page: Page) {
  await page.goto(RING)
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const viewport = page.viewportSize()!.height
  const fab = page.locator('[data-tour="analyze"]')
  await expect(fab).toBeVisible()
  const fabGap = viewport - (await fab.boundingBox())!.y
  const chipTop = (await page.getByRole('button', { name: /^Open controls/ }).boundingBox())!.y
  await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click()
  await expect(resultRows(page)).toHaveCount(DESTINATION_NAMES.length)
  const resultsPad = await padBottom(page, '[data-tour="results"]')
  await page.getByRole('button', { name: /^Open controls/ }).tap()
  const sheet = page.getByRole('dialog', { name: 'Controls' })
  await expect(sheet).toBeVisible()
  const controlsPad = await sheet
    .locator('.overflow-y-auto')
    .first()
    .evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom))
  // Left open: the next reading starts from a fresh load.
  return { fabGap, chipTop, resultsPad, controlsPad }
}

test.describe('the safe area on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  // An iPhone's band, reported by Chromium: every surface at the foot keeps
  // clear by exactly the band, and nothing else moves.
  test('keeps every surface at the foot clear of a 34px band, and moves nothing else', async ({ page }) => {
    const none = await foot(page)
    await reportInsets(page, IPHONE_BAND)
    const band = await foot(page)
    expect(band.fabGap - none.fabGap).toBe(IPHONE_BAND)
    expect(band.resultsPad - none.resultsPad).toBe(IPHONE_BAND)
    expect(band.controlsPad - none.controlsPad).toBe(IPHONE_BAND)
    expect(band.chipTop).toBe(none.chipTop)
  })

  // A screen with no band draws none: the sheet's foot is not padded, and the
  // Controls sheet's scroller keeps its own 16px and no more.
  test('draws no band where the screen reports none', async ({ page }) => {
    const none = await foot(page)
    expect(none.resultsPad).toBe(0)
    expect(none.controlsPad).toBe(16)
  })

  // The same on Safari's engine, before any run: the band resolves to 0 and
  // the Controls sheet keeps its own 16px. No analysis, because under this
  // suite's fixtures WebKit found ten destinations where Chromium finds five
  // and its forecasts never started (2026-12-10, noted in PR 1048 rather than
  // chased here).
  test('resolves no band where the screen reports none @webkit', async ({ page }) => {
    await page.goto(RING)
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    const band = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.style.paddingBottom = 'var(--safe-bottom)'
      document.body.appendChild(probe)
      const px = parseFloat(getComputedStyle(probe).paddingBottom)
      probe.remove()
      return px
    })
    expect(band).toBe(0)
    await page.getByRole('button', { name: /^Open controls/ }).tap()
    const sheet = page.getByRole('dialog', { name: 'Controls' })
    await expect(sheet).toBeVisible()
    const pad = await sheet
      .locator('.overflow-y-auto')
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom))
    expect(pad).toBe(16)
  })
  // DIAGNOSTIC for task 15, removed before review.
  test('DIAG an analysis on Safari engine @webkit', async ({ page }) => {
    const log: string[] = []
    page.on('console', (m) => log.push(`console.${m.type()}: ${m.text().slice(0, 400)}`))
    page.on('pageerror', (e) => log.push(`pageerror: ${e.message} ${(e.stack ?? '').slice(0, 600)}`))
    page.on('requestfailed', (r) => log.push(`failed: ${r.url().slice(0, 160)} ${r.failure()?.errorText}`))
    page.on('request', (r) => {
      const u = r.url()
      if (!/tiles|mapterhorn|nationalmap|eox|\.png|\.pbf|\.woff/.test(u)) log.push(`req ${r.method()} ${u.slice(0, 200)}`)
    })
    page.on('response', (r) => {
      const u = r.url()
      if (/open-meteo|\/api\//.test(u)) log.push(`res ${r.status()} ${u.slice(0, 120)}`)
    })
    await page.addInitScript(() =>
      document.addEventListener('securitypolicyviolation', (e) =>
        console.log(`CSPV ${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}:${e.columnNumber} ${e.sample}`),
      ),
    )
    await page.goto(RING)
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click()
    let ranked = false
    for (let i = 0; i < 25 && !ranked; i++) {
      await page.waitForTimeout(1000)
      ranked = (await page.locator('[data-results-table] tbody tr').count()) === DESTINATION_NAMES.length &&
        (await page.locator('[data-results-table] tbody tr [data-pending]').count()) === 0
    }
    const rows = await page.locator('[data-results-table] tbody tr').evaluateAll((trs) =>
      trs.slice(0, 3).map((tr) => tr.outerHTML.slice(0, 300)),
    )
    const count = await page.locator('[data-results-table] tbody tr').count()
    const main = (await page.getByRole('main').innerText()).slice(0, 1500)
    const styles = await page.evaluate(() => [...document.querySelectorAll('style')].map((s) => `${s.parentElement?.tagName} ${s.textContent?.slice(0, 200)}`))
    console.log(['=== DIAG ===', `rows ${count}`, ...rows, '--- main', main, '--- styles', ...styles, '--- log', ...log].join('\n'))
    expect(count).toBe(DESTINATION_NAMES.length)
  })
})

test.describe('the safe area on Firefox for Android', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: FIREFOX_ANDROID })

  // The band Firefox reports for its navigation bar, which the page already
  // ends above (Mozilla bugs 2057232 and 2073972): no surface pads for it.
  test('draws no band for the 48px Firefox reports', async ({ page }) => {
    await reportInsets(page, 48)
    const reported = await foot(page)
    expect(reported.resultsPad).toBe(0)
    expect(reported.controlsPad).toBe(16)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom').trim())).toBe('0px')
  })
})
