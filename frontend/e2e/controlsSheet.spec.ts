import { test, expect, resultRows, DESTINATION_NAMES } from './fixtures'
import type { Page } from '@playwright/test'

// On a phone the Controls sheet opens the way Legend and Layers do (TJ,
// 2026-10-21; record 0207): a modal sheet over the dimmed map that pushes
// nothing. The scale, the (i) and the map's buttons stand where they stood,
// under the dim and out of reach. The search bar and Analyze stand over it
// (record 0448), so a run and its messages take one press from inside the
// controls. The Layers sheet dims Analyze with the rest.

const RING = '/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55'

// The cue's sentence, in the live region, and its label, in the list.
const CUE = 'A new destination type requires a new analysis.'
const CUE_LABEL = 'Destination types'

// Where each piece of the foot stands.
async function geometry(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element | null) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }
    }
    const fab = document.querySelector('[data-tour="analyze"]')
    // What a finger lands on at the middle of each.
    const topAt = (el: Element | null) => {
      const r = el?.getBoundingClientRect()
      return r ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null
    }
    const hit = (el: Element | null) => {
      if (!el) return null
      const top = topAt(el)
      return top ? el.contains(top) : false
    }
    // What stands over the button's middle: a sheet's card, or the dim.
    const over = topAt(fab)
    const fabUnder = !over || fab?.contains(over) ? null : over.closest('[role="dialog"]') ? 'card' : 'dim'
    // The split ends the chip row, and grows to the right when its count
    // half arrives, so it is placed by its left, top and bottom.
    const shell = box(fab?.parentElement ?? null)
    return {
      fab: shell && { top: shell.top, bottom: shell.bottom, left: shell.left },
      scale: box(document.querySelector('.maplibregl-ctrl-scale')),
      info: box(document.querySelector('.maplibregl-ctrl-attrib-button')),
      fabTakesPress: hit(fab),
      fabUnder,
    }
  })
}

