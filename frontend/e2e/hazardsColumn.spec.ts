import { readFile } from 'node:fs/promises'
import type { Locator, Page } from '@playwright/test'
import { test, expect, answerAirAt, expectRanked, isoDay, resultRows } from './fixtures'

// One Hazards column (#1155, record 0499): each row's Summary labels, each
// opening the same card, where the Wildfire, Closure and Avalanche danger
// columns stood. The file keeps the checks as columns of their own.

const LINK = `/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55`

// One area closure over the whole ring, so every row stands inside it.
const CLOSED = {
  type: 'FeatureCollection',
  fetched_at: 1,
  features: [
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
  ],
}

// Every row inside the closure and under air at 200, whose EPA category is
// Unhealthy: two labels on every row, in both places.
async function analyzeWarned(page: Page) {
  // Registered after the fixture's, so they answer first.
  await page.route('https://air-quality-api.open-meteo.com/**', answerAirAt(200))
  await page.route('**/api/closures**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(CLOSED) }))
  await page.goto(LINK)
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'Analyze' }).click()
  await expectRanked(page)
}

const hazardsCell = async (page: Page, row: Locator): Promise<Locator> => {
  const at = Number(await page.locator('[data-results-table] thead th[data-col="hazards"]').getAttribute('data-at'))
  return row.locator('td').nth(at)
}

const labelsIn = (scope: Locator) =>
  scope.getByRole('button').evaluateAll((buttons) => buttons.map((b) => (b.textContent ?? '').replace(/\s+/g, ' ').trim()))

test.describe('at a desk', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test("a row's Hazards cell carries its Summary card's labels, and a label opens the same card", async ({ page }) => {
    await analyzeWarned(page)
    // Last, after Type and Source, where the Wildfire column stood.
    const heads = await page
      .locator('[data-results-table] thead th[data-at]')
      .evaluateAll((ths) => ths.map((th) => (th as HTMLElement).dataset.col ?? ''))
    // A metric's Min and Max heads stand in the second header row and name no column.
    expect(heads.filter(Boolean).slice(-3)).toEqual(['type', 'source', 'hazards'])
    for (const gone of ['wildfire_mi', 'closure', 'avalanche']) expect(heads).not.toContain(gone)

    await page.getByRole('button', { name: 'Show table only' }).click()
    const row = resultRows(page).first()
    const cell = await hazardsCell(page, row)
    await expect(cell.getByRole('button')).toHaveCount(2)
    const inTable = await labelsIn(cell)
    expect(inTable).toEqual(['Closure', 'AQI 200'])

    // The same labels as the destination's Summary card.
    const key = await row.getAttribute('data-key')
    await page.getByRole('button', { name: 'Show summary only' }).click()
    const card = page.locator(`[data-results-summary] li[data-key="${key}"]`)
    await expect(card.locator('[data-pick-warnings]').getByRole('button')).toHaveCount(2)
    expect(await labelsIn(card.locator('[data-pick-warnings]'))).toEqual(inTable)

    // And the same card from the table's label.
    await page.getByRole('button', { name: 'Show table only' }).click()
    const closure = cell.getByRole('button', { name: 'Closure', exact: true })
    await closure.click()
    await expect(closure).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('Area closure: Probe Area Closure', { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(closure).toHaveAttribute('aria-expanded', 'false')
  })

  test('the Columns menu offers one Hazards entry, shown, which hides the column', async ({ page }) => {
    await analyzeWarned(page)
    await page.getByRole('button', { name: 'Choose which columns to display', exact: true }).click()
    const entry = page.getByRole('checkbox', { name: 'Hazards column', exact: true })
    await expect(entry).toBeChecked()
    for (const gone of ['Wildfire (mi)', 'Closure', 'Avalanche danger']) {
      await expect(page.getByRole('checkbox', { name: `${gone} column`, exact: true })).toHaveCount(0)
    }
    await entry.uncheck()
    await expect(page.locator('[data-results-table] thead th[data-col="hazards"]')).toHaveCount(0)
  })

  test('the file keeps each check as a column of its own', async ({ page }) => {
    await analyzeWarned(page)
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download CSV', exact: true }).click(),
    ])
    const lines = (await readFile((await download.path())!, 'utf8')).split('\r\n')
    // The file opens with a byte-order mark.
    const header = lines[0].slice(1).split(',')
    expect(header.slice(-4)).toEqual(['Wildfire (mi)', 'Closure', 'Avalanche danger', 'Air quality'])
    expect(header).not.toContain('Hazards')
    // A ranked row: no fire, the closure's name, no rating with the layer
    // off, and the air's category.
    const ranked = lines.find((line) => line.startsWith('1,'))!.split(',')
    expect(ranked.slice(-4)).toEqual(['', 'Probe Area Closure', '', 'Unhealthy'])
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('a Hazards label opens the warning as a section of a sheet the destination heads', async ({ page }) => {
    await analyzeWarned(page)
    await page.getByRole('button', { name: 'Show table only' }).click()
    const row = resultRows(page).first()
    const name = (await row.getByRole('button', { name: /^Center map on / }).getAttribute('aria-label'))!.replace('Center map on ', '')
    const cell = await hazardsCell(page, row)
    const air = cell.getByRole('button', { name: 'AQI 200', exact: true })
    await air.scrollIntoViewIfNeeded()
    await air.click()
    const sheet = page.getByRole('dialog', { name })
    await expect(sheet).toContainText('AQI: 200')
    await expect(sheet).toContainText('Unhealthy')
  })
})
