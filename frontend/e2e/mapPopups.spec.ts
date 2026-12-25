import { test, expect, expectRanked, DESTINATION_NAMES } from './fixtures'
import type { Locator, Page } from '@playwright/test'

// Every map popup opens on a click, never on a hover, and the smaller target
// under a click takes it (TJ, 2026-10-08, record 0125): a destination inside
// a fire opens its own card, a click on the fire around it opens the spot's
// card there with the fire in a section of its own rather than leaving for
// NIFC (#832, record 0266), and a cursor resting on the fire opens nothing.

test.use({ viewport: { width: 1280, height: 800 } })

const RING = '-121.9,47.4;-121.7,47.4;-121.7,47.55'
// One perimeter far wider than the ring, so every point of the map in view is
// inside the fire, markers included.
const FIRE = {
  type: 'FeatureCollection',
  fetched_at: new Date().toISOString(),
  features: [
    {
      type: 'Feature',
      properties: { poly_IncidentName: 'Probe Fire', poly_GISAcres: 1200 },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-123, 46.5],
            [-120.5, 46.5],
            [-120.5, 48.5],
            [-123, 48.5],
            [-123, 46.5],
          ],
        ],
      },
    },
  ],
}

// Where a result card's marker stands on screen: the point its tip touches,
// on whichever side of the marker the card opened. Read once the map has
// stopped moving, because centring a row flies the map and then pans it for
// the card, and the card rides along.
async function markerUnder(card: Locator) {
  const read = async () => {
    const below = await card.evaluate((el) => el.classList.contains('maplibregl-popup-anchor-top'))
    const tip = await card.locator('.maplibregl-popup-tip').boundingBox()
    expect(tip).not.toBeNull()
    return { x: Math.round(tip!.x + tip!.width / 2), y: Math.round(below ? tip!.y : tip!.y + tip!.height) }
  }
  let last = ''
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await read())
        const still = now === last
        last = now
        return still
      },
      { intervals: [400] },
    )
    .toBe(true)
  return JSON.parse(last) as { x: number; y: number }
}

// At a desk the results open over the foot of the map, and the map's canvas
// takes its shorter height a frame or more after them, or about half a
// second after the ranking lands where the report's panes move the map
// (records 0202 and 0491). A row centred before then
// aims its marker at the middle of the taller canvas, which the shorter one
// leaves under the results bar, and a hover beside the marker lands on the
// bar rather than the fire. So a centring waits for the canvas to stand on
// the results' top.
async function resultsOpened(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const canvas = document.querySelector('.maplibregl-canvas')?.getBoundingClientRect()
        const results = document.querySelector('[data-tour="results"]')?.getBoundingClientRect()
        return canvas !== undefined && results !== undefined && Math.round(canvas.bottom) === Math.round(results.top)
      }),
    )
    .toBe(true)
}

// Whether the page's own element at a point is the map's canvas: a marker
// drawn there, or the fire.
const onMap = (page: Page, at: { x: number; y: number }) =>
  page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.classList.contains('maplibregl-canvas') ?? false, at)

