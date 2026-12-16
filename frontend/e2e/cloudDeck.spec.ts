import { test, expect, answerCloudyWeather, expectRanked } from './fixtures'

const RING = '/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55'

// The Cloud deck layer (record 0435): off until it is ticked, drawn from the
// forecasts the report holds, so a switch asks the elevation host for the
// ground and Open-Meteo for nothing. A tick before any report draws nothing
// until one lands (record 0441).
test('the cloud deck waits for a report, and asks Open-Meteo for nothing', async ({ page, traffic }) => {
  let forecasts = 0
  await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
    forecasts += 1
    return answerCloudyWeather(route)
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(RING)
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Layers' }).click()
  const row = page.getByRole('checkbox', { name: 'Cloud deck' })
  await expect(row).not.toBeChecked()
  await row.check()
  await expect(page).toHaveURL(/[?&]cloudlayer=1/)
  await page.keyboard.press('Escape')
  expect(traffic.answered['tiles.mapterhorn.com'] ?? 0).toBe(0)

  await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click()
  await expectRanked(page)
  const asked = forecasts
  expect(asked).toBeGreaterThan(0)
  await expect.poll(() => traffic.answered['tiles.mapterhorn.com'] ?? 0).toBeGreaterThan(0)
  // The legend's key, told from the panel's and the table's own Cloud deck by
  // the swatch after the name.
  await expect(page.getByText('Cloud deck', { exact: true }).locator('xpath=following-sibling::span[@style]')).toBeVisible()

  // Off and on again, over the same report.
  await page.getByRole('button', { name: 'Layers' }).click()
  await expect(row).toBeEnabled()
  await row.uncheck()
  await row.check()
  expect(forecasts).toBe(asked)
})
