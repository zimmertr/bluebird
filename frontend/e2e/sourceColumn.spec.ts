import { readFile } from 'node:fs/promises'
import type { Locator, Page } from '@playwright/test'
import { test, expect, expectRanked, DESTINATION_NAMES, destinationsAnswer, peak, resultRows } from './fixtures'

// The Type and Source columns (#1129, record 0494). Type says what a row is,
// so a ready-made list's rows read `Peak`. Source says how the row got onto
// the report: a list by its name, an area by its name, `Search`, `Map` or
// `Coordinates`. A row is listed with both before any forecast, so most of this
// needs no run.

test.use({ viewport: { width: 1280, height: 800 } })

// Two lists that share six summits; only the first holds Carstensz Pyramid
// and only the second Mount Kosciuszko.
const SUMMITS = 'world-seven-summits'
const BASS = 'world-seven-summits-bass'
const PIN = '-121.94734,47.48844,peak,2995,node/349018340,East+Tiger+Mountain'

// A row's cell under one header. Found by the header rather than by a count,
// since a metric's heading spans its columns (`typeCell` in fixtures.ts).
async function cell(page: Page, row: Locator, col: 'type' | 'source'): Promise<Locator> {
  const at = Number(await page.locator(`[data-results-table] thead th[data-col="${col}"]`).getAttribute('data-at'))
  return row.locator('td').nth(at)
}

const rowNamed = (page: Page, name: string) => resultRows(page).filter({ hasText: name })

async function expectRow(page: Page, name: string, type: string, source: string) {
  const row = rowNamed(page, name)
  await expect(row).toHaveCount(1)
  await expect(await cell(page, row, 'type')).toHaveText(type)
  await expect(await cell(page, row, 'source')).toHaveText(source)
}

// The headers that close the table, left to right, by column key.
const lastHeaders = (page: Page, count: number) =>
  page
    .locator('[data-results-table] thead th[data-at]')
    .evaluateAll((heads, n) => heads.map((th) => (th as HTMLElement).dataset.col ?? '').slice(-n), count)

test("a list's rows read Peak under the list's name, and a link's place reads Search", async ({ page }) => {
  await page.goto(`/?list=${SUMMITS}&pins=${PIN}`)
  await expect(resultRows(page)).toHaveCount(8)
  await expectRow(page, 'Mount Everest', 'Peak', 'Seven Summits')
  await expectRow(page, 'Carstensz Pyramid', 'Peak', 'Seven Summits')
  // A link's `pins` keep no word for how a place was added, so one opened
  // from a link reads `Search`, even one that was picked on the map.
  await expectRow(page, 'East Tiger Mountain', 'Peak', 'Search')
  // A list's row links where an area's peak does.
  await expect(rowNamed(page, 'Mount Everest').getByRole('link').first()).toHaveAttribute('href', /peakbagger\.com/)
  // Type and Source close the columns, ahead of the two flags.
  expect(await lastHeaders(page, 4)).toEqual(['type', 'source', 'wildfire_mi', 'closure'])
})

test('a coordinate on two lists shows the first and counts the other', async ({ page }) => {
  await page.goto(`/?list=${SUMMITS},${BASS}`)
  await expect(resultRows(page)).toHaveCount(8)
  await expectRow(page, 'Mount Everest', 'Peak', 'Seven Summits +1')
  await expectRow(page, 'Carstensz Pyramid', 'Peak', 'Seven Summits')
  await expectRow(page, 'Mount Kosciuszko', 'Peak', 'Seven Summits (Bass List)')
})

test("an area's rows name the area once its search answers", async ({ page }) => {
  await page.goto('/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Analyze', exact: true }).click()
  await expectRanked(page)
  for (const name of DESTINATION_NAMES) await expectRow(page, name, 'Peak', 'Area 1')
})

