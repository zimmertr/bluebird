import type { Locator, Page } from '@playwright/test'
import { test, expect, isoDay, resultRows, openControls } from './fixtures'

// The guided tutorial (#536), walked the way a reader walks it. The unit
// suites pin the steps, the placement arithmetic and the source anchors; this
// is the one place the whole thing runs in a browser: the card, the spotlight
// over each control, the demonstration report, the marker popup standing
// clear of what covers the map, the keys, the address bar and the way out.

const STEPS = [
  { title: 'Destinations', anchor: 'destinations' },
  { title: 'Forecast', anchor: 'forecast' },
  { title: 'Metrics', anchor: 'metrics' },
  { title: 'Analyze', anchor: 'analyze-split' },
  { title: 'Messages', anchor: 'messages' },
  { title: 'Layers', anchor: 'layers' },
  { title: 'Results', anchor: 'results' },
  { title: 'Bluebird score', anchor: 'score' },
  { title: 'Summary', anchor: 'summary' },
  { title: 'Chart', anchor: 'chart' },
  { title: 'Panels', anchor: 'chart-panels' },
  { title: 'Panel layout', anchor: 'chart-layout' },
  { title: 'Pinned hours', anchor: 'chart-pins' },
  { title: 'Markers', anchor: 'marker' },
]
// A phone stacks its panels, has no Panel layout button and pins nothing, so
// its tour leaves those two cards out (#850).
const PHONE_STEPS = STEPS.filter((s) => s.anchor !== 'chart-layout' && s.anchor !== 'chart-pins')

interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

const card = (page: Page) => page.locator('[data-tour-card]')

// The Messages card's demonstration (#786): two lines from the app's own
// derivation, a blocker and a note, whatever the reader's own state.
const DEMO_LINES = ['Select at least one date to analyze.', 'AQI forecasts only extend 5 days.']

async function expectDemoMessages(page: Page, list: Locator) {
  for (const line of DEMO_LINES) await expect(list.getByText(line)).toBeVisible()
  await expect(page.getByRole('button', { name: '2 messages' })).toBeVisible()
}

// Nothing of the app stands over the target: under its middle, past the
// tour's own layer (the spotlight's parent, which holds the presses while the
// tour runs), the first element is the target's, which is what a reader sees
// lit.
async function expectUncovered(page: Page, anchor: string) {
  await expect(async () => {
    const own = await page.locator(`[data-tour="${anchor}"]`).evaluate((el, spotlight) => {
      const layer = document.querySelector(spotlight)?.parentElement ?? null
      const r = el.getBoundingClientRect()
      const hit = document
        .elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        .find((e) => layer === null || !layer.contains(e))
      return hit !== undefined && el.contains(hit)
    }, SPOTLIGHT)
    expect(own).toBe(true)
  }).toPass({ timeout: 5_000 })
}
const heading = (page: Page) => card(page).getByRole('heading')

// The card holds its whole text inside the screen (PR 1048): the Metrics
// card's longer words and the Bluebird score card were measured this way at
// a desk and on a phone, so neither runs past the card or off the screen.
async function expectCardFits(page: Page) {
  await expect(async () => {
    const fit = await card(page).evaluate((el) => {
      const r = el.getBoundingClientRect()
      return {
        inside: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5,
        whole: el.scrollHeight <= el.clientHeight + 1,
      }
    })
    expect(fit).toEqual({ inside: true, whole: true })
  }).toPass({ timeout: 5_000 })
}

async function box(page: Page, selector: string): Promise<Box | null> {
  return page.evaluate((s) => {
    const el = document.querySelector(s)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
  }, selector)
}

const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

// The spotlight is the one element that throws the dim: a shadow of 200vmax.
const SPOTLIGHT = '[aria-hidden="true"].pointer-events-none'

async function expectSpotlightOn(page: Page, anchor: string) {
  await expect(async () => {
    const light = await box(page, SPOTLIGHT)
    const target = await box(page, `[data-tour="${anchor}"]`)
    expect(light).not.toBeNull()
    expect(target).not.toBeNull()
    const cx = (target!.left + target!.right) / 2
    const cy = (target!.top + Math.min(target!.bottom, light!.bottom)) / 2
    expect(cx).toBeGreaterThan(light!.left)
    expect(cx).toBeLessThan(light!.right)
    expect(cy).toBeGreaterThan(light!.top)
    expect(cy).toBeLessThan(light!.bottom)
  }).toPass({ timeout: 5_000 })
}

