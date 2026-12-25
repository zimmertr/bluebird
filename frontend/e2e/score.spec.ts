import type { Page } from '@playwright/test'
import { test, expect, captureMap, expectRanked, openControls, openSection, resultRows, typeCell, DESTINATION_NAMES } from './fixtures'

// The Bluebird score (record 0361): a new report ranks on it, its column stands
// in the table and where its points went on a marker's card, and a metric's radio takes the
// ranking and gives it back, with the link saying which.

const LINK = '/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55'

// The results bar's title. Not the status region beside it, which keeps the
// title a report was announced under and does not follow a live sort (#576).
const title = (page: Page, text: string | RegExp) =>
  page.getByText(text, { exact: true }).and(page.locator(':not([role="status"])'))

/** The numbers down the table's score column, top to bottom. */
async function scores(page: Page): Promise<number[]> {
  return page.locator('[data-results-table]').evaluate((table) => {
    const head = [...table.querySelectorAll<HTMLElement>('thead th')].find((th) => th.textContent?.includes('Bluebird score'))
    const at = Number(head?.dataset.at)
    return [...table.querySelectorAll('tbody tr')].map((tr) => Number(tr.querySelectorAll('td')[at]?.textContent))
  })
}

test('a new report ranks on the score, and a metric takes the ranking and gives it back', async ({ page }) => {
  await page.goto(LINK)
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Analyze' }).click()
  await expectRanked(page)

  const count = DESTINATION_NAMES.length
  await expect(title(page, `Highest Current Bluebird score (${count} of ${count})`)).toBeVisible()
  const ranked = await scores(page)
  expect(ranked).toHaveLength(count)
  for (const score of ranked) expect(score).toBeGreaterThanOrEqual(0)
  for (const score of ranked) expect(score).toBeLessThanOrEqual(100)
  expect(ranked).toEqual([...ranked].sort((a, b) => b - a))

  // The card of the first row says where its points went.
  await (await typeCell(page, resultRows(page).first())).click()
  const popup = page.locator('.maplibregl-popup:not([data-popup-leaving])')
  await expect(popup).toHaveCount(1)
  // Its badge, its info button, and a row for each factor that took points
  // with what it took, which with the badge make a hundred (records 0366 and
  // 0398).
  await expect(popup.getByText(String(ranked[0]), { exact: true }).first()).toBeVisible()
  await expect(popup.getByRole('button', { name: 'About the Bluebird score' })).toBeVisible()
  await expect(popup.getByText('Best window', { exact: true })).toBeVisible()
  const taken = await popup.evaluate((card) =>
    [...card.querySelectorAll('span')].map((s) => s.textContent ?? '').filter((t) => /^-\d+$/.test(t)).map(Number),
  )
  expect(ranked[0] - taken.reduce((sum, n) => sum + n, 0)).toBe(100)
  await expect(popup.getByText('Points lost')).toHaveCount(0)

  // Lowest turns the score's own ranking over, and the link says so (record
  // 0440).
  await openControls(page)
  await openSection(page, 'Metrics')
  await page.getByRole('button', { name: 'Lowest', exact: true }).click()
  await expect(title(page, `Lowest Current Bluebird score (${count} of ${count})`)).toBeVisible()
  await expect.poll(() => scores(page)).toEqual([...ranked].sort((a, b) => a - b))
  await expect.poll(() => new URL(page.url()).searchParams.get('rank')).toBe('score-lowest')
  await page.getByRole('button', { name: 'Highest', exact: true }).click()

  // A metric's radio takes the ranking; the column stays, and the link says so.
  await expect(page.getByRole('radio', { name: 'Bluebird score', exact: true })).toBeChecked()
  await page.getByRole('radio', { name: 'AQI', exact: true }).check()
  await expect(title(page, `Lowest Current AQI (${count} of ${count})`)).toBeVisible()
  await expect(title(page, /^Highest Current Bluebird score/)).toHaveCount(0)
  await expect(page.getByRole('radio', { name: 'Bluebird score', exact: true })).not.toBeChecked()
  expect(await scores(page)).toHaveLength(count)
  await expect.poll(() => new URL(page.url()).searchParams.get('rank')).toBe('metric')

  // Each metric opens on its own end and keeps its own direction (#1124,
  // record 0492): Cloud deck lists the highest first and writes `desc` for
  // it, turning it over leaves AQI on Lowest, and it comes back as it was
  // left.
  await page.getByRole('radio', { name: 'Cloud deck', exact: true }).check()
  await expect(title(page, `Highest Current Cloud deck (${count} of ${count})`)).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('desc')).toBe('1')
  await page.getByRole('button', { name: 'Lowest', exact: true }).click()
  await expect(title(page, `Lowest Current Cloud deck (${count} of ${count})`)).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('desc')).toBeNull()
  await page.getByRole('radio', { name: 'AQI', exact: true }).check()
  await expect(title(page, `Lowest Current AQI (${count} of ${count})`)).toBeVisible()
  await page.getByRole('button', { name: 'Highest', exact: true }).click()
  await expect(title(page, `Highest Current AQI (${count} of ${count})`)).toBeVisible()
  await page.getByRole('radio', { name: 'Cloud deck', exact: true }).check()
  await expect(title(page, `Lowest Current Cloud deck (${count} of ${count})`)).toBeVisible()

  // And gives it back.
  await page.getByRole('radio', { name: 'Bluebird score', exact: true }).check()
  await expect(title(page, `Highest Current Bluebird score (${count} of ${count})`)).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('rank')).not.toBe('metric')
})

interface SpotMap {
  queryRenderedFeatures(at: undefined, options: { layers: string[] }): unknown[]
}

// A press on bare map stands a marker under the card it opens (record 0358),
// and the marker goes when the card does.
test('a press on bare map stands a marker under its card', async ({ page }) => {
  await captureMap(page)
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await expect.poll(() => page.evaluate(() => (window as unknown as { maps: unknown[] }).maps.length)).toBe(1)
  const spots = () =>
    page.evaluate(() => {
      const map = (window as unknown as { maps: SpotMap[] }).maps[0]
      return map.queryRenderedFeatures(undefined, { layers: ['spot-markers-circles'] }).length
    })
  await expect.poll(spots).toBe(0)

  const box = (await page.locator('.maplibregl-canvas').boundingBox())!
  const at = { x: box.x + box.width * 0.6, y: box.y + box.height * 0.5 }
  await page.mouse.click(at.x, at.y)
  const popup = page.locator('.maplibregl-popup:not([data-popup-leaving])')
  await expect(popup).toHaveCount(1)
  await expect(popup.locator('strong').first()).toHaveText(/^-?\d+\.\d{5}, -?\d+\.\d{5}$/)
  await expect.poll(spots).toBe(1)

  // A press elsewhere closes the card, and the marker with it.
  await page.mouse.click(at.x - 200, at.y + 100)
  await expect(popup).toHaveCount(0)
  await expect.poll(spots).toBe(0)
})
