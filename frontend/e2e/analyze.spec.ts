import { test, expect, drawRing, startRing, DESTINATION_NAMES, resultRows } from './fixtures'

test('draw a ring, analyze, and see the rows and the chart', async ({ page }) => {
  // Tall enough that a window's report would open the chart by itself.
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  // The first area ticks Peaks as it is started, so nothing holds Analyze up
  // once the ring is drawn, before Done (record 0425).
  await startRing(page)
  await expect(page.getByRole('checkbox', { name: 'Peaks', exact: true })).toBeChecked()
  const analyze = page.getByRole('button', { name: 'Analyze' })
  await expect(analyze).not.toHaveAttribute('aria-disabled')
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('checkbox', { name: 'Peaks', exact: true })).toBeChecked()

  await expect(analyze).toBeEnabled()
  await analyze.click()

  const rows = resultRows(page)
  await expect(rows).toHaveCount(DESTINATION_NAMES.length)
  await expect(rows.first()).toContainText(new RegExp(DESTINATION_NAMES.join('|')))

  // Current is one hour, which has no line to chart, so it opens on the table
  // alone, and a press still charts it (record 0464).
  await expect(page.getByRole('button', { name: 'Show table only' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-tour="chart"]')).toHaveCount(0)
  // Split opens at its own height rather than sharing the table's, 448px to
  // Table's 291, so the results grow by the difference (record 0465).
  const results = page.locator('[data-tour="results"]')
  const tall = async () => Math.round((await results.boundingBox())!.height)
  const alone = await tall()
  await page.getByRole('button', { name: 'Show split chart and table' }).click()
  await expect(page.locator('svg.recharts-surface').first()).toBeVisible()
  await expect.poll(async () => (await tall()) - alone).toBe(157)
  // And Table puts them back.
  await page.getByRole('button', { name: 'Show table only' }).click()
  await expect.poll(tall).toBe(alone)
})

// The map's labels in the app's typeface (record 0360): a marker's name and
// its rank are drawn from the Inter files the style declares, which MapLibre
// registers under family names of its own making once a label needs them.
test('the markers of a report are labelled in the app’s typeface', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await drawRing(page)
  await page.getByRole('checkbox', { name: 'Peaks', exact: true }).check()
  await page.getByRole('button', { name: 'Analyze' }).click()
  await expect(resultRows(page)).toHaveCount(DESTINATION_NAMES.length)

  await expect
    .poll(() =>
      page.evaluate(
        () =>
          [...document.fonts].filter((face) => face.family.includes('maplibre-gl-font-face-') && face.status === 'loaded')
            .length,
      ),
    )
    .toBeGreaterThanOrEqual(2)
})