// A section the panel has room for stands whole inside the panel's scroll box,
// rather than under its footer. The box is the nearest one that scrolls,
// whether or not it has anything to scroll: a card short enough to hold the
// section whole has nothing past its foot.
async function expectSectionInPanel(page: Page, anchor: string) {
  await expect(async () => {
    const fit = await page.evaluate((a) => {
      const el = document.querySelector(`[data-tour="${a}"]`)
      // A phone's section is a tab that scrolls itself (record 0427).
      let box = el
      while (box && !['auto', 'scroll'].includes(getComputedStyle(box).overflowY)) box = box.parentElement
      if (!el || !box) return null
      const s = el.getBoundingClientRect()
      const b = box.getBoundingClientRect()
      return { fits: s.height <= b.height, inside: s.top >= b.top - 1 && s.bottom <= b.bottom + 1 }
    }, anchor)
    expect(fit).not.toBeNull()
    expect(fit!.fits).toBe(true)
    expect(fit!.inside).toBe(true)
  }).toPass({ timeout: 5_000 })
}

// The light stands as far above what a section holds as below it (TJ,
// 2026-12-15): a desk's section is its own box, and a phone's tab is measured
// on what is in it.
async function expectEvenLight(page: Page, anchor: string, phone: boolean) {
  await expect(async () => {
    const room = await page.evaluate(
      ([a, spotlight, inside]) => {
        const el = document.querySelector(`[data-tour="${a}"]`)!
        const light = document.querySelector(spotlight as string)!.getBoundingClientRect()
        const held = (inside ? [...el.children] : [el]).map((c) => c.getBoundingClientRect()).filter((r) => r.height > 0)
        const foot = el.getBoundingClientRect().bottom
        return {
          above: Math.min(...held.map((r) => r.top)) - light.top,
          below: light.bottom - Math.max(...held.map((r) => r.bottom)),
          // A tab with more in it than it shows is lit to its foot.
          cut: Boolean(inside) && light.bottom >= foot - 1,
        }
      },
      [anchor, SPOTLIGHT, phone] as const,
    )
    expect(room.above).toBeGreaterThanOrEqual(7.5)
    if (!room.cut) expect(room.below).toBeCloseTo(room.above, 0)
  }).toPass({ timeout: 5_000 })
}

// The score's whole column is lit, from its heading to the last row in view.
async function expectColumnLit(page: Page) {
  await expect(async () => {
    const at = await page.evaluate((spotlight) => {
      const head = document.querySelector('[data-tour="score"]')!
      const table = head.closest('table')!
      let view: Element = table
      while (!['auto', 'scroll'].includes(getComputedStyle(view).overflowY)) view = view.parentElement!
      const [h, t, v, l] = [head, table, view, document.querySelector(spotlight)!].map((e) => e.getBoundingClientRect())
      return {
        edges: [l.left - h.left, l.right - h.right, l.top - h.top],
        short: Math.min(t.bottom, v.top + view.clientTop + view.clientHeight, innerHeight) - l.bottom,
        rows: l.height / h.height,
      }
    }, SPOTLIGHT)
    for (const off of [...at.edges, at.short]) expect(Math.abs(off)).toBeLessThan(1)
    expect(at.rows).toBeGreaterThan(2)
  }).toPass({ timeout: 5_000 })
}

// The popup stands whole in the part of the map the reader can see: above
// the sheet, and clear of the button column, the legend and the card.
async function expectPopupClear(page: Page) {
  await expect(page.locator('[data-tour="marker"]')).toBeVisible()
  await expect(async () => {
    const popup = await box(page, '[data-tour="marker"]')
    const sheet = await box(page, '[data-tour="results"]')
    const tourCard = await box(page, '[data-tour-card]')
    const overlays = await page.evaluate(() =>
      [...document.querySelectorAll('[data-map-overlay]')].map((el) => {
        const r = el.getBoundingClientRect()
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      }),
    )
    expect(popup).not.toBeNull()
    expect(popup!.top).toBeGreaterThanOrEqual(0)
    expect(popup!.bottom).toBeLessThanOrEqual(sheet!.top)
    for (const o of [...overlays, tourCard!]) expect(overlaps(popup!, o), JSON.stringify(o)).toBe(false)
  }).toPass({ timeout: 5_000 })
}

