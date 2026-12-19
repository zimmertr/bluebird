import { test, expect, resultRows, isoDay } from './fixtures'

// The results in plain words (#956, record 0474), at a desk and on the
// narrowest phone the app is measured at, from a link, whose ring needs no
// drawing on a phone where the controls are a sheet.
for (const { name, use } of [
  { name: 'a desk', use: { viewport: { width: 1280, height: 900 } } },
  { name: 'a 360px phone', use: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } },
]) {
  test.describe(name, () => {
    test.use(use)

    test('Summary has the room it needs, on a bar of one line, and opens a destination', async ({ page }) => {
      await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55`)
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      await page.getByRole('main').getByRole('button', { name: 'Analyze' }).click()
      await expect(resultRows(page).first()).toBeAttached()
      await page.getByRole('button', { name: 'Show table only' }).click()
      const results = page.locator('[data-tour="results"]')
      // Once it stands still: a desk slides to a view's height.
      const standing = async () => {
        let px = -1
        await expect.poll(async () => {
          const was = px
          px = Math.round((await results.boundingBox())!.height)
          return px === was
        }).toBe(true)
        return px
      }
      const table = await standing()

      await page.getByRole('button', { name: 'Show summary only' }).click()
      const summary = page.locator('[data-results-summary]')
      await expect(summary.locator('p').first()).toContainText(/\.$/)
      // The table waits behind it, drawn and unseen.
      await expect(resultRows(page).first()).toBeHidden()
      await expect(summary.getByRole('listitem')).toHaveCount(5)
      // A phone's sheet rises for it, as it does for Chart.
      const summaryPx = await standing()
      expect(summaryPx).toBeGreaterThan(use.isMobile ? table + 100 : table)
      // Nothing in it is wider than the box it scrolls in.
      expect(await summary.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)

      // Eight buttons on one line: the switch and the actions share a top.
      const top = async (button: string) => Math.round((await page.getByRole('button', { name: button }).boundingBox())!.y)
      expect(await top('Show summary only')).toBe(await top('Download CSV'))

      // Side by side, every card's sections stand level, whatever is over them.
      if (!use.isMobile) {
        const tops = (layer: string) =>
          summary.getByRole('listitem').evaluateAll(
            (cards, name) => cards.map((c) => Math.round(c.querySelector(`[aria-label="${name}"]`)!.getBoundingClientRect().top)),
            layer,
          )
        for (const layer of ['Bluebird score', 'Forecast']) expect(new Set(await tops(layer)).size, layer).toBe(1)
      }

      const first = summary.getByRole('listitem').first().getByRole('button').first()
      const peak = (await first.textContent())!
      await first.click()
      await expect(page.locator('.maplibregl-popup:not([data-popup-leaving])')).toContainText(peak)
    })
  })
}