test('a fire opens the spot’s card on a click and never on a hover, and a marker inside it takes its own click', async ({
  page,
  context,
}) => {
  await page.route('**/api/wildfires**', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIRE) }),
  )
  const tabs: string[] = []
  context.on('page', (p) => tabs.push(p.url()))
  await page.goto(`/?type=peak&poly=${RING}&wildfires=1`)
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Analyze' }).click()
  // A pending row's centring opens no card, so not before the row is ranked.
  await expectRanked(page)
  await resultsOpened(page)

  // Centring a row opens its card on the marker, which says where the marker is.
  await page.getByRole('button', { name: `Center map on ${DESTINATION_NAMES[0]}` }).click()
  const popups = page.locator('.maplibregl-popup:not([data-popup-leaving])')
  // Every popup is a card since #738, so the destination's is the one that
  // names it.
  const card = popups.filter({ hasText: DESTINATION_NAMES[0] })
  await expect(card).toHaveCount(1)
  const marker = await markerUnder(card)
  await card.locator('.maplibregl-popup-close-button').click()
  await expect(popups).toHaveCount(0)
  // Clear of every marker: they stand within a kilometre of the ring's middle.
  const bare = { x: marker.x + 220, y: marker.y }
  const canvas = page.locator('.maplibregl-canvas')
  // Both points are on the map, or everything below reads something else.
  expect(await onMap(page, marker)).toBe(true)
  expect(await onMap(page, bare)).toBe(true)

  // A hover opens nothing, over the fire or over the marker inside it, and the
  // pointer still says the fire can be clicked.
  await page.mouse.move(bare.x, bare.y)
  await page.mouse.move(bare.x + 4, bare.y + 4)
  await expect.poll(() => canvas.evaluate((el) => (el as HTMLElement).style.cursor)).toBe('pointer')
  await page.mouse.move(marker.x, marker.y)
  await page.waitForTimeout(800)
  await expect(popups).toHaveCount(0)

  // The marker inside the fire takes the click. Its card carries the fire as
  // a section over the forecast, open though an analysis exists, being a
  // danger to life (record 0473), where the forecast is folded (record 0393).
  // It wears an amber edge behind the table's mark, a fire at a destination
  // being a warning.
  await page.mouse.click(marker.x, marker.y)
  await expect(card).toHaveCount(1)
  await expect(card).toContainText(DESTINATION_NAMES[0])
  await expect(popups).toHaveCount(1)
  await expect(card.getByText('Active wildfire: 0.0 mi', { exact: true })).toBeVisible()
  await expect(card.locator('[data-popup-body]')).toContainText('Name: Probe Fire')
  await expect(card.getByRole('button', { name: 'Active wildfire', exact: true })).toHaveAttribute('aria-expanded', 'true')
  await expect(card.getByRole('button', { name: 'Forecast', exact: true })).toHaveAttribute('aria-expanded', 'false')
  const heading = card.getByRole('button', { name: 'Active wildfire', exact: true }).locator('..')
  await expect(heading.locator('svg path')).toHaveCount(1)
  // The warning's heading is the plain band the forecast's wears, with an
  // amber edge down its left that the forecast's has not (record 0483).
  const heads = (button: string) =>
    card
      .getByRole('button', { name: button, exact: true })
      .locator('..')
      .evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el, '::before').backgroundColor])
  const [warned, plain] = [await heads('Active wildfire'), await heads('Forecast')]
  expect(warned[0]).toBe(plain[0])
  expect(warned[1]).not.toBe(plain[1])

  // A click on the fire around it closes the marker's card and opens nothing,
  // as a click on bare map does (TJ, 2026-11-04). The next opens the spot's
  // card, titled with the clicked coordinates, its fire section open as on
  // every card and linked to NIFC beside its lines, and no
  // tab opens.
  await page.mouse.click(bare.x, bare.y)
  await expect(card).toHaveCount(0)
  await expect(popups).toHaveCount(0)
  await page.waitForTimeout(600)
  await page.mouse.click(bare.x, bare.y)
  await expect(popups).toHaveCount(1)
  await expect(popups.locator('strong').first()).toHaveText(/^-?\d+\.\d{5}, -?\d+\.\d{5}$/)
  await expect(popups.getByText('Active wildfire: 0.0 mi', { exact: true })).toBeVisible()
  await expect(popups.getByRole('button', { name: 'Active wildfire', exact: true })).toHaveAttribute('aria-expanded', 'true')
  await expect(popups.getByRole('link', { name: /NIFC/ })).toBeVisible()
  expect(tabs).toEqual([])

  // A press on the name, well clear of the arrow, folds the section, and the
  // next opens it again, its rows inside the card's view once it has slid
  // open (record 0420).
  const fire = popups.getByRole('button', { name: 'Active wildfire', exact: true })
  await fire.locator('..').click({ position: { x: 90, y: 18 } })
  await expect(fire).toHaveAttribute('aria-expanded', 'false')
  await fire.locator('..').click({ position: { x: 90, y: 18 } })
  await expect(fire).toHaveAttribute('aria-expanded', 'true')
  const under = () =>
    popups.locator('[data-popup-body]').evaluate((body) => {
      const section = body.querySelector('[data-section-body]')!.getBoundingClientRect()
      return section.height > 0 ? Math.round(section.bottom - body.getBoundingClientRect().bottom) : 1
    })
  await expect.poll(under).toBeLessThanOrEqual(0)
})