// The demonstration's window, `DEMO_HOURS` in `src/tour/demoReport.ts`: four
// whole days, hour by hour (#850). Its middle hour, which `useTour` stands
// the readout on, falls half an hour short of the plot's centre.
const DEMO_HOURS = 96
const MIDDLE_HOUR = Math.floor((DEMO_HOURS - 1) / 2)

// The Chart card shows the readout a finger resting mid-window shows: the
// cursor's line on the demonstration's middle hour, with a dot on every
// destination's line (#696; record 0153), drawn on the hover canvas since the
// lines moved there (record 0256).
async function expectReadoutMidWindow(page: Page) {
  const chart = '[data-tour="chart"]'
  await expect(page.locator(`${chart} .recharts-tooltip-cursor`)).toBeAttached()
  await expect(async () => {
    const grid = (await box(page, `${chart} .recharts-cartesian-grid`))!
    const cursor = (await box(page, `${chart} .recharts-tooltip-cursor`))!
    const at = grid.left + ((grid.right - grid.left) * MIDDLE_HOUR) / (DEMO_HOURS - 1)
    expect(Math.abs((cursor.left + cursor.right) / 2 - at)).toBeLessThan(2)
    const dotted = await page.locator(`${chart} canvas`).nth(1).evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
      let n = 0
      for (let k = 3; k < d.length; k += 4) if (d[k] > 0) n++
      return n
    })
    expect(dotted).toBeGreaterThan(0)
  }).toPass({ timeout: 5_000 })
}

// The Panels card and the two after it draw four panels over the
// demonstration (#850): four boxes, each with its lines' and its dots'
// canvases, so none fell under its floor and went undrawn, and the four the
// tour names.
async function expectFourPanels(page: Page) {
  await expect(page.locator('[data-tour="chart"] [data-chart-box]')).toHaveCount(4)
  await expect(page.locator('[data-tour="chart"] canvas')).toHaveCount(8)
  // The demonstration's own four, whatever the reader's chart held (#850).
  for (const noun of ['Bluebird score', 'Freezing level', 'Snowfall', 'Precipitation']) {
    await expect(page.locator('[data-tour="chart"]')).toContainText(noun)
  }
}

// The demonstration's panels never reach the address bar (#850).
async function expectNoChartInUrl(page: Page) {
  expect(new URL(page.url()).searchParams.has('chart')).toBe(false)
}

// The Pinned hours card's two cards (#850): inside the chart, apart, and
// placed rather than standing at the chart's corner, which is where a card
// placed before the plot had a size would stand.
async function expectTwoPinnedCards(page: Page) {
  const cards = page.locator('[data-tour="chart-pins"] > div')
  await expect(cards).toHaveCount(2)
  await expect(cards.getByRole('button', { name: /^Unpin / })).toHaveCount(2)
  await expect(async () => {
    const chart = (await box(page, '[data-tour="chart"]'))!
    const [a, b] = await cards.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect()
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, shown: getComputedStyle(el).visibility === 'visible' }
      }),
    )
    for (const c of [a, b]) {
      expect(c.shown).toBe(true)
      expect(c.left).toBeGreaterThanOrEqual(chart.left)
      expect(c.right).toBeLessThanOrEqual(chart.right + 1)
      expect(c.top).toBeGreaterThan(chart.top)
      expect(c.bottom).toBeLessThanOrEqual(chart.bottom + 1)
    }
    // One at the panels' head, one at their foot.
    expect(overlaps(a, b)).toBe(false)
    expect(b.top).toBeGreaterThanOrEqual(a.bottom)
  }).toPass({ timeout: 5_000 })
}

