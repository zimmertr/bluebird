import { test, expect, expectRanked, DESTINATION_NAMES, isoDay, openControls, openSection } from './fixtures'
import type { Locator, Page } from '@playwright/test'

// Every menu at a desk is the one menu (#714, record 0201): a card 4px under
// its trigger, never joined to it, lined up with the trigger's left edge or,
// where that runs off the panel or the window, its right edge, and never
// narrower than the trigger. The trigger is lit while its menu is out.
// Measured on the live page, since jsdom lays nothing out.

test.use({ viewport: { width: 1440, height: 900 } })

interface Rect {
  left: number
  top: number
  right: number
  bottom: number
  width: number
}

// A card slides 4px in as it opens (`MOTION.menu`), so it is measured once
// its entrance has finished, where it stands.
async function rect(locator: Locator): Promise<Rect> {
  await locator.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  const b = await locator.boundingBox()
  expect(b).not.toBeNull()
  return { left: b!.x, top: b!.y, right: b!.x + b!.width, bottom: b!.y + b!.height, width: b!.width }
}

const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(0.5)

// The card every portalled menu stands on, which says which side it opened to.
const card = (page: Page) => page.locator('body > [data-side]')

// A menu's place against its trigger: 6px off whichever side it opened on, and
// one of the trigger's two edges shared.
async function standsOff(trigger: Rect, menu: Rect, side: string | null) {
  if (side === 'above') near(trigger.top - menu.bottom, 6)
  else near(menu.top - trigger.bottom, 6)
  expect(menu.width).toBeGreaterThanOrEqual(trigger.width - 0.5)
  const left = Math.abs(menu.left - trigger.left) <= 0.5
  const right = Math.abs(menu.right - trigger.right) <= 0.5
  expect(left || right).toBe(true)
  return left ? 'left' : 'right'
}

const fillOf = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).backgroundColor)
const edgeOf = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).borderTopColor)

async function analyzed(page: Page, query = '') {
  await page.goto(`/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55${query}`)
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Analyze' }).click()
  // A row is removed and the results bar measured, so not before the
  // ranking lands.
  await expectRanked(page)
  // The report shut the panel (record 0356), and half of these menus are its.
  await openControls(page)
}

test('the Layers chip and the results bar open their menus under themselves, lit', async ({ page }) => {
  await analyzed(page)

  const layers = page.getByRole('button', { name: 'Layers', exact: true })
  const shutFill = await fillOf(layers)
  await layers.click()
  await expect(layers).toHaveAttribute('aria-expanded', 'true')
  const layersMenu = page.locator('[data-tour="layers-menu"]')
  const chip = await rect(layers)
  expect(await standsOff(chip, await rect(layersMenu), 'below')).toBe('left')
  await expect.poll(() => fillOf(layers)).not.toBe(shutFill)
  const litFill = await fillOf(layers)
  await layers.click()
  await expect(layers).toHaveAttribute('aria-expanded', 'false')

  // The bar's buttons: each card under its own button rather than under the
  // group, and the button lit in the chip's own accent fill.
  for (const name of ['Choose which columns to display', 'Models']) {
    const button = page.getByRole('button', { name, exact: true })
    const rest = await fillOf(button)
    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    const menu = card(page)
    await expect(menu).toHaveCount(1)
    const at = await rect(button)
    const box = await rect(menu)
    const edge = await standsOff(at, box, await menu.getAttribute('data-side'))
    // Left-aligned unless that would run the card off the window.
    expect(edge).toBe(at.left + box.width <= 1440 - 8 + 0.5 ? 'left' : 'right')
    // Its rows' width, not the whole group's: the card is max-content.
    expect(await menu.evaluate((el) => el.style.width)).toBe('max-content')
    await expect.poll(() => fillOf(button)).toBe(litFill)
    expect(litFill).not.toBe(rest)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(button).toHaveAttribute('aria-expanded', 'false')
  }

  // Removed opens the same way once a row is gone.
  await page.getByRole('button', { name: `Remove ${DESTINATION_NAMES[0]}` }).click()
  const removed = page.getByRole('button', { name: 'Removed (1)' })
  await removed.click()
  const box = await rect(card(page))
  await standsOff(await rect(removed), box, await card(page).getAttribute('data-side'))
})

