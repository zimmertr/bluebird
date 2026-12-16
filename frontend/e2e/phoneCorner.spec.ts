import { test, expect, expectRanked } from './fixtures'
import type { Page } from '@playwright/test'

// A phone's scale and its credits' (i) stand on the Analyze button's row with
// their bottoms on the button's bottom edge (TJ, 2026-10-14). The (i) opens a
// card in their place (record 0432): the app's name and one credit a line,
// its bottom on that edge where the two fit side by side, and clear over the
// button where the map is too narrow.

async function corner(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element) => el.getBoundingClientRect().toJSON() as DOMRect
    const at = (selector: string) => box(document.querySelector(selector)!)
    // The split's shell, which is what the card keeps clear of.
    const fab = document.querySelector('[data-tour="analyze"]')!.parentElement!
    return {
      map: at('.maplibregl-map'),
      fab: box(fab),
      scale: at('.maplibregl-ctrl-scale'),
      info: at('.maplibregl-ctrl-attrib-button'),
      card: at('.maplibregl-ctrl-attrib'),
      lines: [...document.querySelectorAll('.maplibregl-ctrl-attrib a')].map((a) => ({ text: a.textContent, ...box(a) })),
    }
  })
}

for (const [width, place] of [
  [360, 'over'],
  [390, 'over'],
  [430, 'beside'],
] as const) {
  test(`the credits open as a card ${place} the Analyze button at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55')
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click()
    // Measured once the ranking has landed, so no pending row moves the
    // corner under the reading.
    await expectRanked(page)

    const folded = await corner(page)
    test.info().annotations.push({ type: `corner ${width} px folded`, description: JSON.stringify(folded) })
    expect(Math.abs(folded.scale.bottom - folded.fab.bottom)).toBeLessThanOrEqual(1)
    expect(Math.abs(folded.info.bottom - folded.fab.bottom)).toBeLessThanOrEqual(1)
    // Nothing of the credits shows until the (i) is pressed.
    await expect(page.getByRole('link', { name: '© MapLibre' })).toBeHidden()

    const info = page.locator('.maplibregl-ctrl-attrib-button')
    const shown = page.locator('.maplibregl-ctrl-attrib.maplibregl-compact-show')
    await info.click()
    await expect(shown).toHaveCount(1)
    const open = await corner(page)
    test.info().annotations.push({ type: `corner ${width} px open`, description: JSON.stringify(open) })
    // The scale and the (i) go, and the card stands whole on the map.
    expect([open.scale.width, open.info.width]).toEqual([0, 0])
    expect(open.card.left).toBeGreaterThanOrEqual(open.map.left)
    expect(open.card.top).toBeGreaterThan(open.map.top + 104)
    if (place === 'beside') {
      expect(Math.abs(open.card.bottom - open.fab.bottom)).toBeLessThanOrEqual(1)
      expect(open.card.right).toBeLessThanOrEqual(open.fab.left - 8)
    } else {
      expect(open.card.bottom).toBeLessThanOrEqual(open.fab.top - 8)
    }
    // One credit a line, each with its mark, and none cut by the card.
    expect(open.lines.map((l) => l.text).sort()).toEqual([
      '© MapLibre',
      '© Mapterhorn',
      '© Open-Meteo.com',
      '© OpenFreeMap',
      '© OpenMapTiles',
      '© OpenStreetMap contributors',
    ])
    for (const [n, line] of open.lines.entries()) {
      expect(line.left).toBeGreaterThanOrEqual(open.card.left)
      expect(line.right).toBeLessThanOrEqual(open.card.right)
      if (n > 0) expect(line.top).toBeGreaterThanOrEqual(open.lines[n - 1].bottom)
    }

    // A press anywhere else folds it, and Escape does.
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
