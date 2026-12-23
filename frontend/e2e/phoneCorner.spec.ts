import { test, expect, expectRanked } from './fixtures'
import type { Page } from '@playwright/test'

// The foot of a phone's map (record 0448): the credits' (i) at its left, the
// scale 8px after it, so a zoom that changes the scale's length moves neither,
// and the map's own buttons at its right with their foot on the same line,
// 12px over the results, the map's inset at every edge (record 0452). The (i) opens a card in the two's place (record
// 0432): the app's name and one credit a line.

async function corner(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element) => el.getBoundingClientRect().toJSON() as DOMRect
    const at = (selector: string) => box(document.querySelector(selector)!)
    return {
      map: at('.maplibregl-map'),
      results: at('[data-tour="results"]'),
      locate: at('.maplibregl-ctrl-geolocate'),
      scale: at('.maplibregl-ctrl-scale'),
      info: at('.maplibregl-ctrl-attrib-button'),
      card: at('.maplibregl-ctrl-attrib .credit-card'),
      lines: [...document.querySelectorAll('.maplibregl-ctrl-attrib a')].map((a) => ({ text: a.textContent, ...box(a) })),
    }
  })
}

for (const width of [360, 390, 430]) {
  test(`the (i), the scale and the map's buttons share a line, and the credits open as a card at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55')
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click()
    // Measured once the ranking has landed, so no pending row moves the
    // corner under the reading.
    await expectRanked(page)
    // Over a report the sheet rests at the full stop, over the scale and the
    // (i) (record 0490), so the corner is measured over a sheet the reader
    // has lowered. Let go at rest, so the release reads as no flick.
    const results = page.locator('[data-tour="results"]')
    const grip = (await page.locator('.cursor-ns-resize').last().boundingBox())!
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
    await page.mouse.down()
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2 + 350, { steps: 12 })
    await page.waitForTimeout(150)
    await page.mouse.up()
    await expect.poll(async () => (await results.boundingBox())!.y).toBeGreaterThan(400)

    const folded = await corner(page)
    test.info().annotations.push({ type: `corner ${width} px folded`, description: JSON.stringify(folded) })
    const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1)
    near(folded.info.left, folded.map.left + 12)
    near(folded.scale.left, folded.info.right + 8)
    near(folded.info.bottom, folded.results.top - 12)
    near(folded.scale.bottom, folded.info.bottom)
    near(folded.locate.bottom, folded.info.bottom)
    near(folded.locate.right, folded.map.right - 12)
    // Nothing of the credits shows until the (i) is pressed.
    await expect(page.getByRole('link', { name: 'MapLibre' })).toBeHidden()

    const info = page.locator('.maplibregl-ctrl-attrib-button')
    const shown = page.locator('.maplibregl-ctrl-attrib.maplibregl-compact-show')
    await info.click()
    await expect(shown).toHaveCount(1)
    const open = await corner(page)
    test.info().annotations.push({ type: `corner ${width} px open`, description: JSON.stringify(open) })
    // The card stands whole on the map 8px over the (i), clear of the
    // buttons, and the (i) and the scale stay where they were (record 0453).
    expect([open.info, open.scale]).toEqual([folded.info, folded.scale])
    near(open.card.left, open.map.left + 12)
    near(open.card.bottom, folded.info.top - 8)
    expect(open.card.top).toBeGreaterThan(open.map.top + 104)
    expect(open.card.right).toBeLessThanOrEqual(open.locate.left - 8)
    // One credit a line, a © only where its provider asks, in alphabetical
    // order with the © set aside, none cut by the card.
    expect(open.lines.map((l) => l.text)).toEqual([
      'MapLibre',
      '© Mapterhorn',
      'Open-Meteo.com',
      'OpenFreeMap',
      '© OpenMapTiles',
      '© OpenStreetMap contributors',
    ])
    for (const [n, line] of open.lines.entries()) {
      expect(line.left).toBeGreaterThanOrEqual(open.card.left)
      expect(line.right).toBeLessThanOrEqual(open.card.right)
      if (n > 0) expect(line.top).toBeGreaterThanOrEqual(open.lines[n - 1].bottom)
    }

    // A second press on the (i) folds it, a press anywhere else does, and
    // Escape does.
    await info.click()
    await expect(shown).toHaveCount(0)
    await info.click()
    await expect(shown).toHaveCount(1)
    await page.mouse.click(width / 2, 200)
    await expect(shown).toHaveCount(0)
    await info.click()
    await expect(shown).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(shown).toHaveCount(0)
    await expect(info).toBeFocused()
  })
}

// The (i)'s glyph is centred on its round button (TJ, 2026-10-14): the
// library's 24px drawing, whose circle is centred in it, placed on the
// button's whole box rather than at the top left of the padding box the 1px
// border shrinks. Read off the computed background, since the glyph is one:
// what this proves is that map.css's placement wins the cascade in a browser,
// not where the drawn pixels land.
for (const width of [360, 390]) {
  test(`the (i) button's background is placed on its border box, centred, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    await expect(page.locator('.maplibregl-ctrl-attrib-button')).toBeVisible()
    const at = await page.evaluate(() => {
      const b = document.querySelector('.maplibregl-ctrl-attrib-button')!
      const r = b.getBoundingClientRect()
      const cs = getComputedStyle(b)
      const border = parseFloat(cs.borderTopWidth)
      const origin = cs.backgroundOrigin === 'border-box' ? { x: r.left, y: r.top, w: r.width, h: r.height } : { x: r.left + border, y: r.top + border, w: r.width - 2 * border, h: r.height - 2 * border }
      const [px, py] = cs.backgroundPosition.split(' ').map((v) => parseFloat(v) / 100)
      // The drawing is 24px square with its circle at the middle.
      const glyph = { x: origin.x + (origin.w - 24) * px + 12, y: origin.y + (origin.h - 24) * py + 12 }
      return { button: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, glyph, repeat: cs.backgroundRepeat }
    })
    test.info().annotations.push({ type: `info glyph ${width} px`, description: JSON.stringify(at) })
    expect(at.glyph.x).toBeCloseTo(at.button.x, 1)
    expect(at.glyph.y).toBeCloseTo(at.button.y, 1)
    expect(at.repeat).toBe('no-repeat')
  })
}
