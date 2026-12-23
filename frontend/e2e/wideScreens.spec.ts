import { test, expect, expectRanked, isoDay } from './fixtures'
import type { Locator, Page } from '@playwright/test'

// A phone held sideways and an upright tablet wear the phone layout (#1131;
// record 0493), which was drawn for a screen 360 to 430px wide and stretched
// to theirs: a search bar 935px wide and an Analyze of 702px on a screen
// 960px wide. The map's two rows now stop at the wider of half the map and
// 448px, at its left, and every sheet stops at 480px, centred. The results
// keep the whole width, and turning the screen keeps the report, the view and
// the open sheet.

const RING = '-121.9,47.4;-121.7,47.4;-121.7,47.55'
const SHEET_PX = 480
const INSET_PX = 12

const box = async (locator: Locator) => (await locator.boundingBox())!

// A sheet by its heading, once its slide has landed. By name, because the
// Controls sheet stays mounted while it is shut.
async function openSheet(page: Page, heading: string) {
  const sheet = page.getByRole('dialog', { name: heading, exact: true })
  await expect(sheet).toBeVisible()
  let last = ''
  await expect
    .poll(async () => {
      const now = JSON.stringify(await box(sheet))
      const still = now === last
      last = now
      return still
    })
    .toBe(true)
  return sheet
}

async function expectCapped(page: Page, heading: string, screen: number, note = heading) {
  const sheet = await openSheet(page, heading)
  const at = await box(sheet)
  const wide = Math.min(screen, SHEET_PX)
  expect(Math.round(at.width), note).toBe(wide)
  expect(Math.round(at.x), note).toBe(Math.round((screen - wide) / 2))
  // The card's edge runs down its sides only where the screen is wider.
  const sides = await sheet.evaluate((el) => {
    const style = getComputedStyle(el)
    return [style.borderLeftWidth, style.borderRightWidth]
  })
  expect(sides, note).toEqual(screen > SHEET_PX ? ['1px', '1px'] : ['0px', '0px'])
  return sheet
}

// Done, and the sheet is gone.
async function done(page: Page, sheet: Locator, heading: string) {
  await sheet.getByRole('button', { name: 'Done' }).tap()
  await expect(page.getByRole('dialog', { name: heading, exact: true })).toHaveCount(0)
}