// A phone has no hover, so a closure's popup opened on nothing there until a
// tap opened it. A tap on a closure opens the spot's card there, with a
// section for each closure that reaches it (#832, record 0266): the closed
// trail first, the closed ground it crosses after. A closed trail answers a
// tap a few pixels off its line.
test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  const collection = (features: unknown[]) => ({ type: 'FeatureCollection', fetched_at: 1, features })
  const AREA = collection([
    {
      type: 'Feature',
      properties: { OBJECTID: 1, ClosureOrderName: 'Probe Area Closure' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-123, 46.5],
            [-120.5, 46.5],
            [-120.5, 48.5],
            [-123, 48.5],
            [-123, 46.5],
          ],
        ],
      },
    },
  ])
  // Along the latitude the map opens centred on, so it crosses the canvas's
  // middle row.
  const TRAIL = collection([
    {
      type: 'Feature',
      properties: { OBJECTID: 2, ClosureOrderName: 'Probe Trail Closure' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-123, 47.5],
          [-120.5, 47.5],
        ],
      },
    },
  ])

  test('a tap opens the spot’s card with each closure’s section, the trail’s tap within a few pixels of its line', async ({ page }) => {
    await page.route('**/api/closures**', (r) => {
      const kind = new URL(r.request().url()).searchParams.get('kind')
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(kind === 'trail' ? TRAIL : AREA) })
    })
    await page.goto('/?view=-121.5,47.5,12&closedareas=1&closedtrails=1')
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    // A phone opens on the map, with the Controls sheet shut (#696).
    await expect(page.getByRole('dialog', { name: 'Controls', includeHidden: true })).toHaveAttribute('inert', '')

    const canvas = await page.locator('.maplibregl-canvas').boundingBox()
    expect(canvas).not.toBeNull()
    const middle = { x: canvas!.x + canvas!.width / 2, y: canvas!.y + canvas!.height / 2 }
    const popups = page.locator('.maplibregl-popup:not([data-popup-leaving])')

    // Off the line, on the closed ground. Retried, because a tap counts only
    // once both layers have drawn, which nothing on the page announces.
    await expect(async () => {
      await page.touchscreen.tap(middle.x, middle.y + 120)
      await expect(popups.getByText('Area closure: Probe Area Closure', { exact: true })).toBeVisible({ timeout: 1_500 })
    }).toPass({ timeout: 20_000 })

    // With the search field holding the keyboard, a tap on the same ground
    // only leaves the field (record 0437; TJ, 2026-12-15).
    await popups.locator('.maplibregl-popup-close-button').tap()
    await expect(popups).toHaveCount(0)
    const field = page.getByRole('combobox', { name: 'Search for a place' })
    await field.tap()
    await expect(field).toBeFocused()
    await page.touchscreen.tap(middle.x, middle.y + 120)
    await expect(field).not.toBeFocused()
    // Past the map's double tap, and long enough for a card to have opened.
    await page.waitForTimeout(600)
    await expect(popups).toHaveCount(0)
    await page.touchscreen.tap(middle.x, middle.y + 120)
    await expect(popups).toHaveCount(1)

    // A tap on any ground closes the open card (TJ, 2026-11-04), so the
    // first tap lands clear of it, above the card where the rows leave room
    // and under it where they do not: the card stands 8px clear of the
    // Analyze button since record 0304, which on this map is above its point
    // and over the line. The next tap, four pixels off the 2.5px line, opens
    // a new card there, the trail's section first in the map's rank and the
    // ground's under it.
    const open = (await popups.first().boundingBox())!
    await page.touchscreen.tap(middle.x, open.y - 60 > 120 ? open.y - 60 : open.y + open.height + 60)
    await expect(popups).toHaveCount(0)
    // Past the map's double tap, which zooms rather than clicks.
    await page.waitForTimeout(600)
    await page.touchscreen.tap(middle.x, middle.y + 4)
    await expect(popups).toHaveCount(1)
    await expect(popups.getByText('Trail closure: Probe Trail Closure', { exact: true })).toBeVisible()
    await expect(popups.getByText('Area closure: Probe Area Closure', { exact: true })).toBeVisible()
    await expect
      .poll(() => popups.locator('[data-card-fold]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label'))))
      .toEqual(['Trail closure', 'Area closure'])
    // Before an analysis every section opens, on a phone as at a desk (TJ,
    // 2026-11-04).
    expect(await popups.locator('[data-card-fold]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-expanded')))).toEqual([
      'true',
      'true',
    ])
  })

  // A card is placed as every card is (#738): a tap just under the chip rows
  // would have stood a closure's card over them, where only a destination's
  // card used to be fitted, so its name opened under the search pill. The
  // card a tap on a closure opens is the spot's since #832.
  test('a closure card tapped under the search pill stands clear of every button over the map', async ({ page }) => {
    await page.route('**/api/closures**', (r) => {
      const kind = new URL(r.request().url()).searchParams.get('kind')
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(kind === 'trail' ? collection([]) : AREA) })
    })
    await page.goto('/?view=-121.5,47.5,12&closedareas=1')
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    const canvas = (await page.locator('.maplibregl-canvas').boundingBox())!
    const overlays = await page.locator('[data-map-overlay]').evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect()).map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })),
    )
    const rows = Math.max(...overlays.filter((r) => r.top < canvas.y + canvas.height / 2).map((r) => r.bottom))
    const popups = page.locator('.maplibregl-popup:not([data-popup-leaving])')

    await expect(async () => {
      await page.touchscreen.tap(canvas.x + canvas.width / 2, rows + 30)
      await expect(popups).toContainText('Probe Area Closure', { timeout: 1_500 })
    }).toPass({ timeout: 20_000 })

    // Read once the pan has settled.
    await page.waitForTimeout(600)
    const card = (await popups.locator('.maplibregl-popup-content').boundingBox())!
    for (const r of overlays) {
      const overlaps = card.x < r.right && card.x + card.width > r.left && card.y < r.bottom && card.y + card.height > r.top
      expect(overlaps).toBe(false)
    }
  })
})
