import { test, expect, expectRanked, resultRows } from './fixtures'

// The map and the table point at one place (record 0434): the pointer on a
// marker lights its row. The other half, the marker's ring, is drawn in WebGL
// and is `resultsLayer.test.ts`'s.
test('the pointer on a marker lights its row in the table, and off it clears', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  // Gamma Butte, the fixture's middle destination, at the map's centre.
  await page.goto('/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55&view=-121.792,47.4375,13')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click()
  await expectRanked(page)
  const row = resultRows(page).filter({ hasText: 'Gamma Butte' })
  await expect(page.locator('tr[data-hot]')).toHaveCount(0)

  // Retried, because the markers are drawn a frame or two after their rows.
  await expect(async () => {
    const box = (await page.locator('.maplibregl-canvas').boundingBox())!
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    await page.mouse.move(at.x + 60, at.y)
    await page.mouse.move(at.x, at.y)
    await expect(row).toHaveAttribute('data-hot', '', { timeout: 500 })
  }).toPass({ timeout: 15_000 })
  await expect(page.locator('tr[data-hot]')).toHaveCount(1)

  await row.hover()
  await expect(page.locator('tr[data-hot]')).toHaveCount(0)
})