test('the model list takes its row and lines up with the field\'s right edge', async ({ page }) => {
  await analyzed(page)
  await openSection(page, 'Forecast')
  const field = page.getByRole('button', { name: /^Forecast model:/ })
  const rest = await edgeOf(field)
  await field.click()
  const menu = card(page)
  await expect(menu.getByRole('listbox', { name: 'Forecast model' })).toBeVisible()
  const trigger = await rect(field)
  const box = await rect(menu)
  // The field stands on the panel's right edge, so its card runs back from
  // there across the Model row.
  expect(await standsOff(trigger, box, await menu.getAttribute('data-side'))).toBe('right')
  expect(box.width).toBeGreaterThan(trigger.width + 100)
  // A field keeps its accent edge while its menu is out, with the pointer
  // gone from it.
  await page.mouse.move(900, 450)
  await expect.poll(() => edgeOf(field)).not.toBe(rest)
})

test('the calendar stands 4px under its field at the field\'s width', async ({ page }) => {
  await analyzed(page, `&mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}`)
  await openSection(page, 'Forecast')
  const field = page.getByRole('button', { name: /^When\b/ })
  await field.click()
  await expect(page.getByRole('grid', { name: 'Forecast day' })).toBeVisible()
  const menu = card(page)
  const trigger = await rect(field)
  const box = await rect(menu)
  await standsOff(trigger, box, await menu.getAttribute('data-side'))
  near(box.left, trigger.left)
  near(box.width, trigger.width)
  await expect(field).toHaveAttribute('aria-expanded', 'true')
})

test('the chart metric and an aggregate pick from the one menu', async ({ page }) => {
  // A window of days, because a single hour has no aggregate to choose.
  await analyzed(page, `&mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}`)

  // The first panel is the ranked metric's and held (record 0461), so the
  // pick is a second panel's.
  await page.getByRole('button', { name: 'Add a panel' }).click()
  const metric = page.getByRole('button', { name: /^Metric 2 / })
  await metric.click()
  const list = page.getByRole('listbox', { name: 'Metric 2' })
  await expect(list).toBeVisible()
  const options = list.getByRole('option')
  const current = await list.getByRole('option', { selected: true }).textContent()
  const labels = await options.allTextContents()
  // The ranked metric is the first panel's and held, so not that one either.
  const other = labels.filter((l) => l !== current && l !== 'Bluebird score').at(-1)!
  const at = await rect(metric)
  await standsOff(at, await rect(card(page)), await card(page).getAttribute('data-side'))
  await list.getByRole('option', { name: other, exact: true }).click()
  await expect(list).toHaveCount(0)
  // The field's second span is the value it shows; the first names it.
  await expect(metric.locator('span').nth(1)).toHaveText(other)
  await expect(metric).toBeFocused()

  // The keyboard: the arrows open and walk the list, Enter picks, and the
  // keyboard is back on the field, with every section of the card open, so
  // the card scrolls to bring the field into view.
  await openSection(page, 'Metrics')
  const aggregate = page.getByRole('button', { name: /^Temperature aggregate / })
  const shown = aggregate.locator('span').nth(1)
  const before = (await shown.textContent())!
  await aggregate.focus()
  await page.keyboard.press('ArrowDown')
  const rows = page.getByRole('listbox', { name: 'Temperature aggregate' })
  await expect(rows).toBeVisible()
  await standsOff(await rect(aggregate), await rect(card(page)), await card(page).getAttribute('data-side'))
  const words = await rows.getByRole('option').allTextContents()
  // One step away from the current value, whichever way there is room.
  const here = words.indexOf(before)
  const last = here === words.length - 1
  await page.keyboard.press(last ? 'ArrowUp' : 'ArrowDown')
  await page.keyboard.press('Enter')
  await expect(rows).toHaveCount(0)
  await expect(shown).toHaveText(words[last ? here - 1 : here + 1])
  await expect(aggregate).toBeFocused()
})