test('walks the fourteen cards from the footer link and puts the app back', async ({ page }) => {
  // Tall enough for the whole Metrics section: it is 535px, and the card has
  // 494px for it in a 720px window, where it scrolls (record 0470).
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const before = await page.evaluate(() => history.length)

  const link = page.getByRole('link', { name: 'Tutorial' })
  await expect(link).toHaveAttribute('href', '/tutorial')
  await link.click()
  await expect(page).toHaveURL(/\/tutorial(\?|$)/)
  expect(await page.evaluate(() => history.length)).toBe(before + 1)

  for (const [i, step] of STEPS.entries()) {
    await expect(heading(page)).toHaveText(step.title)
    await expect(card(page)).toContainText(`${i + 1} of ${STEPS.length}`)
    await expectSpotlightOn(page, step.anchor)
    await expectCardFits(page)
    if (step.anchor === 'metrics') await expectSectionInPanel(page, 'metrics')
    if (['destinations', 'forecast', 'metrics'].includes(step.anchor)) await expectEvenLight(page, step.anchor, false)
    if (step.anchor === 'score') await expectColumnLit(page)
    if (step.anchor === 'messages') {
      // Analyze greyed under the demonstration, its list open under the split.
      await expectDemoMessages(page, page.getByRole('group', { name: 'Messages' }))
      await expect(page.getByRole('button', { name: 'Analyze', exact: true })).toHaveAttribute('aria-disabled', 'true')
      await expectSpotlightOn(page, 'messages-list')
    }
    if (step.anchor === 'layers') await expect(page.getByRole('group', { name: 'Messages' })).toHaveCount(0)
    if (step.anchor === 'layers') await expect(page.locator('[data-tour="layers-menu"]')).toBeVisible()
    // Twenty summits, one per line colour (#850).
    if (step.anchor === 'results') await expect(resultRows(page)).toHaveCount(20)
    // The demonstration is scored like a real report (PR 1048): the score's
    // column stands in its table, best first.
    if (step.anchor === 'score') await expect(page.locator('[data-tour="score"]')).toHaveAttribute('aria-sort', 'descending')
    if (step.anchor === 'summary') await expect(page.locator('[data-tour="summary"]').getByRole('listitem').first()).toBeVisible()
    if (step.anchor === 'chart') await expectReadoutMidWindow(page)
    if (step.anchor === 'chart-panels') await expectFourPanels(page)
    if (step.anchor === 'chart-layout') {
      await expectFourPanels(page)
      await expect(page.locator('[data-tour="chart-layout-menu"]')).toBeVisible()
      await expectSpotlightOn(page, 'chart-layout-menu')
    }
    if (step.anchor === 'chart-pins') {
      await expect(page.locator('[data-tour="chart-layout-menu"]')).toHaveCount(0)
      await expectTwoPinnedCards(page)
    }
    if (step.anchor === 'marker') await expectPopupClear(page)
    await expectNoChartInUrl(page)
    await card(page).getByRole('button', { name: i === STEPS.length - 1 ? 'Done' : 'Next' }).click()
  }

  await expect(card(page)).toHaveCount(0)
  await expect(page).not.toHaveURL(/\/tutorial/)
  // The demonstration leaves with the tour, its pinned cards and held menu
  // with it (#850).
  await expect(page.locator('[data-tour="marker"]')).toHaveCount(0)
  await expect(resultRows(page)).toHaveCount(0)
  await expect(page.locator('[data-tour="chart-pins"]')).toHaveCount(0)
  await expect(page.locator('[data-tour="chart-layout-menu"]')).toHaveCount(0)
})

// The results' view segment, each button by the mode it shows.
const SEGMENT = { table: 'Show table only', chart: 'Show chart only', both: 'Show split chart and table', summary: 'Show summary only' } as const
type Mode = keyof typeof SEGMENT

async function expectMode(page: Page, mode: Mode) {
  for (const [m, name] of Object.entries(SEGMENT)) {
    await expect(page.getByRole('button', { name }).first()).toHaveAttribute('aria-pressed', m === mode ? 'true' : 'false')
  }
}

