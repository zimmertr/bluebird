import type { Page } from '@playwright/test'
import { test, expect, drawRing, DESTINATION_NAMES, resultRows } from './fixtures'

// The results are a chunk of their own, fetched when there is something to
// list and never on a visit that names no destination (#1117, record 0487).
// The image's chunk is named for the module its dynamic import asks for.
const RESULTS_CHUNK = /\/assets\/ResultsSheet-[\w-]+\.js$/

function chunkRequests(page: Page): string[] {
  const asked: string[] = []
  page.on('request', (request) => {
    if (RESULTS_CHUNK.test(new URL(request.url()).pathname)) asked.push(request.url())
  })
  return asked
}

// What a committed report says to a screen reader, which stands in the page
// from the first screen: a region that arrives holding its text is not
// announced. The main landmark's own child, apart from the messages' region.
const announcement = (page: Page) => page.locator('main > [role="status"]')

test('a first visit asks for no results chunk, and a run fetches it and announces the report', async ({ page }) => {
  const asked = chunkRequests(page)
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.waitForLoadState('load')
  await expect(announcement(page)).toHaveText('')
  // Marked, so the region read after the report is this element and no later one.
  await announcement(page).evaluate((region) => region.setAttribute('data-first-screen', ''))

  await drawRing(page)
  await page.getByRole('checkbox', { name: 'Peaks', exact: true }).check()
  expect(asked).toEqual([])
  await page.getByRole('button', { name: 'Analyze' }).click()

  await expect(resultRows(page)).toHaveCount(DESTINATION_NAMES.length)
  expect(asked).toHaveLength(1)
  const count = `(${DESTINATION_NAMES.length} of ${DESTINATION_NAMES.length})`
  await expect(page.locator('main > [role="status"][data-first-screen]')).toContainText(count)
})

// The results also list a destination before any forecast, so Analyze is not
// the only way in: a link that names one fetches the chunk as the page opens.
test('a link that names a destination fetches the results chunk as it opens', async ({ page }) => {
  const asked = chunkRequests(page)
  await page.goto('/?pins=-121.94734,47.48844,peak,2995,node/349018340,East+Tiger+Mountain')
  await expect(resultRows(page)).toHaveCount(1)
  expect(asked).toHaveLength(1)
})
