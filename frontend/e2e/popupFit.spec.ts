import type { Page } from '@playwright/test'
import { test, expect } from './fixtures'

// The marker popup's grid at its widest, on the widths the card is sized for
// (TJ, 2026-10-08). The unit suites pin the arithmetic against numbers
// measured on macOS (`WIDEST_GRID_PX` in `popupChrome.ts`); this runs the
// built card, rewrites its numbers to the widest each column can print, and
// checks that no family's label wraps and the body never scrolls sideways.
//
// The row labels take the letter-spacing that brings `Precipitation (in/hr)`
// to the 115.52px it measured at the heads' 600 in Chrome on macOS (12px,
// measured 2026-11-04; 109.03px at 400), the widest a label has measured. The
// numbers take none: they are set in the app's bundled face with tabular
// figures (record 0360), which measures the same in this container as on a
// reader's machine, where the monospace they wore until then did not.

const MAC_WIDEST_LABEL = 'Precipitation (in/hr)'
const MAC_WIDEST_LABEL_PX = 115.52

// The widest number each column can print: a five-digit height in Min and
// Avg, the cloud deck's ceiling bound in Max, and a window total. A stormy
// window's snowfall can reach three digits of inches; a phone narrower than
// 400px holds two (`compactGrid`), and a three-digit one scrolls there, which
// TJ accepted for narrow phones.
const WIDEST = { min: '10,600', max: '≥30,000', avg: '10,600' }

async function openMarkerCard(page: Page) {
  await page.goto('/tutorial')
  const heading = page.locator('[data-tour-card]').getByRole('heading')
  await expect(heading).toHaveText('Destinations')
  // Markers is the last card: twelve before it at a desk, ten on a phone,
  // under the 1024px desk width, where the Panel layout and Pinned hours
  // cards are left out (#850).
  const before = (page.viewportSize()?.width ?? 1280) < 1024 ? 10 : 12
  for (let i = 0; i < before; i++) await page.keyboard.press('ArrowRight')
  await expect(heading).toHaveText('Markers')
  // The forecast folds once an analysis exists (record 0393): its grid is
  // what this measures, so it is opened first. Dispatched, because the
  // tutorial's spotlight stands over the map.
  const fold = page.locator('.maplibregl-popup:not([data-popup-leaving]) [data-card-fold="forecast"]')
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.dispatchEvent('click')
  await expect(page.locator('.maplibregl-popup:not([data-popup-leaving]) [data-popup-body] table')).toBeVisible()
  await groundLanded(page)
}

// The ground under the marker lands after the card opens and redraws it
// (#832), which would undo the widening below: wait until no bar stands in
// the card for it (`pendingValue` in popupChrome.ts, whatever width it keeps).
async function groundLanded(page: Page) {
  await expect(page.locator('.maplibregl-popup:not([data-popup-leaving]) [data-pending]')).toHaveCount(0)
}

/** Make the labels measure their widest, and put the widest numbers in. */
async function widenToMac(page: Page, total: string) {
  await page.evaluate(
    ({ label, labelPx, widest, total }) => {
      const body = document.querySelector<HTMLElement>('.maplibregl-popup:not([data-popup-leaving]) [data-popup-body]')!
      const probe = (text: string, style: string) => {
        const span = document.createElement('span')
        span.style.cssText = style
        span.textContent = text
        body.appendChild(span)
        const w = span.getBoundingClientRect().width
        span.remove()
        return w
      }
      // At the row head's own weight, which the probe would not inherit.
      const labelPad = (labelPx - probe(label, 'font-weight:600')) / label.length
      for (const tr of body.querySelectorAll('tr')) {
        const cells = [...tr.querySelectorAll('td')]
        if (!tr.querySelector('th[scope="row"]') || cells.length !== 4) continue
        const texts = [widest.min, widest.max, widest.avg, total]
        cells.forEach((td, i) => {
          const span = td.querySelector('span')
          if (span) span.textContent = texts[i]
        })
      }
      // Through each element's style rather than a stylesheet, which the
      // served Content-Security-Policy refuses.
      for (const el of body.querySelectorAll<HTMLElement>('th[scope="row"]')) el.style.letterSpacing = `${labelPad}px`
      // A card keeps the width it opened at (TJ, 2026-11-04), and this one
      // opened on the demonstration's numbers: the hold comes off, so the
      // card measures as one that opened on the widest would, under its cap.
      document.querySelector<HTMLElement>('.maplibregl-popup:not([data-popup-leaving]) .maplibregl-popup-content')!.style.width = ''
    },
    { label: MAC_WIDEST_LABEL, labelPx: MAC_WIDEST_LABEL_PX, widest: WIDEST, total },
  )
}