// The mode a press stored, under `VIEW_KEY` in `src/utils/viewPrefs.ts`.
const storedMode = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem('bluebird_forecast_view') ?? '{}') as { modeChosen?: string }).modeChosen)

// The results' top edge, once a move has stopped moving it: two reads a
// little apart that agree.
const resultsTop = (page: Page) =>
  page.locator('[data-tour="results"]').evaluate((el) => el.getBoundingClientRect().top)
async function settledTop(page: Page): Promise<number> {
  let top = NaN
  await expect(async () => {
    const a = await resultsTop(page)
    await page.waitForTimeout(150)
    top = await resultsTop(page)
    expect(Math.abs(top - a)).toBeLessThan(0.5)
  }).toPass({ timeout: 5_000 })
  return top
}

// Walks a desk's tour from the footer link to Pinned hours and out by
// Escape, reading the segment on every results card (#850): the table alone
// on Results from the first arrival, Summary on its own, the chart alone on Chart and the three
// cards after it. The first arrival at Results is the one that matters: the
// demonstration landing there used to widen the view to Split by itself (the
// maintainer, 2026-11-04: "Card 7 is still showing both the chart and table?
// Not just the table."). The results stand at one height through the six
// cards, so their top edge does not move (the maintainer, 2026-11-04: "I
// want tutorial steps 7 and 8 to have the same results area vertical size
// as 9, 10, and 11.").
async function walkDeskViews(page: Page) {
  await page.getByRole('link', { name: 'Tutorial' }).click()
  await expect(heading(page)).toHaveText(STEPS[0].title)
  let top: number | null = null
  for (const step of STEPS.slice(1)) {
    await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText(step.title)
    if (step.anchor === 'results') {
      await expectMode(page, 'table')
      top = await settledTop(page)
    }
    if (top !== null) expect(Math.abs((await settledTop(page)) - top), step.title).toBeLessThan(1)
    if (step.anchor === 'summary') await expectMode(page, 'summary')
    if (['chart', 'chart-panels', 'chart-layout', 'chart-pins'].includes(step.anchor)) await expectMode(page, 'chart')
    if (step.anchor === 'chart-panels') await expectFourPanels(page)
    if (step.anchor === 'chart-pins') {
      await expectTwoPinnedCards(page)
      break
    }
  }
  await page.keyboard.press('Escape')
  await expect(card(page)).toHaveCount(0)
}

