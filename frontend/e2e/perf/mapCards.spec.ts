import { test, expect, resultRows, peak, destinationsAnswer, isoDay } from '../fixtures'
import type { Page } from '@playwright/test'

// What the map's cards cost (#1067): 50 ranked destinations, each one's card
// pinned beside the rest by a shift-click on its marker, at a desk and on a
// phone. Timed in the page, from the press until two task yields later with
// the layout it left read back, so the span is the work a reader waits
// through: opening each card (`openMs`, and `lastOpenMs` for the last ten,
// which open over forty others), a press on one card's Forecast heading, which
// folds or opens that section on every card (`foldMs`), a flip of the
// ranking's direction, which moves every card's rank (`flipMs`, beside the
// same flip with no card open, `flipBareMs`, which is the table's and the
// panel's share), and the click on bare map that closes all 50 (`closeMs`).

const DESTINATIONS = 50
const COLUMNS = 5
const RUNS = 3
const UPDATES = 6
const ZOOM = 12
const CENTRE = { lng: -121.7, lat: 47.5 }
const RING = '-121.9,47.4;-121.5,47.4;-121.5,47.6;-121.9,47.6'
/** Between two markers on screen: clear of each other's dot, and near enough that all 50 stay in view of a phone. */
const SPACING_PX = 28
/** About a mid phone's speed on a desk machine. */
const PHONE_SLOWDOWN = Number(process.env.CPU_SLOWDOWN ?? 4)

// Web Mercator at the probe's zoom, in screen pixels: MapLibre's world is 512px wide at zoom 0.
const WORLD_PX = 512 * 2 ** ZOOM
const project = ({ lng, lat }: { lng: number; lat: number }) => ({
  x: ((lng + 180) / 360) * WORLD_PX,
  y: ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * WORLD_PX,
})

const MARKERS = Array.from({ length: DESTINATIONS }, (_, i) => {
  const rows = DESTINATIONS / COLUMNS
  const dx = ((i % COLUMNS) - (COLUMNS - 1) / 2) * SPACING_PX
  const dy = (Math.floor(i / COLUMNS) - (rows - 1) / 2) * SPACING_PX
  const lng = CENTRE.lng + (dx / WORLD_PX) * 360
  const lat = CENTRE.lat - (dy / WORLD_PX) * 360 * Math.cos((CENTRE.lat * Math.PI) / 180)
  return { name: `Probe ${i + 1}`, lng: Number(lng.toFixed(5)), lat: Number(lat.toFixed(5)) }
})

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const tenths = (ms: number) => Math.round(ms * 10) / 10

const CARDS = '.maplibregl-popup:not([data-popup-leaving])'

/** One press, timed: a click on the map at a point, or on the element a selector finds. */
function time(page: Page, press: { x: number; y: number; shift: boolean } | { selector: string }): Promise<number> {
  return page.evaluate(async (what) => {
    const yieldTask = () =>
      new Promise<void>((resolve) => {
        const channel = new MessageChannel()
        channel.port1.onmessage = () => resolve()
        channel.port2.postMessage(null)
      })
    const target = 'selector' in what ? document.querySelector<HTMLElement>(what.selector)! : document.querySelector<HTMLElement>('.maplibregl-canvas')!
    const t0 = performance.now()
    if ('selector' in what) target.click()
    else {
      // On the canvas itself, since the cards already open stand over most of
      // the markers under them.
      const at = { bubbles: true, cancelable: true, clientX: what.x, clientY: what.y, shiftKey: what.shift, button: 0 }
      target.dispatchEvent(new MouseEvent('mousedown', { ...at, buttons: 1 }))
      target.dispatchEvent(new MouseEvent('mouseup', at))
      target.dispatchEvent(new MouseEvent('click', at))
    }
    await yieldTask()
    await yieldTask()
    void document.body.offsetHeight
    return performance.now() - t0
  }, press)
}

/** Where the newest card's marker stands, once the map has stopped moving under it. */
function newestMarker(page: Page): Promise<{ x: number; y: number }> {
  return page.evaluate(async (cards) => {
    const read = () => {
      const card = [...document.querySelectorAll<HTMLElement>(cards)].at(-1)!
      const tip = card.querySelector('.maplibregl-popup-tip')!.getBoundingClientRect()
      return { x: tip.x + tip.width / 2, y: card.classList.contains('maplibregl-popup-anchor-top') ? tip.top : tip.bottom }
    }
    let last = read()
    let still = performance.now()
    while (performance.now() - still < 150) {
      await new Promise((r) => requestAnimationFrame(r))
      const now = read()
      if (Math.abs(now.x - last.x) > 0.1 || Math.abs(now.y - last.y) > 0.1) still = performance.now()
      last = now
    }
    return last
  }, CARDS)
}

