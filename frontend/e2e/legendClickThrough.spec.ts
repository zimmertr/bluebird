import { test, expect, openSection, playerOn, startArea } from './fixtures'
import type { Page } from '@playwright/test'

// At a desk the legend is a card under its chip (#714; record 0174), as tall
// as its sections and no taller, so the map under it is the map's: that is
// the map's left side, where a reader draws a ring. A phone holds its keys in
// the Legend sheet rather than on the map (#696; record 0136), so its case is
// the sheet's, and the chip row's own empty end.

interface Probe {
  cardHeight: number
  // What a click a little under the card would hit.
  hit: 'legend' | 'map' | 'other'
  x: number
  y: number
}

// Found through a section's label and the nearest scrolling ancestor, so the
// test follows the card rather than the classes it wears today.
async function probe(page: Page): Promise<Probe> {
  const label = page.getByText('Active wildfires').first()
  await expect(label).toBeVisible()
  return label.evaluate((el) => {
    let box = el.parentElement!
    while (getComputedStyle(box).overflowY !== 'auto') box = box.parentElement!
    const outer = box.getBoundingClientRect()
    const x = Math.round(outer.left + outer.width / 2)
    const y = Math.round(outer.bottom + 40)
    const at = document.elementFromPoint(x, y)
    const hit = at && box.contains(at) ? 'legend' : at?.closest('.maplibregl-map') ? 'map' : 'other'
    return { cardHeight: Math.round(outer.height), hit, x, y }
  })
}

// What stands a little under the card is the map: the topmost element at the
// point, which is where a click goes. A drawn ring no longer proves it, since
// the card steps aside for the draw bar while a ring is drawn (record 0455).
test('a click under the desk legend card reaches the map', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/?wildfires=1')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  // The controls card shut, so nothing but the map or the legend stands at
  // the point.
  const controls = page.getByRole('button', { name: /^Open controls/ })
  if ((await controls.getAttribute('aria-expanded')) === 'true') await controls.click()
  await expect.poll(async () => (await probe(page)).hit).toBe('map')
  const measured = await probe(page)
  testInfo.annotations.push({ type: 'probe', description: JSON.stringify(measured) })
  // A card that ran to the map's foot would leave no point under it at all.
  expect(measured.cardHeight).toBeLessThan(200)
})

// The card steps aside while a ring is drawn, the draw bar hanging where it
// does (record 0455), and comes back as the drawing ends.
test('the desk legend card steps aside for the draw bar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/?wildfires=1')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const key = page.getByText('Active wildfires').first()
  await expect(key).toBeVisible()
  await openSection(page, 'Destinations')
  await startArea(page)
  await expect(key).toBeHidden()
  const bar = page.getByRole('textbox', { name: 'Area name' }).locator('..')
  // As wide as Legend to Analyze, and no wider (TJ, 2026-12-16).
  const legend = (await page.getByRole('button', { name: 'Legend' }).boundingBox())!
  const analyze = (await page.locator('[data-tour="analyze-split"]').boundingBox())!
  const box = (await bar.boundingBox())!
  expect(Math.round(box.x)).toBe(Math.round(legend.x))
  expect(Math.round(box.x + box.width)).toBe(Math.round(analyze.x + analyze.width))
  // The map's one 6px gap under the chips, so its top meets the controls card's.
  const card = (await page.locator('aside').first().boundingBox())!
  expect(Math.round(box.y)).toBe(Math.round(legend.y + legend.height + 6))
  expect(Math.round(box.y)).toBe(Math.round(card.y))
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(key).toBeVisible()
})