// A reader who never analyzed, the common case: the results go with the
// demonstration, nothing is stored (record 0150), and the first report opens
// in the chart the tour left open.
test('at a desk a reader who never analyzed sees the table on Results and the chart after', async ({ page }) => {
  // A window, since a report of one hour opens on the table (record 0464).
  await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55`)
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await walkDeskViews(page)
  expect(await storedMode(page)).toBeUndefined()
  await page.getByRole('button', { name: 'Analyze', exact: true }).click()
  await expectMode(page, 'chart')
})

// #850: at a desk the Results and Chart cards switch the view as a phone's
// do, Split included, and store nothing (record 0150): over a report whose
// reader pressed Split, the chart stays open after the tour with Split still
// the stored press.
test('at a desk the Results and Chart cards switch a pressed Split to their view and store nothing', async ({ page }) => {
  await page.goto('/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Analyze', exact: true }).click()
  await expect(resultRows(page)).toHaveCount(5)
  await page.getByRole('button', { name: SEGMENT.both }).first().click()
  await expectMode(page, 'both')
  expect(await storedMode(page)).toBe('both')
  // The Tutorial link is the panel's, which the report shut (record 0356).
  await openControls(page)
  await walkDeskViews(page)
  await expectMode(page, 'chart')
  expect(await storedMode(page)).toBe('both')
})

// The Markers card over a scored demonstration is about 560px tall (PR
// 1048), so it is framed again at a taller desk window, the maintainer's
// own (1389x868), where the card stands uncapped and must still hang whole.
test.describe('at a tall desk window', () => {
  test.use({ viewport: { width: 1389, height: 868 } })

  test('the Markers card shows the score and stands whole in the map', async ({ page }) => {
    await page.goto('/tutorial')
    await expect(heading(page)).toHaveText('Destinations')
    for (let i = 1; i < STEPS.length; i++) await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText('Markers')
    await expect(page.locator('[data-tour="marker"]')).toContainText('Bluebird score')
    await expectPopupClear(page)
  })

  // A preview's banner stands over the app and pushes the map down (PR
  // 1048): the card was framed 14px under it on the PR's own preview.
  test('the Markers card stands whole in the map under a preview banner', async ({ page }) => {
    await page.route('**/api/config', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ preview: { enabled: true, pr: '1048', commit: '0123456789' } }),
      }),
    )
    await page.goto('/tutorial')
    await expect(page.getByText(/^Preview release \| PR/)).toBeVisible()
    await expect(heading(page)).toHaveText('Destinations')
    for (let i = 1; i < STEPS.length; i++) await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText('Markers')
    await expect(async () => {
      const popup = (await box(page, '[data-tour="marker"]'))!
      const map = (await box(page, '.maplibregl-map'))!
      expect(popup.top).toBeGreaterThanOrEqual(map.top)
    }).toPass({ timeout: 5_000 })
    await expectPopupClear(page)
  })
})

test('the browser\'s Back leaves the tour the way it leaves a page', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('link', { name: 'Tutorial' }).click()
  await expect(heading(page)).toHaveText('Destinations')
  await page.goBack()
  await expect(card(page)).toHaveCount(0)
  await expect(page).not.toHaveURL(/\/tutorial/)
})

test('a link to /tutorial opens the tour on a phone, and the keys walk it', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/tutorial')
  await expect(heading(page)).toHaveText('Destinations')
  // The card is the drawer's, so the panel step opened the drawer.
  await expectSpotlightOn(page, 'destinations')
  // A phone's tour moves through the panel cards as a desk's does, and cuts
  // to the Results card and every card after it (#786, #800, record 0498):
  // the drawer keeps its slide on Destinations, and every transition stands
  // down from Results on.
  const drawer = page.locator('[role="dialog"]').filter({ has: page.locator('[data-tour="destinations"]') })
  const slide = () => drawer.evaluate((el) => getComputedStyle(el).transitionProperty)
  const touring = () => page.evaluate(() => document.documentElement.getAttribute('data-touring'))
  expect(await slide()).toContain('transform')
  expect(await touring()).toBe('')

  await expectCardFits(page)
  let cutting = false
  for (const step of PHONE_STEPS.slice(1)) {
    await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText(step.title)
    cutting ||= step.title === 'Results'
    expect(await touring()).toBe(cutting ? 'cut' : '')
    await expectCardFits(page)
  }
  await expect(heading(page)).toHaveText('Markers')
  await expect(card(page)).toContainText(`${PHONE_STEPS.length} of ${PHONE_STEPS.length}`)
  await expectPopupClear(page)

  await page.keyboard.press('Backspace')
  await expect(heading(page)).toHaveText('Panels')
  await expectSpotlightOn(page, 'chart-panels')
  await page.keyboard.press('ArrowLeft')
  await expect(heading(page)).toHaveText('Chart')

  await page.keyboard.press('Escape')
  await expect(card(page)).toHaveCount(0)
  await expect(page).toHaveURL(/\/(\?|$)/)
  expect(await slide()).toContain('transform')
})

// The three cards that swap one surface for the next on a phone (#800):
// Layers for the results, the table for the Summary, the chart for a
// marker's card. Each is there whole in the frame the last one goes, as a
// phone's results views change, with no frame between them showing neither
// and the light on the new one from its first frame. Read after each paint.
test.describe('on a phone, the cards that swap one surface for another', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('change in one frame, the light on the new surface from its first', async ({ page }) => {
    await page.goto('/tutorial')
    await expect(heading(page)).toHaveText('Destinations')
    const swaps: Record<string, [string, string]> = {
      Results: ['layers-menu', 'results'],
      Summary: ['score', 'summary'],
      Markers: ['chart', 'marker'],
    }
    for (const step of PHONE_STEPS.slice(1)) {
      const pair = swaps[step.title]
      if (pair) {
        await page.evaluate(([before, after]) => {
          const w = window as unknown as { __swap: { on: boolean; frames: unknown[] } }
          w.__swap = { on: true, frames: [] }
          const shown = (name: string) =>
            [...document.querySelectorAll(`[data-tour="${name}"]`)].some((el) =>
              el.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
            )
          const read = () => {
            const light = document.querySelector('[data-tour-card]')?.previousElementSibling?.getBoundingClientRect()
            w.__swap.frames.push({
              before: shown(before),
              after: shown(after),
              light: light ? [light.left, light.top, light.width, light.height].map(Math.round) : null,
            })
          }
          const tick = () => {
            if (!w.__swap.on) return
            setTimeout(read, 0)
            requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        }, pair)
      }
      await page.keyboard.press('ArrowRight')
      await expect(heading(page)).toHaveText(step.title)
      if (!pair) continue
      await page.waitForTimeout(800)
      const frames = await page.evaluate(() => {
        const w = window as unknown as { __swap: { on: boolean; frames: unknown[] } }
        w.__swap.on = false
        return w.__swap.frames as { before: boolean; after: boolean; light: number[] | null }[]
      })
      const settled = frames.at(-1)!
      expect(settled.after, step.title).toBe(true)
      expect(frames.filter((f) => !f.before && !f.after).length, `${step.title}: frames with neither`).toBe(0)
      const stale = frames.filter((f) => f.after && f.light?.some((v, i) => Math.abs(v - settled.light![i]) > 1))
      expect(stale.length, `${step.title}: frames with the new surface and the light elsewhere`).toBe(0)
    }
  })
})

test.describe('on a phone with a report', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  // #696: the Analyze step lights the split 8px out on every side, its
  // corners the button's own plus that pad (record 0151); the Results
  // step opens a sheet the reader lowered to rest in Table view before it
  // lights it, and the end of the tour leaves it open (record 0150).
  test('walks a lowered report: the Analyze light, the Layers sheet, the table and the chart', async ({ page }) => {
    await page.goto('/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55')
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click()
    await expect(resultRows(page)).toHaveCount(5)
    await page.getByRole('button', { name: 'Show chart only' }).first().tap()
    await expect(resultRows(page).first()).toBeHidden()
    await page.getByRole('button', { name: 'Collapse results' }).first().tap()
    await expect(page.getByRole('button', { name: 'Expand results' }).first()).toBeVisible()

    await page.getByRole('button', { name: /^Open controls/ }).tap()
    const link = page.getByRole('dialog', { name: 'Controls' }).getByRole('link', { name: 'Tutorial' })
    await link.tap()
    await expect(heading(page)).toHaveText('Destinations')

    for (const anchor of ['destinations', 'forecast', 'metrics']) {
      await expectEvenLight(page, anchor, true)
      await page.keyboard.press('ArrowRight')
    }
    await expect(heading(page)).toHaveText('Analyze')
    // The Controls sheet is lowered, so nothing stands over the map's button.
    await expectUncovered(page, 'analyze')
    await expect(async () => {
      const fab = (await box(page, '[data-tour="analyze-split"]'))!
      const light = (await box(page, SPOTLIGHT))!
      expect(fab.left - light.left).toBeCloseTo(8, 0)
      expect(light.right - fab.right).toBeCloseTo(8, 0)
      expect(fab.top - light.top).toBeCloseTo(8, 0)
      expect(light.bottom - fab.bottom).toBeCloseTo(8, 0)
      // The button is a pill (record 0399), so the light rounds as a pill
      // too: both radii are far past half their heights, where a sum of 8 is
      // lost in the float the browser prints.
      const radius = await page.locator(SPOTLIGHT).first().evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius))
      expect(radius).toBeGreaterThanOrEqual((light.bottom - light.top) / 2)
      expect(radius).toBeGreaterThanOrEqual((fab.bottom - fab.top) / 2)
    }).toPass({ timeout: 5_000 })

    // The Messages card holds its sheet open over the demonstration, whatever
    // the report says, and the next card puts the reader's own back.
    await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText('Messages')
    const messages = page.getByRole('dialog', { name: 'Messages' })
    await expectDemoMessages(page, messages)
    await expectSpotlightOn(page, 'messages-list')

    await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText('Layers')
    await expect(messages).toHaveCount(0)
    // A phone's Layers card opens the sheet and switches Active wildfires on
    // (record 0153), and the next card puts both back.
    const layers = page.locator('[data-tour="layers-menu"]')
    await expect(layers).toBeVisible()
    await expect(layers.getByRole('checkbox', { name: 'Active wildfires' })).toBeChecked()
    // Its card stands in the map between the chip and the sheet, over
    // neither, and the light holds both (#696).
    await expectSpotlightOn(page, 'layers')
    await expectSpotlightOn(page, 'layers-menu')
    await expect(async () => {
      const chip = (await box(page, '[data-tour="layers"]'))!
      const sheet = (await box(page, '[data-tour="layers-menu"]'))!
      const tourCard = (await box(page, '[data-tour-card]'))!
      expect(tourCard.top).toBeGreaterThan(chip.bottom)
      expect(tourCard.bottom).toBeLessThan(sheet.top)
    }).toPass({ timeout: 5_000 })
    await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText('Results')
    await expect(layers).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Collapse results' }).first()).toBeVisible()
    await expect(resultRows(page).first()).toBeVisible()
    await expectSpotlightOn(page, 'results')
    await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText('Bluebird score')
    await expectSpotlightOn(page, 'score')
    await expectColumnLit(page)
    await expectCardFits(page)

    // The Summary card turns the sheet to its one card, whole under the paragraph.
    await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText('Summary')
    await expect(page.locator('[data-tour="summary"]').getByRole('listitem')).toHaveCount(1)
    await expectSpotlightOn(page, 'summary')
    await expectCardFits(page)

    // The Chart card turns the sheet to its chart, with the readout on the
    // window's middle hour (record 0153).
    await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText('Chart')
    await expectReadoutMidWindow(page)
    // The Panels card stacks four panels in the sheet at its full stop, and
    // a phone's tour goes from it to Markers (#850).
    await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText('Panels')
    await expectFourPanels(page)
    await expectSpotlightOn(page, 'chart-panels')
    await expectNoChartInUrl(page)
    await page.keyboard.press('ArrowRight')
    await expect(heading(page)).toHaveText('Markers')
    // Back to the Chart card, which opens the sheet the marker card
    // collapsed, and the tour ended there.
    await page.keyboard.press('Backspace')
    await expect(heading(page)).toHaveText('Panels')
    await page.keyboard.press('Backspace')
    await expect(heading(page)).toHaveText('Chart')
    await expectReadoutMidWindow(page)
    await page.keyboard.press('Escape')
    await expect(card(page)).toHaveCount(0)
    // The sheet is left open in the chart with the reader's own lines and
    // no readout over them, and Active wildfires off again.
    await expect(page.getByRole('button', { name: 'Collapse results' }).first()).toBeVisible()
    // The lines and the hover dots are the panel's two canvases (record 0256):
    // the lines drawn, the dots canvas blank. One panel, the reader's own,
    // where the Panels card stood four (#850).
    await expect(page.locator('[data-tour="chart"] canvas')).toHaveCount(2)
    await expect(page.locator('[data-tour="chart"] .recharts-tooltip-cursor')).toHaveCount(0)
    const inked = (i: number) =>
      page.locator('[data-tour="chart"] canvas').nth(i).evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        let n = 0
        for (let k = 3; k < d.length; k += 4) if (d[k] > 0) n++
        return n
      })
    expect(await inked(0)).toBeGreaterThan(0)
    expect(await inked(1)).toBe(0)
    // The tour started from the Controls sheet and gives it back open, modal
    // over the map (record 0207), so Done comes before the Layers chip.
    const controls = page.getByRole('dialog', { name: 'Controls' })
    await expect(controls).not.toHaveAttribute('inert')
    await controls.getByRole('button', { name: 'Done' }).tap()
    await page.getByRole('button', { name: 'Layers', exact: true }).first().tap()
    await expect(page.getByRole('dialog', { name: 'Layers', exact: true }).getByRole('checkbox', { name: 'Active wildfires' })).not.toBeChecked()
  })
})
