import { test, expect, drawRing, expectRanked, message, resultRows, DESTINATION_NAMES, openControls, openSection } from './fixtures'
import type { Locator, Page } from '@playwright/test'

// Analyze and the message count are one split on the map (record 0377): the
// count half wears the worst message's mark and opens the one list that holds
// them, a card under the split at a desk and a sheet headed Messages on a
// phone. A blocker greys the run half and leaves it live, so a press on it
// opens the list, and the mark reads red (record 0210). A change since the
// last analysis lists under its short label, its sentence kept for the live
// region. Measured on the live page, since jsdom lays nothing out.

const RING = '/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55'
const CUE = 'Destination types'
const NO_DESTINATION = 'Provide at least one destination to analyze.'

const countHalf = (page: Page) => page.getByRole('button', { name: /^\d+ messages?$/ })
const count = async (page: Page) =>
  (await countHalf(page).count()) === 0 ? 0 : Number((await countHalf(page).getAttribute('aria-label'))!.split(' ')[0])
const list = (page: Page) => page.getByRole('group', { name: 'Messages' })

// A message's row is its line of text and its padding, × or not, so a box
// with an × stands as tall as one without (the maintainer, 2026-10-21 on PR
// #789): the × overhangs its row rather than growing it. Read off the live
// page, from the text's own box and the row's computed padding.
async function expectRowFitsItsLine(text: Locator) {
  const m = await text.evaluate((span) => {
    const row = span.parentElement!
    const style = getComputedStyle(row)
    return {
      row: row.getBoundingClientRect().height,
      line: span.getBoundingClientRect().height,
      padding: parseFloat(style.paddingTop) + parseFloat(style.paddingBottom),
    }
  })
  expect(m.row).toBeCloseTo(m.line + m.padding, 1)
}

test.describe('at a desk', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a blocker greys Analyze, reads red on the count, and opens the list from either half', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    const analyze = page.getByRole('button', { name: 'Analyze', exact: true })
    // Nothing to analyze: greyed, not disabled, with the reason in the
    // count and nowhere in the panel but the live region's copy.
    // Playwright reads `aria-disabled` as disabled, so the press below is
    // forced, which is what a reader's finger does.
    await expect(analyze).toHaveAttribute('aria-disabled', 'true')
    await expect(analyze).not.toHaveAttribute('disabled')
    await expect(page.getByText(NO_DESTINATION)).toHaveCount(1)
    await expect(message(page, NO_DESTINATION)).toHaveCount(1)
    expect(await count(page)).toBeGreaterThanOrEqual(1)
    // Red, whatever else the list holds: a blocker is an error. The danger
    // ink is read off a probe, so the check follows the theme's token.
    const danger = await page.evaluate(() => {
      const probe = document.createElement('span')
      probe.className = 'text-danger'
      document.body.append(probe)
      const ink = getComputedStyle(probe).color
      probe.remove()
      return ink
    })
    expect(await countHalf(page).locator('svg').first().evaluate((el) => getComputedStyle(el).color)).toBe(danger)
    await expect(list(page)).toHaveCount(0)

    // A press on the greyed button opens the list under the split, at least
    // the split's width.
    await analyze.click({ force: true })
    await expect(list(page)).toBeVisible()
    await expect(list(page).getByText(NO_DESTINATION)).toBeVisible()
    // The blocker has no ×; a dismissable line would.
    const row = list(page).getByText(NO_DESTINATION).locator('..')
    await expect(row.getByRole('button', { name: 'Dismiss notice' })).toHaveCount(0)
    await expectRowFitsItsLine(list(page).getByText(NO_DESTINATION))
    const card = (await list(page).locator('..').boundingBox())!
    const button = (await analyze.locator('..').boundingBox())!
    expect(card.width).toBeGreaterThanOrEqual(button.width - 0.5)
    expect(card.y).toBeGreaterThan(button.y + button.height - 0.5)
    console.log(`desk list: ${JSON.stringify({ card, button })}`)
    // Escape closes it and the count half says so.
    await page.keyboard.press('Escape')
    await expect(list(page)).toHaveCount(0)
    await expect(countHalf(page)).toHaveAttribute('aria-expanded', 'false')
    await countHalf(page).click()
    await expect(list(page)).toBeVisible()
    await expect(countHalf(page)).toHaveAttribute('aria-expanded', 'true')
    await countHalf(page).click()
    await expect(list(page)).toHaveCount(0)

    // A ring and a type clear the blocker: the button is live and the line
    // is gone from the live region.
    await drawRing(page)
    await page.getByRole('checkbox', { name: 'Peaks', exact: true }).check()
    await expect(analyze).not.toHaveAttribute('aria-disabled')
    await expect(page.getByText(NO_DESTINATION)).toHaveCount(0)
  })

  test('a change after a report joins the count, lists under its label, and its × takes it away', async ({ page }) => {
    await page.goto(RING)
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    const analyze = page.getByRole('button', { name: 'Analyze', exact: true })
    await analyze.click()
    await expectRanked(page)
    // The report shut the panel (record 0356), and the kinds are its.
    await openControls(page)
    const before = await count(page)
    await openSection(page, 'Destinations')
    await page.getByRole('checkbox', { name: 'Lakes', exact: true }).check()
    await expect(countHalf(page)).toHaveAttribute('aria-label', `${before + 1} message${before + 1 === 1 ? '' : 's'}`)
    await countHalf(page).click()
    await expect(list(page).getByText(CUE)).toBeVisible()
    await expectRowFitsItsLine(list(page).getByText(CUE))
    await list(page).getByText(CUE).locator('..').getByRole('button', { name: 'Dismiss notice' }).click()
    await expect(list(page).getByText(CUE)).toHaveCount(0)
    if (before === 0) {
      // The list goes with its last message.
      await expect(list(page)).toHaveCount(0)
      await expect(countHalf(page)).toHaveCount(0)
    } else {
      await expect(countHalf(page)).toHaveAttribute('aria-label', `${before} message${before === 1 ? '' : 's'}`)
    }
  })
})