// A phone's keys are in a sheet the Legend chip opens, and the map holds no
// legend box at all; the gap between the rows is the map's to press.
test('a phone keeps its keys in the Legend sheet, and the gap between the rows is the map\'s', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/?wildfires=1')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const legend = page.getByRole('button', { name: 'Legend', exact: true })
  await expect(legend).toBeEnabled()
  await expect(page.getByText('Active wildfires')).toHaveCount(0)

  // Analyze is the row's last member, after Legend and Layers (record 0448),
  // and the row ends inside the map's edge.
  const at = await page.locator('[data-tour="analyze"]').evaluate((run) => {
    const split = run.parentElement!.getBoundingClientRect()
    const x = Math.round(split.left + split.width / 2)
    // Half of the 12px over the row.
    const y = Math.round(split.top - 6)
    return { right: split.right, hit: !!document.elementFromPoint(x, y)?.closest('.maplibregl-canvas-container') }
  })
  expect(at.right).toBeLessThanOrEqual(360 - 12 + 0.5)
  expect(at.hit).toBe(true)

  await legend.click()
  const sheet = page.getByRole('dialog', { name: 'Legend' })
  await expect(sheet.getByText('Active wildfires')).toBeVisible()
  await expect(legend).toHaveAttribute('aria-expanded', 'true')
  // Nothing dims or covers the map over the sheet (record 0431), so a press
  // there is the map's and the legend stays open under it.
  const over = (await sheet.boundingBox())!.y
  const spot = { x: 180, y: Math.round((100 + over) / 2) }
  const hit = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.maplibregl-canvas-container'), spot)
  expect(hit).toBe(true)
  await page.mouse.click(spot.x, spot.y)
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(sheet).toHaveCount(0)
})

// Short enough that four keys outgrow the card even where it keeps the plain
// gap over the player (record 0261): at 1280 wide the map is past the line, so
// the player on for radar takes no height from the card.
test('the desk legend card scrolls when its sections outgrow the map', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 220 })
  await page.goto('/?wildfires=1&radar=1&smoke=1&snowdepth=1')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const label = page.getByText('Active wildfires').first()
  await expect(label).toBeVisible()
  const scroller = await label.evaluateHandle((el) => {
    let box = el.parentElement!
    while (getComputedStyle(box).overflowY !== 'auto') box = box.parentElement!
    return box
  })
  const sizes = await scroller.evaluate((box) => ({ scroll: box.scrollHeight, client: box.clientHeight }))
  expect(sizes.scroll).toBeGreaterThan(sizes.client)

  // The wheel over a section, which is where the pointer is when a reader
  // means to scroll the legends.
  const first = await label.boundingBox()
  await page.mouse.move(first!.x + first!.width / 2, first!.y + first!.height / 2)
  await page.mouse.wheel(0, 200)
  await expect.poll(() => scroller.evaluate((box) => (box as HTMLElement).scrollTop)).toBeGreaterThan(0)
})

// With the player on, the card stops above its band only where the centred
// bar reaches under it (record 0261). The controls card is open at both
// widths with Metrics open in it (record 0363), too tall for the legend to
// stand under, so the legend stands beside it, in the map's first row, and
// the bar reaches under it on a map narrower than 1635px.
for (const [width, side] of [
  [1720, 'wide'],
  [1280, 'narrow'],
] as const) {
  test(`the desk legend card clears the player only where the bar reaches under it, ${side} map`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 })
    await playerOn(page)
    await page.goto('/?wildfires=1&radar=1')
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Play the timeline' })).toBeVisible()
    await openSection(page, 'Metrics')
    const label = page.getByText('Active wildfires').first()
    await expect(label).toBeVisible()
    // Polled, because the chip row takes its side from a resize observer on
    // the card, which grows when Metrics opens, and the map's height settles
    // with the player: one read taken at once came out 478px off (PR 1048).
    const read = () =>
      label.evaluate((el) => {
        let box = el.parentElement!
        while (getComputedStyle(box).overflowY !== 'auto') box = box.parentElement!
        let map = box.parentElement!
        while (getComputedStyle(map).containerType !== 'size') map = map.parentElement!
        return { maxHeight: parseFloat(getComputedStyle(box).maxHeight), mapW: map.clientWidth, mapH: map.clientHeight }
      })
    // The chip row beside the card (44) and the gap under the chip (6), then
    // the plain gap (the 24px (i) with 12px under it and over it) or the player's band (116).
    const floor = side === 'wide' ? 48 : 116
    await expect
      .poll(async () => {
        const at = await read()
        return Math.abs(at.maxHeight - (at.mapH - 44 - 6 - floor))
      })
      .toBeLessThanOrEqual(0.5)
    const at = await read()
    test.info().annotations.push({ type: `legend cap ${width} px`, description: JSON.stringify(at) })
    if (side === 'wide') expect(at.mapW).toBeGreaterThanOrEqual(1623)
    else expect(at.mapW).toBeLessThan(1623)
  })
}