for (const { name, width, height, rows } of [
  { name: 'a phone held sideways', width: 960, height: 386, rows: 480 },
  { name: 'a shorter phone held sideways', width: 844, height: 390, rows: 448 },
  { name: 'an upright tablet', width: 820, height: 1180, rows: 448 },
  { name: 'a smaller upright tablet', width: 768, height: 1024, rows: 448 },
]) {
  test.describe(`on ${name}, ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('the rows stop short of the map and the controls button is whole', async ({ page }) => {
      await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=${RING}`)
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      const bar = await box(page.getByRole('combobox', { name: 'Search for a place' }).locator('..'))
      expect({ x: bar.x, width: bar.width }).toEqual({ x: INSET_PX, width: rows })

      // At its one width, with its window and its model uncut.
      const lead = page.getByRole('button', { name: /^Open controls/ })
      expect((await box(lead)).width).toBe(228)
      // Counted over the boxes that clip: on a 360px phone, where the button
      // is 128px, two of its three are cut.
      const cut = await lead.evaluate(
        (el) =>
          [el, ...el.querySelectorAll('*')].filter(
            (part) => getComputedStyle(part).overflowX !== 'visible' && part.scrollWidth > part.clientWidth + 1,
          ).length,
      )
      expect(cut).toBe(0)

      // Analyze ends on the bar's edge, and the 6px between Layers and it is
      // centred on the bar's rule, at the button's right edge (record 0452).
      const split = page.locator('[data-tour="analyze"]').locator('..')
      const run = await box(split)
      expect(Math.abs(run.x + run.width - (bar.x + bar.width))).toBeLessThanOrEqual(0.5)
      const layers = await box(page.getByRole('button', { name: 'Layers', exact: true }))
      const legend = await box(page.getByRole('button', { name: 'Legend', exact: true }))
      expect(legend.x).toBe(INSET_PX)
      expect(run.x - (layers.x + layers.width)).toBeCloseTo(6, 0)
      const leadBox = await box(lead)
      expect((layers.x + layers.width + run.x) / 2).toBeCloseTo(leadBox.x + leadBox.width + 0.5, 0)
      // The map past the rows is the map's to press.
      const free = await page.evaluate(
        ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.maplibregl-canvas-container'),
        { x: Math.round(bar.x + bar.width + (width - bar.x - bar.width) / 2), y: Math.round(bar.y + bar.height / 2) },
      )
      expect(free).toBe(true)
    })

    test('every sheet stops at 480px, centred, and the results keep the whole width', async ({ page }) => {
      await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&wildfires=1`)
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()

      await page.getByRole('button', { name: /^Open controls/ }).tap()
      for (const tab of ['Destinations', 'Forecast', 'Metrics']) {
        await page.getByRole('tab', { name: tab }).tap()
        await expectCapped(page, 'Controls', width, `Controls, ${tab}`)
      }
      // Shut, the Controls sheet stays mounted and takes no press.
      const controls = page.getByRole('dialog', { name: 'Controls', includeHidden: true })
      await controls.getByRole('button', { name: 'Done' }).tap()
      await expect(controls).toHaveAttribute('inert', '')

      for (const chip of ['Legend', 'Layers']) {
        await page.getByRole('button', { name: chip, exact: true }).tap()
        await done(page, await expectCapped(page, chip, width), chip)
      }

      // The Messages sheet, which the greyed Analyze opens. Forced, since
      // Playwright reads `aria-disabled` as disabled.
      await page.locator('[data-tour="analyze"]').tap({ force: true })
      await done(page, await expectCapped(page, 'Messages', width), 'Messages')

      // A report: the results span the screen, and their two menus are sheets.
      await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=${RING}`)
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      await page.locator('[data-tour="analyze"]').tap()
      await expectRanked(page)
      const results = await box(page.locator('[data-tour="results"]'))
      expect({ x: results.x, width: results.width }).toEqual({ x: 0, width })
      for (const [menu, heading] of [
        ['Choose which columns to display', 'Columns'],
        ['Models', 'Models'],
      ]) {
        await page.getByRole('button', { name: menu, exact: true }).tap()
        await done(page, await expectCapped(page, heading, width), heading)
      }
    })

    test('turning the screen keeps the report, the view and the open sheet', async ({ page }) => {
      await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=${RING}&wildfires=1`)
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      await page.locator('[data-tour="analyze"]').tap()
      await expectRanked(page)
      const chart = page.getByRole('button', { name: 'Show chart only' })
      await chart.tap()
      await expect(chart).toHaveAttribute('aria-pressed', 'true')
      const legend = page.getByRole('button', { name: 'Legend', exact: true })
      await legend.tap()
      await expectCapped(page, 'Legend', width)

      // Turned: under 1024px wide it is still a phone's sheet, as wide as the
      // screen allows; from 1024px it is a desk's menu under its button.
      await page.setViewportSize({ width: height, height: width })
      await expect(chart).toHaveAttribute('aria-pressed', 'true')
      await expect(legend).toHaveAttribute('aria-expanded', 'true')
      await expect(page.locator('[data-tour="chart"]').first()).toBeVisible()
      if (height < 1024) await expectCapped(page, 'Legend', height, 'Legend, turned')

      // And back.
      await page.setViewportSize({ width, height })
      await expect(chart).toHaveAttribute('aria-pressed', 'true')
      await expectCapped(page, 'Legend', width, 'Legend, turned back')
      await page.getByRole('button', { name: 'Show table only' }).tap()
      await expectRanked(page)
    })
  })
}