for (const name of ['desk', 'phone'] as const) {
  test.describe(name, () => {
    test.use(
      name === 'phone'
        ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
        : { viewport: { width: 1600, height: 1200 } },
    )

    test(`opening, updating and closing ${DESTINATIONS} pinned cards`, async ({ page }, testInfo) => {
      await page.route('**/api/destinations', (r) =>
        r.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(
            destinationsAnswer(
              MARKERS.map((m, i) =>
                peak({ name: m.name, latitude: m.lat, longitude: m.lng, elevation_ft: 3000 + i * 37, osm_id: `node/${10_000 + i}` }),
              ),
            ),
          ),
        }),
      )
      await page.goto(
        `/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=${RING}&view=${CENTRE.lng},${CENTRE.lat},${ZOOM}`,
      )
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      await page.getByRole('button', { name: 'Analyze' }).click()
      await expect(resultRows(page)).toHaveCount(DESTINATIONS)

      // Centring a row opens its card, which says where that marker stands;
      // every other is a known distance from it. Its × takes it off again.
      const cards = page.locator(CARDS)
      await page.getByRole('button', { name: `Center map on ${MARKERS[0].name}`, exact: true }).click()
      await expect(cards).toHaveCount(1)
      let known = { marker: MARKERS[0], at: await newestMarker(page) }
      await cards.locator('.maplibregl-popup-close-button').click()
      await expect(cards).toHaveCount(0)
      const screen = (m: { lng: number; lat: number }) => {
        const from = project(known.marker)
        const to = project(m)
        return { x: known.at.x + to.x - from.x, y: known.at.y + to.y - from.y }
      }

      for (const direction of ['Lowest', 'Highest']) {
        await page
          .locator('button', { hasText: new RegExp(`^${direction}$`) })
          .first()
          .evaluate((el) => el.setAttribute('data-probe', 'direction'))
      }
      const flip = { selector: '[data-probe="direction"][aria-pressed="false"]' }

      if (name === 'phone') {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: PHONE_SLOWDOWN })
      }

      const open: number[] = []
      const lastOpen: number[] = []
      const fold: number[] = []
      const flipBare: number[] = []
      const flipped: number[] = []
      const close: number[] = []
      for (let run = 0; run < RUNS; run++) {
        for (let i = 0; i < 2; i++) {
          flipBare.push(await time(page, flip))
          await page.waitForTimeout(200)
        }
        for (const [i, marker] of MARKERS.entries()) {
          const ms = await time(page, { ...screen(marker), shift: true })
          await expect(cards).toHaveCount(i + 1)
          open.push(ms)
          if (i >= DESTINATIONS - 10) lastOpen.push(ms)
          known = { marker, at: await newestMarker(page) }
        }
        // Each press opened its own marker's card, and no card twice.
        const titles = await cards.locator('strong').allTextContents()
        expect(new Set(titles.filter((t) => /^#\d+ Probe \d+$/.test(t))).size).toBe(DESTINATIONS)

        await cards.last().getByRole('button', { name: 'Forecast', exact: true }).evaluate((el) => el.closest('.maplibregl-popup')!.setAttribute('data-probe', 'pressed'))
        for (let i = 0; i < UPDATES; i++) {
          fold.push(await time(page, { selector: '[data-probe="pressed"] [data-card-fold="forecast"]' }))
          await page.waitForTimeout(300)
          flipped.push(await time(page, flip))
          await page.waitForTimeout(300)
        }
        // An even number of folds leaves every section as it opened.
        known = { marker: MARKERS[DESTINATIONS - 1], at: await newestMarker(page) }
        const first = screen(MARKERS[0])
        close.push(await time(page, { x: first.x, y: first.y - 2 * SPACING_PX, shift: false }))
        await expect(cards).toHaveCount(0)
        await page.waitForTimeout(400)
      }

      const result = {
        view: name,
        cards: DESTINATIONS,
        openMs: tenths(median(open)),
        lastOpenMs: tenths(median(lastOpen)),
        openAllMs: Math.round(open.reduce((a, b) => a + b, 0) / RUNS),
        foldMs: tenths(median(fold)),
        flipMs: tenths(median(flipped)),
        flipBareMs: tenths(median(flipBare)),
        closeMs: tenths(median(close)),
        foldSamples: fold.map(tenths),
        flipSamples: flipped.map(tenths),
        closeSamples: close.map(tenths),
      }
      console.log(`map cards: ${JSON.stringify(result)}`)
      testInfo.annotations.push({ type: 'map cards', description: JSON.stringify(result) })
    })
  })
}