for (const [width, height] of [
  [360, 740],
  [390, 844],
] as const) {
  test.describe(`at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true })

    test('the Controls sheet opens over the dim, moves nothing under it, and leaves Analyze and its count in reach', async ({ page }) => {
      await page.goto(RING)
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click()
      await expect(resultRows(page)).toHaveCount(DESTINATION_NAMES.length)
      const fab = page.locator('[data-tour="analyze"]')
      await expect(fab).toBeVisible()
      const shut = await geometry(page)
      const countHalf = page.getByRole('button', { name: /^\d+ messages?$/ })
      const before = (await countHalf.count()) === 0 ? 0 : Number((await countHalf.getAttribute('aria-label'))!.split(' ')[0])

      await page.getByRole('button', { name: /^Open controls/ }).tap()
      // Hidden ones included, so the same locator finds it shut and inert.
      const sheet = page.getByRole('dialog', { name: 'Controls', includeHidden: true })
      await expect(sheet).toHaveAttribute('aria-modal', 'true')
      await expect(sheet).not.toHaveAttribute('inert')
      // Once the slide has landed: its top where its share of the map puts it,
      // or lower where the map has room over the height Metrics needs
      // (record 0454).
      await expect.poll(async () => Math.round((await sheet.boundingBox())!.y)).toBe(Math.max(160, height - 672))

      // A cue arriving while a control changes joins the live region at once
      // and the count, with no list open and nothing on the sheet.
      await sheet.getByRole('checkbox', { name: 'Lakes', exact: true }).check()
      await expect(page.locator('[role="status"]', { hasText: CUE })).toHaveCount(1)
      await expect(page.getByRole('dialog', { name: 'Messages' })).toHaveCount(0)
      await expect(countHalf).toHaveAttribute('aria-label', `${before + 1} message${before + 1 === 1 ? '' : 's'}`)
      const open = await geometry(page)
      console.log(`controls sheet ${width}x${height}: ${JSON.stringify({ shut, open, before })}`)

      // Nothing under the sheet moved.
      expect(open.fab).toEqual(shut.fab)
      expect(open.scale).toEqual(shut.scale)
      expect(open.info).toEqual(shut.info)
      // Analyze takes a press over the dim, and the chips beside it do not:
      // a finger on Layers lands on the dim.
      expect(open.fabTakesPress).toBe(true)
      await expect(fab).toBeEnabled()
      const onLayers = await page.getByRole('button', { name: 'Layers', exact: true, includeHidden: true }).evaluate((el) => {
        const r = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      })
      expect(onLayers).toBe(false)

      // A tap on the count opens the messages over the controls, holding the
      // cue under its label, and Done gives the controls back.
      await countHalf.tap()
      const messages = page.getByRole('dialog', { name: 'Messages' })
      await expect(messages).toBeVisible()
      await expect(messages.getByText(CUE_LABEL)).toBeVisible()
      await messages.getByRole('button', { name: 'Done' }).tap()
      await expect(messages).toHaveCount(0)
      await expect(sheet).not.toHaveAttribute('inert')

      // A press on the dim closes the sheet, as Done does: on the strip of
      // map between the rows and the sheet.
      await page.touchscreen.tap(width / 2, 150)
      await expect(sheet).toHaveAttribute('inert', '')

      // With the sheet up again, one press runs what it says, and the run
      // shuts it.
      await page.getByRole('button', { name: /^Open controls/ }).tap()
      await expect(sheet).not.toHaveAttribute('inert')
      await fab.tap()
      await expect(sheet).toHaveAttribute('inert', '')
      await expect(page.locator('[role="status"]', { hasText: CUE })).toHaveCount(0)
    })

    // The search field is in reach over the sheet too, and takes the sheet
    // down as it takes the keyboard: its list would hang over it.
    test('the search field shuts the Controls sheet as it takes the keyboard', async ({ page }) => {
      await page.goto(RING)
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      await page.getByRole('button', { name: /^Open controls/ }).tap()
      const sheet = page.getByRole('dialog', { name: 'Controls', includeHidden: true })
      await expect(sheet).not.toHaveAttribute('inert')
      const field = page.getByRole('combobox', { name: 'Search for a place', includeHidden: true })
      const at = (await field.boundingBox())!
      await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2)
      await expect(sheet).toHaveAttribute('inert', '')
      await expect(field).toBeFocused()
    })

    // A menu sheet follows the same rule (TJ, 2026-10-21): the button stays
    // mounted where it stood, under the dim, and Done gives it back.
    test('the Layers sheet opens over the button, the scale and the (i), and moves none of them', async ({ page }) => {
      await page.goto(RING)
      await expect(page.locator('.maplibregl-canvas')).toBeVisible()
      await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click()
      await expect(resultRows(page)).toHaveCount(DESTINATION_NAMES.length)
      const fab = page.locator('[data-tour="analyze"]')
      await expect(fab).toBeVisible()
      const shut = await geometry(page)
      expect(shut.fabTakesPress).toBe(true)

      await page.getByRole('button', { name: 'Layers', exact: true }).tap()
      const sheet = page.getByRole('dialog', { name: 'Layers' })
      await expect(sheet).toBeVisible()
      // Once the card has landed, so the probe reads where it rests.
      await expect
        .poll(async () => {
          const card = (await sheet.boundingBox())!
          return Math.round(card.y + card.height)
        })
        .toBe(height)
      const open = await geometry(page)
      const sheetTop = Math.round((await sheet.boundingBox())!.y)
      console.log(`layers sheet ${width}x${height}: ${JSON.stringify({ shut, open, sheetTop })}`)

      // Nothing under the sheet moved, and the button is the one it was.
      await expect(fab).toHaveCount(1)
      expect(open.fab).toEqual(shut.fab)
      expect(open.scale).toEqual(shut.scale)
      expect(open.info).toEqual(shut.info)
      await expect(fab).not.toHaveAttribute('inert')
      await expect(fab).toBeEnabled()
      // A finger at its middle lands on the sheet or its dim.
      expect(open.fabTakesPress).toBe(false)
      expect(open.fabUnder).not.toBeNull()

      // Done gives it back, where it stood.
      await sheet.getByRole('button', { name: 'Done' }).tap()
      await expect(sheet).toHaveCount(0)
      const back = await geometry(page)
      expect(back.fab).toEqual(shut.fab)
      expect(back.scale).toEqual(shut.scale)
      expect(back.info).toEqual(shut.info)
      expect(back.fabTakesPress).toBe(true)
    })
  })
}

// The sheet stops at the height its tallest tab needs (record 0454): on a
// map with room over it, Metrics stands whole, with no more than a few
// pixels under its last row.
test.describe('on a tall phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the Controls sheet is as tall as the Metrics tab, and no taller', async ({ page }) => {
    await page.goto(RING)
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await page.getByRole('button', { name: /^Open controls/ }).tap()
    await page.getByRole('tab', { name: 'Metrics' }).tap()
    const panel = page.getByRole('tabpanel', { name: 'Metrics' })
    await expect(panel).toBeVisible()
    const fit = await panel.evaluate((el) => {
      const kids = [...el.children]
      const top = kids[0].getBoundingClientRect().top
      const bottom = kids[kids.length - 1].getBoundingClientRect().bottom
      const pad = parseFloat(getComputedStyle(el).paddingTop) + parseFloat(getComputedStyle(el).paddingBottom)
      return { room: el.clientHeight, needs: Math.round(bottom - top + pad), scrolls: el.scrollHeight > el.clientHeight }
    })
    console.log(`metrics tab at 390x844: ${JSON.stringify(fit)}`)
    expect(fit.scrolls).toBe(false)
    expect(fit.room - fit.needs).toBeLessThanOrEqual(4)
  })
})