for (const [width, height] of [
  [360, 740],
  [390, 844],
] as const) {
  test.describe(`on a phone at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('the count rides the map\'s Analyze and opens the messages as a sheet', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      const fab = page.locator('[data-tour="analyze"]')
      await expect(fab).toHaveAttribute('aria-disabled', 'true')
      // The count half stands beside the run half, inside the same shell.
      const b = (await countHalf(page).boundingBox())!
      const f = (await fab.boundingBox())!
      console.log(`phone split ${width}x${height}: ${JSON.stringify({ count: b, run: f })}`)
      expect(b.x).toBeGreaterThanOrEqual(f.x + f.width - 0.5)
      expect(Math.abs(b.y - f.y)).toBeLessThan(1)
      expect(b.x + b.width).toBeLessThanOrEqual(width - 16 + 0.5)
      // A press on the greyed button opens the sheet, headed Messages, with
      // the blocker and no × on it; Done closes it. Forced, since Playwright
      // reads `aria-disabled` as disabled.
      await expect(fab).not.toHaveAttribute('disabled')
      await fab.tap({ force: true })
      const sheet = page.getByRole('dialog', { name: 'Messages' })
      await expect(sheet).toBeVisible()
      await expect(sheet.getByText(NO_DESTINATION)).toBeVisible()
      await expect(sheet.getByRole('button', { name: 'Dismiss notice' })).toHaveCount(0)
      await expectRowFitsItsLine(sheet.getByText(NO_DESTINATION))
      await sheet.getByRole('button', { name: 'Done' }).tap()
      await expect(sheet).toHaveCount(0)
      // And the count half itself.
      await countHalf(page).tap()
      await expect(sheet).toBeVisible()
      await page.touchscreen.tap(width / 2, 30)
      await expect(sheet).toHaveCount(0)
    })

    test('a dismissed change leaves the sheet and the count', async ({ page }) => {
      await page.goto(RING)
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click()
      await expect(resultRows(page)).toHaveCount(DESTINATION_NAMES.length)
      const before = await count(page)
      await page.getByRole('button', { name: /^Open controls/ }).tap()
      const controls = page.getByRole('dialog', { name: 'Controls' })
      await controls.getByRole('checkbox', { name: 'Lakes', exact: true }).check()
      await controls.getByRole('button', { name: 'Done' }).tap()
      await expect(countHalf(page)).toHaveAttribute('aria-label', `${before + 1} message${before + 1 === 1 ? '' : 's'}`)
      await countHalf(page).tap()
      const sheet = page.getByRole('dialog', { name: 'Messages' })
      await expect(sheet.getByText(CUE)).toBeVisible()
      // As tall as a blocker's row, and a finger's target: 32 square, the
      // height every finger's control draws (record 0223), drawn around the
      // 12px glyph by the dismiss role's press area.
      await expectRowFitsItsLine(sheet.getByText(CUE))
      const dismiss = sheet.getByText(CUE).locator('..').getByRole('button', { name: 'Dismiss notice' })
      const target = await dismiss.evaluate((el) => {
        const press = getComputedStyle(el, '::before')
        return { width: parseFloat(press.width), height: parseFloat(press.height) }
      })
      expect(target.width).toBeGreaterThanOrEqual(32)
      expect(target.height).toBeGreaterThanOrEqual(32)
      await dismiss.tap()
      await expect(sheet.getByText(CUE)).toHaveCount(0)
      if (before === 0) {
        await expect(sheet).toHaveCount(0)
        await expect(countHalf(page)).toHaveCount(0)
      }
    })
  })
}