// Record 0496: a destination named twice is one row. The place this link
// names stands about 55 m from the area's own Mount Alpha, under the same
// name and kind, so the two are one row, the reader's, and the area is among
// its sources. An area stands ahead of `Search` in a row's sources.
test('a place the area also finds under its name is one row, with the area among its sources', async ({ page }) => {
  const found = [
    peak({ name: 'Mount Alpha', latitude: 47.4295, longitude: -121.808, elevation_ft: 4000, osm_id: 'node/1000' }),
    peak({ name: 'Beta Peak', latitude: 47.4335, longitude: -121.8, elevation_ft: 4350, osm_id: 'node/1001' }),
  ]
  // The pod answers an area's rows with the reader's own after them, as sent.
  await page.route('**/api/destinations', (route) => {
    const asked = route.request().postDataJSON() as {
      polygon?: unknown
      custom_destinations?: { name: string; latitude: number; longitude: number; elevation_ft?: number | null }[]
    }
    const mine = (asked.custom_destinations ?? []).map((c) => ({
      ...c,
      type: 'custom',
      elevation_ft: c.elevation_ft ?? null,
      osm_id: null,
    }))
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(destinationsAnswer([...(asked.polygon ? found : []), ...mine])),
    })
  })
  await page.goto('/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55&pins=-121.808,47.43,peak,4000,node/77,Mount+Alpha')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Analyze', exact: true }).click()
  await expectRanked(page, 2)
  await expectRow(page, 'Mount Alpha', 'Peak', 'Area 1 +1')
  await expectRow(page, 'Beta Peak', 'Peak', 'Area 1')
})

test('a place added from the search bar reads Search', async ({ page }) => {
  await page.route('**/api/geocode**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          name: 'Qwertyville',
          display_name: 'Qwertyville, King County, Washington, United States',
          type: 'administrative',
          addresstype: 'city',
          osm_type: 'relation',
          osm_id: 237868,
          lat: '47.5301',
          lon: '-122.0326',
        },
      ]),
    }),
  )
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const field = page.getByRole('combobox', { name: 'Search for a place' })
  const add = page.locator('.maplibregl-popup:not([data-popup-leaving])').getByRole('button', { name: 'Add to analysis' })
  // One answer opens its card, and the card's button adds the place. Retried:
  // a search answered before the map has loaded frames the place and opens
  // no card, and nothing on the page announces the load.
  await expect(async () => {
    await field.fill('Qwertyville')
    await field.press('Enter')
    await expect(add).toBeVisible({ timeout: 1_500 })
  }).toPass({ timeout: 20_000 })
  await add.click()
  await expectRow(page, 'Qwertyville', 'City', 'Search')
})

test('a spot pressed on the map reads Map', async ({ page }) => {
  await page.goto('/')
  const canvas = (await page.locator('.maplibregl-canvas').boundingBox())!
  // Clear of the controls card on the left and the chips along the top.
  const spot = { x: canvas.x + canvas.width * 0.7, y: canvas.y + canvas.height * 0.5 }
  const add = page.locator('.maplibregl-popup:not([data-popup-leaving])').getByRole('button', { name: 'Add to analysis' })
  // Retried: a press counts only once the map has drawn, which nothing on the
  // page announces, and a press with a card open closes it.
  await expect(async () => {
    if ((await add.count()) === 0) await page.mouse.click(spot.x, spot.y)
    await expect(add).toBeVisible({ timeout: 1_500 })
  }).toPass({ timeout: 20_000 })
  await add.click()
  await expect(resultRows(page)).toHaveCount(1)
  const row = resultRows(page).first()
  await expect(await cell(page, row, 'type')).toHaveText('Coordinates')
  await expect(await cell(page, row, 'source')).toHaveText('Map')
})

// The file keeps its own order, whatever the screen's: Type after Name with
// Source beside it, a list row's type as `peak`, and every source by name.
test('the file writes Type and Source after Name, and every source of a row', async ({ page }) => {
  await page.goto(`/?list=${SUMMITS},${BASS}`)
  await expect(resultRows(page)).toHaveCount(8)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download CSV', exact: true }).click(),
  ])
  const lines = (await readFile((await download.path())!, 'utf8')).split('\r\n')
  // The file opens with a byte-order mark.
  const header = lines[0].slice(1).split(',')
  const type = header.indexOf('Type')
  expect(header.indexOf('Name')).toBeLessThan(type)
  expect(header[type + 1]).toBe('Source')
  expect(header[type + 2]).toBe('Elevation (ft)')
  // A pending row's cells hold no comma ahead of these two.
  const everest = lines.find((line) => line.split(',')[1] === 'Mount Everest')!.split(',')
  expect(everest[type]).toBe('peak')
  expect(everest[type + 1]).toBe('Seven Summits; Seven Summits (Bass List)')
})