async function expectFits(page: Page) {
  const fit = await page.evaluate(({ label, labelPx }) => {
    const body = document.querySelector<HTMLElement>('.maplibregl-popup:not([data-popup-leaving]) [data-popup-body]')!
    // The emulation took: the widest label now measures the Mac's width.
    const widest = [...body.querySelectorAll('th[scope="row"]')].find((th) => th.textContent === label)!
    const range = document.createRange()
    range.selectNodeContents(widest)
    const labelWidth = range.getBoundingClientRect().width
    const table = body.querySelector('table')!
    const popup = document.querySelector<HTMLElement>('.maplibregl-popup:not([data-popup-leaving])')!
    const pad = parseFloat(getComputedStyle(body).paddingLeft) + parseFloat(getComputedStyle(body).paddingRight)
    const wrapped = [...body.querySelectorAll('th[scope="row"]')]
      .filter((th) => {
        const range = document.createRange()
        range.selectNodeContents(th)
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1
      })
      .map((th) => th.textContent)
    return {
      labelOff: Math.abs(labelWidth - labelPx),
      wrapped,
      // Exact widths: the card shrinks to its grid, so a rounded clientWidth
      // reads a card already sized to fit, and the cap is what must hold.
      grid: table.getBoundingClientRect().width,
      room: body.getBoundingClientRect().width - pad,
      card: popup.getBoundingClientRect().width,
      cap: parseFloat(popup.style.maxWidth),
      scrolls: body.scrollWidth > body.clientWidth,
    }
  }, { label: MAC_WIDEST_LABEL, labelPx: MAC_WIDEST_LABEL_PX })
  test.info().annotations.push({ type: 'popup grid', description: JSON.stringify(fit) })
  expect(fit.labelOff, JSON.stringify(fit)).toBeLessThan(1)
  expect(fit.wrapped, JSON.stringify(fit)).toEqual([])
  expect(fit.grid, JSON.stringify(fit)).toBeLessThanOrEqual(fit.room)
  expect(fit.card, JSON.stringify(fit)).toBeLessThanOrEqual(fit.cap)
  expect(fit.scrolls, JSON.stringify(fit)).toBe(false)
}

test.describe('on a desktop', () => {
  test('the widest grid fits the card, with a three-digit total', async ({ page }) => {
    await openMarkerCard(page)
    // The demonstration ranks by the score (PR 1048), which the card's score
    // section carries, so no grid cell is marked. A metric ranking marks its
    // one number semibold, the widest a cell gets, so the test marks the
    // total the way that ranking would before widening.
    const cells = page.locator('[data-popup-body] td span[style*="font-weight:600"]')
    await expect(cells).toHaveCount(0)
    await page.evaluate(() => {
      // The first row with a total: a metric with none leaves that cell empty.
      const span = [...document.querySelectorAll('.maplibregl-popup:not([data-popup-leaving]) [data-popup-body] tr')]
        .filter((tr) => tr.querySelector('th[scope="row"]') && tr.querySelectorAll('td').length === 4)
        .map((tr) => tr.querySelectorAll('td')[3].querySelector('span'))
        .find((s) => s !== null)
      // Spelled as the card spells it, which the locator above reads.
      if (span) span.setAttribute('style', `${span.getAttribute('style') ?? ''};font-weight:600`)
    })
    await expect(cells).toHaveCount(1)
    await widenToMac(page, '123.456')
    await expectFits(page)
  })
})

test.describe('on a 360px phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('the widest grid fits the card on compact insets, with a two-digit total', async ({ page }) => {
    await openMarkerCard(page)
    await expect(page.locator('[data-popup-body] th[scope="row"]').first()).toHaveAttribute('style', /padding:1px 6px 1px 0/)
    await widenToMac(page, '12.345')
    await expectFits(page)
  })
})
