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
  // Controls sheet's scroller keeps its own 16px and no more. On Safari's
  // engine too, which the WebKit project runs this one on, an analysis
  // included.
  test('draws no band where the screen reports none @webkit', async ({ page }) => {
    const none = await foot(page)
    expect(none.resultsPad).toBe(0)
    expect(none.controlsPad).toBe(16)
  })

  // DIAGNOSTIC for task 15, removed before review: the page under its own
  // service worker on WebKit, for the refused stylesheet.
  test.describe('DIAG with the worker', () => {
    test.use({ serviceWorkers: 'allow' })
    test('DIAG the worker on Safari engine @webkit', async ({ page }) => {
      const log: string[] = []
      page.on('console', (m) => log.push(`console.${m.type()}: ${m.text().slice(0, 400)}`))
      page.on('pageerror', (e) => log.push(`pageerror: ${e.message}`))
      await page.addInitScript(() =>
        document.addEventListener('securitypolicyviolation', (e) =>
          console.log(`CSPV ${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}:${e.columnNumber} ${e.sample}`),
        ),
      )
      await page.goto(RING)
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      const controlled = await page
        .waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 15_000 })
        .then(() => true, () => false)
      log.push(`controlled before reload: ${controlled}`)
      await page.reload()
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      log.push(`controlled after reload: ${await page.evaluate(() => navigator.serviceWorker?.controller != null)}`)
      await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click()
      await page.waitForTimeout(8000)
      log.push(`rows ${await resultRows(page).count()}`)
      console.log(['=== DIAG2 ===', ...log].join('\n'))
    })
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