// A three-digit Removed count wrapped the bar's button group at a desk,
// beside the docked panel at 1024, where the bar had 640px. The controls are
// a card over the map since #825 (record 0363), so the bar is the window's
// width and holds the count on its one line, the group at the line's right
// end, with the results right under the bar.
test.describe('a long Removed count at 1024', () => {
  test.use({ viewport: { width: 1024, height: 768 } })

  test('keeps the button group on the bar\'s one line, at the right end', async ({ page }) => {
    const ring = { cx: (-121.9 - 121.7 - 121.7) / 3, cy: (47.4 + 47.4 + 47.55) / 3 }
    const destinations = Array.from({ length: 105 }, (_, i) => ({
      name: `Peak ${5000 + i}`,
      type: 'peak',
      latitude: Number((ring.cy + (Math.floor(i / 12) - 4) * 0.003).toFixed(5)),
      longitude: Number((ring.cx + ((i % 12) - 6) * 0.003).toFixed(5)),
      elevation_ft: 4000 + i * 10,
      osm_id: `node/${2000 + i}`,
    }))
    await page.route('**/api/destinations', (r) =>
      r.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ destinations, total: destinations.length, total_found: null, truncated: false }),
      }),
    )
    const removed = destinations
      .slice(0, 100)
      .map((d) => `${d.longitude},${d.latitude}`)
      .join(';')
    await page.goto(`/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55&removed=${removed}`)
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await page.getByRole('button', { name: 'Analyze' }).click()
    const button = page.getByRole('button', { name: 'Removed (100)' })
    await expect(button).toBeVisible()
    // Beside the docked panel, which the report shut (record 0356): the bar
    // is only this narrow with the panel open.
    await openControls(page)

    const parts = await button.evaluate((el) => {
      const box = (e: Element) => e.getBoundingClientRect().toJSON() as DOMRect
      const group = el.parentElement!
      const row = group.parentElement!.parentElement!
      const bar = row.closest('[data-tour="results"]')!.firstElementChild!
      return {
        group: box(group),
        end: box(group.parentElement!),
        modes: box(row.firstElementChild!),
        row: box(row),
        bar: box(bar),
        under: box(bar.nextElementSibling!),
        map: document.querySelector('.maplibregl-canvas')!.getBoundingClientRect().toJSON() as DOMRect,
      }
    })
    // On the mode switch's line, the whole group, with every word.
    expect(Math.abs(parts.group.top - parts.modes.top)).toBeLessThanOrEqual(1)
    expect(parts.group.height).toBeCloseTo(parts.modes.height, 0)
    await expect(button.getByText('Removed (100)')).toBeVisible()
    // At the right end of the line, with the bar's collapse button after
    // it, which stands on this line once the bar is one line (896px).
    near(parts.end.right, parts.row.right)
    expect(parts.end.right - parts.group.right).toBeLessThanOrEqual(32)
    // The map ends where the bar starts, and the panels start where it ends.
    near(parts.map.bottom, parts.bar.top)
    near(parts.under.top, parts.bar.bottom)
  })
})

