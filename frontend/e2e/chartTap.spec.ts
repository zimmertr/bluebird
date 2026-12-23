import { test, expect, resultRows, isoDay, playerOn } from './fixtures'
import type { Page } from '@playwright/test'

// A tap on the chart moves the map's playhead to the hour under it (#517).
// Recharts names the hour from its hover state, and a touch tap sends no hover
// before its click, so on a phone a tap did nothing. The playhead is read from
// the transport's range input, which is the map's own record of the hour.

test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

// The chart at its resting height on a phone is a 27 px strip with no plot
// band inside it, so the grip above it is dragged up first, the way a reader
// who wants to read the chart would.
async function openChart(page: Page) {
  await playerOn(page)
  await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55`)
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  // The map's own Analyze: a phone opens on the map, with the panel's
  // drawer closed and inert (#696).
  await page.getByRole('main').getByRole('button', { name: 'Analyze' }).tap()
  await expect(resultRows(page).first()).toBeAttached()
  await page.getByRole('button', { name: 'Show chart only' }).tap()
  const surface = page.locator('svg.recharts-surface').first()
  await expect(surface).toBeVisible()
  const grip = (await page.locator('.cursor-ns-resize').last().boundingBox())!
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  await page.mouse.move(grip.x + grip.width / 2, 250, { steps: 10 })
  await page.mouse.up()
  await expect.poll(async () => (await surface.boundingBox())!.height).toBeGreaterThan(150)
  return (await surface.boundingBox())!
}

test('a tap on the chart moves the map playhead at 360 px', async ({ page }) => {
  const box = await openChart(page)
  const playhead = page.locator('input[type=range]')
  await expect(playhead).toHaveValue('0')
  const y = box.y + box.height * 0.4
  const at = (frac: number) => box.x + box.width * frac

  await page.touchscreen.tap(at(0.7), y)
  await expect(playhead).not.toHaveValue('0')
  const tapped = await playhead.inputValue()

  // A second tap somewhere else must name its own hour, not the first tap's.
  await page.touchscreen.tap(at(0.3), y)
  await expect(playhead).not.toHaveValue(tapped)
  const second = Number(await playhead.inputValue())
  expect(second).toBeLessThan(Number(tapped))

  // A hover, then a click, at the first tap's pixel lands on the same hour:
  // the mouse path still works, and a tap and a hover agree on the hour.
  await page.mouse.move(at(0.7), y)
  await page.mouse.click(at(0.7), y)
  await expect(playhead).toHaveValue(tapped)
})

// A finger reads the chart as a resting mouse does (#336; record 0144): a
// drag across the plot shows the hour under it, and the reading goes when
// the finger lifts (TJ 2026-10-30). A touch drag is sent through the protocol, because the
// page's own touchscreen helper only taps.
test('a finger dragged across the chart reads the hour under it at 360 px', async ({ page, context }) => {
  const box = await openChart(page)
  const tooltip = page.locator('.recharts-tooltip-wrapper')
  const cdp = await context.newCDPSession(page)
  const y = box.y + box.height * 0.4
  const touch = (type: string, frac?: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: frac === undefined ? [] : [{ x: box.x + box.width * frac, y }],
    })
  await touch('touchStart', 0.3)
  await expect(tooltip).toBeVisible()
  const first = await tooltip.textContent()
  for (let i = 1; i <= 6; i++) await touch('touchMove', 0.3 + i * 0.07)
  await expect(tooltip).not.toHaveText(first ?? '')
  // The reading lasts only while the finger rests (TJ 2026-10-30).
  await touch('touchEnd')
  await expect(tooltip).toBeHidden()
})

// Over a report a phone's four views rest at the sheet's full stop, just under
// the map's chips (#696, #1125; records 0155, 0467 and 0490), so a press on
// another view moves the sheet nowhere.
test.describe('on a 390 px phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  async function analyzed(page: Page) {
    await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55`)
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await page.getByRole('main').getByRole('button', { name: 'Analyze' }).tap()
    await expect(resultRows(page).first()).toBeAttached()
  }
  const sheetTop = async (page: Page) => (await page.locator('[data-tour="results"]').boundingBox())!.y

  test('Table opens at the full stop, and a drag down is kept through Chart', async ({ page }) => {
    await analyzed(page)
    const chips = (await page.getByRole('main').getByRole('button', { name: 'Analyze' }).boundingBox())!
    const stop = await sheetTop(page)
    expect(Math.abs(stop - (chips.y + chips.height + 6))).toBeLessThan(4)
    // The reader's drag is the table's own height, which Chart leaves alone.
    const box = (await page.locator('.cursor-ns-resize').last().boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 260, { steps: 12 })
    await page.mouse.up()
    await expect.poll(() => sheetTop(page)).toBeGreaterThan(stop + 200)
    const lowered = await sheetTop(page)
    await page.getByRole('button', { name: 'Show chart only' }).tap()
    await expect.poll(() => sheetTop(page)).toBe(stop)
    await page.getByRole('button', { name: 'Show table only' }).tap()
    await expect.poll(() => sheetTop(page)).toBe(lowered)
  })

  test('Chart and Split stop under the chips, over the scale and the (i)', async ({ page }) => {
    await analyzed(page)
    const sheet = page.locator('[data-tour="results"]')
    const analyze = page.getByRole('main').getByRole('button', { name: 'Analyze' })
    const chips = (await analyze.boundingBox())!
    for (const name of ['Show chart only', /^Show split/]) {
      await page.getByRole('button', { name }).tap()
      // One 6px gap under the chips, give or take the bar's estimate.
      await expect.poll(async () => Math.abs((await sheetTop(page)) - (chips.y + chips.height + 6))).toBeLessThan(4)
      // The chips stand clear of the sheet, and the two in the corner are
      // under it: what is on top at each one's centre is the sheet.
      for (const corner of ['.maplibregl-ctrl-scale', '.maplibregl-ctrl-attrib-button']) {
        const covered = await page.locator(corner).first().evaluate((el) => {
          const box = el.getBoundingClientRect()
          const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
          return top?.closest('[data-tour="results"]') !== null && top !== null
        })
        expect(covered, corner).toBe(true)
      }
      await analyze.click({ trial: true })
    }
    // Both halves are tall enough to use.
    const chart = (await page.locator('[data-tour="chart"]').first().boundingBox())!
    expect(chart.height).toBeGreaterThan(200)
    expect((await sheet.boundingBox())!.height - chart.height).toBeGreaterThan(300)
  })

  // The card keeps to the chart on a phone as at a desk (#499; TJ
  // 2026-10-30): over a plot the reader has dragged short it lists what the
  // chart holds and stands inside it, never rising under the results bar.
  test('a finger reading stands whole inside the chart over a short plot', async ({ page }) => {
    await analyzed(page)
    await page.getByRole('button', { name: 'Show chart only' }).tap()
    const grid = page.locator('.recharts-cartesian-grid')
    await expect(grid).toBeVisible()
    // The reader's drag wins over the full stop: down to a short plot.
    const grip = (await page.locator('.cursor-ns-resize').last().boundingBox())!
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
    await page.mouse.down()
    await page.mouse.move(grip.x + grip.width / 2, 600, { steps: 10 })
    await page.mouse.up()
    await expect.poll(async () => (await grid.boundingBox())?.height ?? 0).toBeLessThan(100)
    await expect.poll(async () => (await grid.boundingBox())?.height ?? 0).toBeGreaterThan(20)
    const band = (await grid.boundingBox())!
    // Held, not tapped: the reading lasts only while the finger rests.
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: band.x + band.width / 2, y: band.y + band.height / 2 }],
    })
    const card = page.locator('.recharts-tooltip-wrapper > div')
    await expect(card).toBeVisible()
    await expect(card.locator('.tabular-nums').first()).toBeVisible()
    const box = (await card.boundingBox())!
    const plot = (await page.locator('[data-tour="chart"] [data-chart-stage]').first().boundingBox())!
    // It starts inside the chart: nothing of it stands under the results bar.
    expect(box.y).toBeGreaterThanOrEqual(plot.y - 1)
  })
})

// #1125: at 360px every pair of views stands at one height over a report, so
// a press on a view button moves the sheet 0px until the reader drags it. A
// table nobody has forecast rests lower, and the report lifts it once.
test('a press on any view moves a phone sheet nowhere', async ({ page }) => {
  await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55`)
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'Analyze' }).tap()
  await expect(resultRows(page).first()).toBeAttached()
  const sheet = page.locator('[data-tour="results"]')
  const top = async () => (await sheet.boundingBox())!.y
  const views = ['Show table only', 'Show chart only', 'Show split chart and table', 'Show summary only']
  const stop = await top()
  for (const from of views) {
    for (const to of views) {
      if (from === to) continue
      await page.getByRole('button', { name: from }).tap()
      await expect(page.getByRole('button', { name: from })).toHaveAttribute('aria-pressed', 'true')
      await expect.poll(top, `${from}, before ${to}`).toBe(stop)
      await page.getByRole('button', { name: to }).tap()
      await expect(page.getByRole('button', { name: to })).toHaveAttribute('aria-pressed', 'true')
      await expect.poll(top, `${from} to ${to}`).toBe(stop)
    }
  }
})

