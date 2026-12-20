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
      // As many as fit side by side, and one at a time on a phone (record 0482).
      await expect(summary.getByRole('listitem')).toHaveCount(use.isMobile ? 1 : 4)
      // A phone's sheet rises for it, as it does for Chart, and a desk's stands still.
      const summaryPx = await standing()
      if (use.isMobile) expect(summaryPx).toBeGreaterThan(table + 100)
      else expect(summaryPx).toBe(table)
      // Nothing in it is wider than the box it scrolls in.
      expect(await summary.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)

      // Eight buttons on one line: the switch and the actions share a top.
      const top = async (button: string) => Math.round((await page.getByRole('button', { name: button }).boundingBox())!.y)
      expect(await top('Show summary only')).toBe(await top('Download CSV'))

      // The name, the number, its hours and its bars are centred on the card,
      // and nothing reaches its edges, the widest metric's number included.
      const cards = () =>
        summary.getByRole('listitem').evaluateAll((items) =>
          items.map((card) => {
            const box = card.getBoundingClientRect()
            const middle = (el: Element) => {
              const r = el.getBoundingClientRect()
              return Math.abs((r.left + r.right - box.left - box.right) / 2)
            }
            const parts = [...card.children].flatMap((part) => [...part.querySelectorAll('button, span, div')])
            return {
              off: Math.max(middle(card.querySelector('button')!), middle(card.querySelector('[data-pick-when]')!)),
              out: Math.max(...parts.map((el) => el.getBoundingClientRect().right)) - box.right,
              tops: [...card.children].map((part) => Math.round(part.getBoundingClientRect().top)),
              bars: card.querySelector('[data-pick-strip]')!.getBoundingClientRect().height,
            }
          }),
        )
      const drawn = await cards()
      for (const { off, out, bars } of drawn) {
        expect(off).toBeLessThanOrEqual(1)
        expect(out).toBeLessThanOrEqual(0)
        // The bars' row keeps its 60px floor, less the 12px over the bars, where the room round the cards (record 0483) took what they stood over.
        expect(bars).toBeGreaterThanOrEqual(48)
      }
      // Side by side, every part of a card stands level with its neighbours'.
      if (!use.isMobile) expect(new Set(drawn.map((c) => c.tops.join())).size).toBe(1)

      if (use.isMobile) {
        const card = summary.getByRole('listitem')
        await expect(summary.getByText('1 of 5')).toBeVisible()
        const box = (await card.boundingBox())!
        // A real finger, which the page's own scrolling competes for.
        const cdp = await page.context().newCDPSession(page)
        const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
          cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: box.y + 120 }] })
        const swipe = async (from: number, to: number) => {
          await touch('touchStart', from)
          // At a hand's pace: Chromium swallows a tap that follows an instant swipe.
          for (let i = 1; i <= 8; i += 1) {
            await touch('touchMove', from + ((to - from) * i) / 8)
            await page.waitForTimeout(16)
          }
          await touch('touchEnd')
        }
        await swipe(300, 60)
        await expect(summary.getByText('2 of 5')).toBeVisible()
        await swipe(60, 300)
        await expect(summary.getByText('1 of 5')).toBeVisible()
        await summary.getByRole('button', { name: 'Next destination' }).tap()
        await expect(summary.getByText('2 of 5')).toBeVisible()
        await expect(card).toHaveCount(1)
        // The row they are turned from stands at the foot of the results, whatever the card's height.
        const foot = (el: Element) => Math.round(el.getBoundingClientRect().bottom)
        const pager = summary.getByRole('button', { name: 'Next destination' }).locator('..')
        const pane = page.locator('[data-tour="summary"]')
        expect(await pager.evaluate(foot)).toBe(await pane.evaluate(foot))
        // On a larger phone the whole card is in view without scrolling.
        await page.setViewportSize({ width: 488, height: 876 })
        await expect.poll(() => pane.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0)
        await page.setViewportSize(use.viewport)
      }

      const first = summary.getByRole('listitem').first().getByRole('button').first()
      const peak = (await first.textContent())!
      await first.click()
      await expect(page.locator('.maplibregl-popup:not([data-popup-leaving])')).toContainText(peak)
    })
  })
}

// A phone with no view of its own opens its first report on Summary (record
// 0483). The fixture stores a Table press for a phone's page, which this one
// takes back.
test.describe('a phone with no view stored', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('opens its first report on Summary', async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('bluebird_forecast_view'))
    await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55`)
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await page.getByRole('main').getByRole('button', { name: 'Analyze' }).click()
    await expect(page.getByRole('button', { name: 'Show summary only' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('[data-results-summary]').getByRole('listitem')).toHaveCount(1)
  })
})