// The panel's two field menus on a phone are bottom sheets instead (record
// 0136), headed by their labels' words, with 44px days: no card is drawn
// under either field there.
// Every control that opens a menu is one component with one set of states
// (record 0252): read in the browser, so a state a class list cannot show,
// a field that lit its edge on the focus a closing menu hands back, fails
// here. Each trigger is hovered, then opened and closed with the pointer, the
// way the maintainer found the chart's metric and the model picker still lit
// beside a Columns button at rest. Under the pointer only the ink moves, and
// to one ink for all; open, one fill for all.
test('every trigger lights the one way while open and rests as it was after', async ({ page }) => {
  await analyzed(page, `&mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}`)
  await page.getByRole('button', { name: 'Show both chart and table' }).click()
  // The first panel is the ranked metric's and held (record 0461), so the
  // chart's trigger is a second panel's.
  await page.getByRole('button', { name: 'Add a panel' }).click()
  const away = () => page.mouse.move(1, 1)
  const look = (l: Locator) =>
    l.evaluate((el) => {
      const s = getComputedStyle(el)
      // A shape with no edge (a bar button) reports its ink as its border colour.
      const edge = parseFloat(s.borderTopWidth) > 0 ? s.borderTopColor : 'none'
      return { ink: s.color, fill: s.backgroundColor, edge }
    })
  // Each settles after its colour transition.
  const settled = async (l: Locator) => {
    await l.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    return look(l)
  }
  const pick = (name: string) => async () => {
    await page.getByRole('listbox', { name }).getByRole('option').last().click()
  }
  const triggers: [string, Locator, (() => Promise<void>) | null][] = [
    ['Legend', page.getByRole('button', { name: 'Legend', exact: true }), null],
    ['Layers', page.getByRole('button', { name: 'Layers', exact: true }), null],
    ['Columns', page.getByRole('button', { name: 'Choose which columns to display', exact: true }), null],
    ['Models', page.getByRole('button', { name: 'Models', exact: true }), null],
    ['model picker', page.getByRole('button', { name: /^Forecast model:/ }), null],
    ['calendar', page.getByRole('button', { name: /^When\b/ }), null],
    ['aggregate', page.getByRole('button', { name: /^Temperature aggregate / }), pick('Temperature aggregate')],
    ['chart metric', page.getByRole('button', { name: /^Metric 2 / }), pick('Metric 2')],
  ]
  const lit = new Set<string>()
  const lifted = new Set<string>()
  for (const [name, trigger, close] of triggers) {
    // A panel field stands in its section of the card, which a report
    // collapsed (record 0363).
    if (name === 'model picker' || name === 'calendar') await openSection(page, 'Forecast')
    if (name === 'aggregate') await openSection(page, 'Metrics')
    // The legend's card stands open on a desk until it is shut.
    if ((await trigger.getAttribute('aria-expanded')) === 'true') await trigger.click()
    await away()
    const rest = await settled(trigger)
    await trigger.hover()
    const hovered = await settled(trigger)
    lifted.add(hovered.ink)
    expect({ fill: hovered.fill, edge: hovered.edge }, name).toEqual({ fill: rest.fill, edge: rest.edge })
    await trigger.click()
    await expect(trigger, name).toHaveAttribute('aria-expanded', 'true')
    await away()
    const open = await settled(trigger)
    lit.add(`${open.ink} on ${open.fill}`)
    expect(open.fill, name).not.toBe(rest.fill)
    if (close) await close()
    else await trigger.click()
    await expect(trigger, name).toHaveAttribute('aria-expanded', 'false')
    await away()
    expect(await settled(trigger), name).toEqual(rest)
  }
  expect([...lit]).toHaveLength(1)
  expect([...lifted]).toHaveLength(1)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  // Record 0450: a menu inside the Controls sheet is a page of that sheet,
  // not a second sheet over it, and its title goes back to the tab.
  test('the model list opens as a page of the sheet, and the calendar stands in the tab', async ({ page }) => {
    await page.goto('/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55')
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await page.getByRole('button', { name: /^Open controls/ }).tap()
    await page.getByRole('tab', { name: 'Forecast' }).tap()

    const tab = page.getByRole('tab', { name: 'Forecast' })
    const sheetTop = async () => Math.round((await page.locator('[role="dialog"]').first().boundingBox())!.y)
    // Its share of the map binds on a screen this tall (record 0454).
    await expect.poll(sheetTop).toBe(194)
    await page.getByRole('button', { name: /^Forecast model:/ }).tap()
    const models = page.getByRole('dialog', { name: 'Model' })
    await expect(models.getByRole('listbox', { name: 'Forecast model' })).toBeVisible()
    await expect(card(page)).toHaveCount(0)
    // It takes the tabs' place, in a sheet that stays where it was.
    const over = await tab.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('[role="dialog"]')?.querySelector('h2')?.textContent
    })
    expect(over).toBe('Model')
    expect(await sheetTop()).toBe(194)
    await models.getByRole('button', { name: 'Model', exact: true }).tap()
    await expect(models).toHaveCount(0)
    await expect(tab).toHaveAttribute('aria-selected', 'true')

    // The month is there under Current, and a day pressed on it chooses
    // Dates (record 0429).
    const controls = page.getByRole('dialog', { name: 'Controls' })
    await expect(controls.getByRole('grid', { name: 'Forecast day' })).toBeVisible()
    const cell = controls.getByRole('gridcell', { name: isoDay(1) })
    // A finger's row height (record 0223).
    expect((await cell.boundingBox())!.height).toBeGreaterThanOrEqual(32)
    await cell.tap()
    await expect(controls.getByRole('button', { name: 'Dates' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await expect(card(page)).toHaveCount(0)
  })

  // The aggregates open the same way, headed by the field's name (record
  // 0252): a phone has no native select.
  test('an aggregate opens as a page of the sheet too', async ({ page }) => {
    await page.goto(`/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55&mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}`)
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await expect(page.locator('select')).toHaveCount(0)
    await page.getByRole('button', { name: /^Open controls/ }).tap()
    await page.getByRole('tab', { name: 'Metrics' }).tap()
    const field = page.getByRole('button', { name: /^Temperature aggregate / })
    await field.tap()
    const sheet = page.getByRole('dialog', { name: 'Temperature aggregate' })
    await expect(sheet.getByRole('listbox', { name: 'Temperature aggregate' })).toBeVisible()
    await expect(card(page)).toHaveCount(0)
    await sheet.getByRole('option').last().tap()
    await expect(sheet).toHaveCount(0)
    await expect(field).toHaveAttribute('aria-expanded', 'false')
  })
})
