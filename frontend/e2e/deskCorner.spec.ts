import { test, expect, resultRows, DESTINATION_NAMES, openControls } from './fixtures'
import type { Page } from '@playwright/test'

// A desk's map corner (record 0174): the compass, the 3D button (#799), the
// locate button and the zoom pair in a column at the map's bottom right, 12px
// in from its edge and 6px apart, its foot level with the
// credits' (i) and the scale at the map's left (records 0445 and 0448). Measured on the live
// controls, since jsdom lays nothing out.

async function corner(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element | null | undefined) => {
      const r = el!.getBoundingClientRect()
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
    }
    const q = (selector: string) => document.querySelector(selector)
    const compass = q('.maplibregl-ctrl-compass') as HTMLButtonElement
    const column = compass.closest('[data-map-overlay]')!
    return {
      map: box(q('.maplibregl-map')),
      compass: box(compass),
      terrain: box(q('button[aria-label="3D terrain"]')),
      locate: box(q('.maplibregl-ctrl-geolocate')),
      zoomIn: box(q('.maplibregl-ctrl-zoom-in')),
      zoomOut: box(q('.maplibregl-ctrl-zoom-out')),
      info: box(q('.maplibregl-ctrl-attrib-button')),
      card: box(q('.maplibregl-ctrl-attrib .credit-card')),
      credits: [...document.querySelectorAll('.maplibregl-ctrl-attrib a')].map(box),
      scale: box(q('.maplibregl-ctrl-scale')),
      scaleLabel: q('.maplibregl-ctrl-scale')!.textContent,
      compassDisabled: compass.disabled,
      compassOpacity: getComputedStyle(compass).opacity,
      // The library's right corners hold nothing once the column has its
      // buttons; its bottom left keeps the scale and the credits.
      libraryCorners: ['top-right', 'bottom-left', 'bottom-right'].map((at) => q(`.maplibregl-ctrl-${at}`)!.childElementCount),
      // Every other surface a popup keeps clear of, which the column must not
      // stand on.
      others: [...document.querySelectorAll('[data-map-overlay]')].filter((el) => el !== column).map(box),
    }
  })
}

const overlaps = (a: { left: number; top: number; right: number; bottom: number }, b: typeof a) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

for (const [width, height, panel] of [
  [1440, 900, 'shut'],
  [1024, 768, 'open'],
] as const) {
  test(`a desk's map buttons stand at its bottom right at ${width} px, panel ${panel}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55')
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await page.getByRole('button', { name: 'Analyze' }).click()
    await expect(resultRows(page)).toHaveCount(DESTINATION_NAMES.length)
    if (panel === 'shut') {
      // The report shut the card (record 0356), which stands over the map
      // (record 0363), so the map has the whole row with it open or shut.
      await expect
        .poll(() => page.locator('.maplibregl-map').evaluate((el) => el.getBoundingClientRect().left))
        .toBe(0)
    } else {
      await openControls(page)
    }

    const at = await corner(page)
    test.info().annotations.push({ type: `desk corner ${width} px`, description: JSON.stringify(at) })
    const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(0.5)
    // The (i) in the map's bottom-left corner, 12px up, and the scale after
    // it, so a zoom that changes the scale's length leaves the (i) still.
    near(at.info.left, at.map.left + 12)
    near(at.scale.left, at.info.right + 8)
    near(at.scale.bottom, at.map.bottom - 12)
    near(at.scale.height, 22)
    expect(Math.abs(at.info.bottom - at.scale.bottom)).toBeLessThanOrEqual(1)
    for (const credit of at.credits) expect(credit.width).toBe(0)
    // The column: 32px buttons 12px in, 6px apart, the zoom pair joined, its
    // foot on the scale's.
    for (const button of [at.compass, at.terrain, at.locate, at.zoomIn, at.zoomOut]) {
      near(button.width, 32)
      near(button.right, at.map.right - 12)
    }
    near(at.terrain.top - at.compass.bottom, 6)
    near(at.locate.top - at.terrain.bottom, 6)
    near(at.zoomIn.top - at.locate.bottom, 6)
    near(at.zoomOut.top, at.zoomIn.bottom)
    near(at.zoomOut.bottom, at.scale.bottom)
    // North up: the compass is there, greyed.
    expect(at.compassDisabled).toBe(true)
    expect(at.compassOpacity).toBe('0.4')
    expect(at.libraryCorners).toEqual([0, 2, 0])
    for (const other of at.others) {
      expect(overlaps(other, { ...at.compass, bottom: at.zoomOut.bottom })).toBe(false)
    }

    // The (i) opens the credits as a card 8px over itself, one a line, and
    // leaves the (i) and the scale where they stand, so a second press on the
    // (i) folds it (record 0453). A press on the map folds it too and does
    // nothing else (record 0437).
    const shown = page.locator('.maplibregl-ctrl-attrib.maplibregl-compact-show')
    const info = page.locator('.maplibregl-ctrl-attrib-button')
    await info.click()
    await expect(shown).toHaveCount(1)
    const open = await corner(page)
    test.info().annotations.push({ type: `desk credits ${width} px`, description: JSON.stringify(open) })
    expect([open.info, open.scale]).toEqual([at.info, at.scale])
    near(open.card.left, at.info.left)
    near(open.card.bottom, at.info.top - 8)
    await info.click()
    await expect(shown).toHaveCount(0)
    await info.click()
    await expect(shown).toHaveCount(1)
    expect(open.credits).toHaveLength(6)
    for (const [n, credit] of open.credits.entries()) if (n > 0) near(credit.top - open.credits[n - 1].top, 26)
    await page.mouse.click(open.map.right - 120, open.map.top + open.map.height / 2)
    await expect(shown).toHaveCount(0)
    await expect(page.locator('.maplibregl-popup')).toHaveCount(0)

    await page.locator('.maplibregl-ctrl-zoom-in').click()
    await expect.poll(async () => (await corner(page)).scaleLabel).not.toBe(at.scaleLabel)
    expect((await corner(page)).info).toEqual(at.info)
  })
}

// A touch screen as wide as a desk keeps the corner and drops the zoom pair
// (record 0254): a pinch zooms, and the capsule's halves could not both take
// a 44px press.
test.describe('a touch screen at desk width', () => {
  test.use({ hasTouch: true, viewport: { width: 1180, height: 820 } })
  test('stands the corner without the zoom pair', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.map-corner .maplibregl-ctrl-geolocate')).toBeVisible()
    await expect(page.locator('.maplibregl-ctrl-zoom-in')).toBeHidden()
    await expect(page.locator('.maplibregl-ctrl-zoom-out')).toBeHidden()
  })
})

// A phone has no corner and no zoom pair (#696): a pinch zooms there.
test('a phone stands no zoom pair and no corner', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  await expect(page.locator('.maplibregl-ctrl-geolocate')).toBeVisible()
  await expect(page.locator('.maplibregl-ctrl-zoom-in')).toBeHidden()
  await expect(page.locator('.map-corner')).toHaveCount(0)
})
