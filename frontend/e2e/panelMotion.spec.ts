import { test, expect, expectRanked, isoDay, resultRows, DESTINATION_NAMES } from './fixtures'
import type { Page } from '@playwright/test'

// A desk's controls are a card over the map (#825; record 0363), so opening
// or closing them moves no edge: the map keeps the window's width and is
// never resized. The collapse chevron opens and closes the results' panes over
// the panel speed's 300ms (#714; record 0202), and a press on a view shows
// it at once and slides the results to its height (record 0479).
// Measured on the live layout, frame by frame, since jsdom lays nothing out.

const CARD_PX = 392
const MAP_INSET_PX = 12
// The search row over the card and the gap under it (PR 1048).
const SEARCH_ROW_PX = 32 + 6

// Every frame for `ms` after a press, read in the frame: the panel's right
// edge, the map column's left edge and width, the results' top, and the
// width of the map's canvas, which changes only when the map is resized.
function framesAfter(page: Page, press: string, ms: number) {
  return page.evaluate(
    async ([selector, windowMs]) => {
      const aside = document.querySelector('aside')!
      const map = document.querySelector('main')!.firstElementChild!
      const results = document.querySelector('[data-tour="results"]')
      const canvas = document.querySelector('.maplibregl-canvas') as HTMLCanvasElement
      const frames: {
        panelRight: number
        mapLeft: number
        mapWidth: number
        mapBottom: number
        resultsTop: number
        canvasWidth: number
      }[] = []
      ;(document.querySelector(selector) as HTMLElement).click()
      const t0 = performance.now()
      await new Promise<void>((resolve) => {
        const tick = () => {
          const m = map.getBoundingClientRect()
          frames.push({
            panelRight: aside.getBoundingClientRect().right,
            mapLeft: m.left,
            mapWidth: m.width,
            mapBottom: m.bottom,
            resultsTop: results ? results.getBoundingClientRect().top : NaN,
            canvasWidth: canvas.width,
          })
          if (performance.now() - t0 < windowMs) requestAnimationFrame(tick)
          else resolve()
        }
        requestAnimationFrame(tick)
      })
      return frames
    },
    [press, ms] as const,
  )
}

test.use({ viewport: { width: 1440, height: 900 } })

// How many sizes the map's canvas took over a press.
const canvasSizes = (frames: { canvasWidth: number }[]) => new Set(frames.map((f) => f.canvasWidth)).size

test('the controls card opens and closes over a map that keeps the window', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const width = page.viewportSize()!.width
  const card = page.locator('aside')

  // Open: the search bar stands one inset in from the map's top left at the
  // card's 392px, and the card hangs 6px under it, as a chip's card hangs
  // under its chip (PR 1048; record 0389).
  await expect(card).toHaveJSProperty('offsetWidth', CARD_PX)
  const bar = (await page.getByRole('combobox', { name: 'Search for a place' }).locator('..').boundingBox())!
  expect({ x: bar.x, y: bar.y, width: bar.width }).toEqual({ x: MAP_INSET_PX, y: MAP_INSET_PX, width: CARD_PX })
  const open = (await card.boundingBox())!
  expect({ x: open.x, y: open.y }).toEqual({ x: MAP_INSET_PX, y: bar.y + bar.height + 6 })

  // The lit button is exactly the bar's height at a browser's zoom too, where
  // a border and a margin of 1px are not the same length (record 0426).
  // Zoomed and put back in one go, so the map never sees a size change.
  const past = await page.getByRole('combobox', { name: 'Search for a place' }).evaluate((field) => {
    const pill = field.parentElement!
    const lead = pill.querySelector('button')!
    const worst = ['1', '1.1', '1.25', '1.67'].map((zoom) => {
      document.documentElement.style.zoom = zoom
      const [p, l] = [pill.getBoundingClientRect(), lead.getBoundingClientRect()]
      return Math.max(Math.abs(l.top - p.top), Math.abs(l.bottom - p.bottom), Math.abs(l.left - p.left))
    })
    document.documentElement.style.zoom = ''
    return Math.max(...worst)
  })
  expect(past).toBeLessThan(0.05)

  // Shut: the card is gone, the button that opens it again is the search
  // bar's left end, running to its outer edge so a lit
  // button fills the whole 32px (PR 1048), Legend leads the row
  // under the bar, and the map never moved.
  const closing = await framesAfter(page, 'button[aria-label^="Open controls"]', 400)
  for (const f of closing) expect({ left: f.mapLeft, width: f.mapWidth }).toEqual({ left: 0, width })
  expect(canvasSizes(closing)).toBe(1)
  await expect(card).toBeHidden()
  const chip = (await page.getByRole('button', { name: /^Open controls/ }).boundingBox())!
  expect({ x: chip.x, y: chip.y }).toEqual({ x: MAP_INSET_PX, y: MAP_INSET_PX })
  const legend = (await page.getByRole('button', { name: 'Legend', exact: true }).boundingBox())!
  expect({ x: legend.x, y: legend.y }).toEqual({ x: MAP_INSET_PX, y: MAP_INSET_PX + SEARCH_ROW_PX })

  const opening = await framesAfter(page, 'button[aria-label^="Open controls"]', 400)
  for (const f of opening) expect({ left: f.mapLeft, width: f.mapWidth }).toEqual({ left: 0, width })
  expect(canvasSizes(opening)).toBe(1)
  await expect(card).toHaveJSProperty('offsetWidth', CARD_PX)
})

// The search bar stands over the card at a desk (PR 1048) and is one field
// through the card's open and close, never a second one mounted in its
// place, so what the reader typed is still in it.
test('the search field is the same field when the card closes and opens', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const field = page.getByRole('combobox', { name: 'Search for a place' })
  await expect(page.locator('aside').getByRole('combobox', { name: 'Search for a place', includeHidden: true })).toHaveCount(0)
  const kept = () => field.evaluate((el) => (el as HTMLElement & { kept?: boolean }).kept === true)
  await field.evaluate((el) => ((el as HTMLElement & { kept?: boolean }).kept = true))
  await page.getByRole('button', { name: /^Open controls/ }).click()
  await expect(page.locator('aside')).toBeHidden()
  expect(await kept()).toBe(true)
  await page.getByRole('button', { name: /^Open controls/ }).click()
  expect(await kept()).toBe(true)
})

// Destinations and Forecast open on arrival and Metrics waits collapsed; each
// opens and collapses on its own (the maintainer, 2026-12-09), and a collapsed
// one says what it is set to.
test('the card opens each section on its own, and a collapsed one says what it is set to', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const head = (name: string) => page.locator('aside h2').getByRole('button', { name: new RegExp(`^${name}`) })
  await expect(head('Destinations')).toHaveAttribute('aria-expanded', 'true')
  await expect(head('Forecast')).toHaveAttribute('aria-expanded', 'true')
  await expect(head('Metrics')).toHaveAttribute('aria-expanded', 'false')
  // By the name a reader hears: a folded line keeps a hidden copy of itself
  // to measure whether it fits.
  await expect(head('Metrics')).toHaveAccessibleName('Metrics: Highest Current Bluebird score')

  // Opening Metrics leaves the other two open.
  await head('Metrics').click()
  await expect(head('Metrics')).toHaveAttribute('aria-expanded', 'true')
  await expect(head('Destinations')).toHaveAttribute('aria-expanded', 'true')
  await expect(head('Forecast')).toHaveAttribute('aria-expanded', 'true')

  // The lower one first, here and below: a heading rides along with the
  // section over it, and a press on it while it moves can land beside it.
  await head('Forecast').click()
  await head('Destinations').click()
  await expect(head('Destinations')).toHaveAccessibleName('Destinations: None yet')
  await expect(head('Forecast')).toHaveAccessibleName('Forecast: Current · NOAA GFS')
  await expect(page.locator('aside').getByRole('button', { name: /^Search by area/ })).toBeHidden()

  // With all three open the card scrolls inside itself, never taller than the
  // map less an inset over and under it.
  await head('Forecast').click()
  await head('Destinations').click()
  const card = (await page.locator('aside').boundingBox())!
  const map = (await page.locator('main > div').first().boundingBox())!
  expect(card.y + card.height).toBeLessThanOrEqual(map.y + map.height - MAP_INSET_PX)

  // This browser remembers each section as it was left (record 0424), and no
  // link carries it.
  await head('Forecast').click()
  await expect(head('Forecast')).toHaveAttribute('aria-expanded', 'false')
  await page.goto('/')
  await expect(head('Destinations')).toHaveAttribute('aria-expanded', 'true')
  await expect(head('Forecast')).toHaveAttribute('aria-expanded', 'false')
  await expect(head('Metrics')).toHaveAttribute('aria-expanded', 'true')
})

// The chip row stands beside the open card whatever the card's height, and
// under the search bar while the card is shut, so the chips move only when
// the reader opens or shuts the card (TJ, 2026-12-11; record 0389).
test('the chips stand beside the open card at every height, and under the bar while it is shut', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 760 })
  await page.goto('/?wildfires=1')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const card = page.locator('aside')
  const head = (name: string) => card.locator('h2').getByRole('button', { name: new RegExp(`^${name}`) })
  const layers = page.getByRole('button', { name: 'Layers', exact: true })
  const beside = async () => {
    const c = (await card.boundingBox())!
    const l = (await layers.boundingBox())!
    return l.x > c.x + c.width && l.y === MAP_INSET_PX
  }

  // Every section open, then every section folded: the chips hold still.
  await head('Metrics').click()
  await expect.poll(beside).toBe(true)
  const open = (await layers.boundingBox())!
  for (const name of ['Destinations', 'Forecast', 'Metrics']) await head(name).click()
  await expect.poll(beside).toBe(true)
  expect(await layers.boundingBox()).toEqual(open)

  // The legend's card hangs under its chip, right of the controls card.
  const key = page.getByText('Active wildfires').first()
  await expect(key).toBeVisible()
  const keyBox = (await key.boundingBox())!
  const shut = (await card.boundingBox())!
  expect(keyBox.x).toBeGreaterThan(shut.x + shut.width)

  // Shut, the chips stand under the search bar, at the map's left edge.
  await page.getByRole('button', { name: /^Open controls/ }).click()
  await expect(card).toBeHidden()
  await expect.poll(async () => (await layers.boundingBox())!.y).toBeGreaterThan(MAP_INSET_PX)
  const bar = (await page.getByRole('button', { name: /^Open controls/ }).boundingBox())!
  expect((await page.getByRole('button', { name: 'Legend' }).boundingBox())!.x).toBe(bar.x)
})

// A shut pane keeps its body, inert, so the next press opens a frame around a
// body already drawn (record 0216).
const shutChart = (page: Page) => page.locator('[data-tour="results"] [inert] .recharts-wrapper')
const shutTable = (page: Page) => page.locator('[data-tour="results"] [inert] [data-results-table]')

// Each view has a height of its own (record 0465) and they all open at one
// (record 0480), so once a reader has sized one a press slides the results' top
// one way to where it will stand, with the map on it in every
// frame and its canvas resized only where the move starts and ends.
// Drags the bar over the results down, which leaves the view on screen that
// much shorter than the others.
const SHORTER_PX = 150
async function shorten(page: Page) {
  const grip = (await page.locator('[data-tour="results"] .cursor-ns-resize').last().boundingBox({ timeout: 5000 }))!
  const [x, y] = [grip.x + grip.width / 2, grip.y + grip.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + SHORTER_PX, { steps: 8 })
  await page.mouse.up()
  await page.mouse.move(0, 0)
  await page.waitForTimeout(400)
}

const slides = (frames: { mapBottom: number; resultsTop: number; canvas: string }[], dir: 1 | -1) => {
  for (const f of frames) expect(Math.abs(f.mapBottom - f.resultsTop)).toBeLessThan(1)
  for (let i = 1; i < frames.length; i += 1) {
    expect((frames[i].mapBottom - frames[i - 1].mapBottom) * dir).toBeGreaterThan(-1)
  }
  expect(distinct(frames.map((f) => Math.round(f.mapBottom)))).toBeGreaterThan(1)
  expect(distinct(frames.map((f) => f.canvas))).toBeLessThanOrEqual(3)
}

test('a press from a table sized shorter slides the results one way and back, with the map on them', async ({ page }) => {
  await analyzedAt(page, 'Show table only')
  await shorten(page)
  await expect(shutChart(page)).toHaveCount(1)
  const mapBottom = () => page.locator('main > div').first().evaluate((el) => el.getBoundingClientRect().bottom)
  const before = await mapBottom()

  const opening = await paneFramesAfter(page, 'Show split chart and table', 900)
  slides(opening, -1)
  expect(before - (await mapBottom())).toBeCloseTo(SHORTER_PX, 0)

  const closing = await paneFramesAfter(page, 'Show table only', 900)
  slides(closing, 1)
  expect(await mapBottom()).toBeCloseTo(before, 0)
  // The chart kept, inert, behind its shut pane.
  await expect(shutChart(page)).toHaveCount(1)
})


// Every frame for `ms` after a press on a results control, read in the frame:
// the map's foot and the results' top, the map's canvas size, the heights of
// the chart's, the legend's and the table's frames, the chart's drawn size,
// and whether the table is mounted.
function paneFramesAfter(page: Page, label: string, ms: number) {
  return page.evaluate(
    async ([name, windowMs]) => {
      const map = document.querySelector('main')!.firstElementChild!
      const results = document.querySelector('[data-tour="results"]')!
      const canvas = document.querySelector('.maplibregl-canvas') as HTMLCanvasElement
      const frames: {
        mapBottom: number
        resultsTop: number
        canvas: string
        chartFrame: number
        legendFrame: number
        tableFrame: number
        chartSize: string | null
        table: boolean
      }[] = []
      // The collapse chevron has a twin for a folded bar; either one acts.
      ;(document.querySelector(`button[aria-label="${name}"]`) as HTMLElement).click()
      const t0 = performance.now()
      await new Promise<void>((resolve) => {
        const tick = () => {
          const svg = results.querySelector('.recharts-surface')
          frames.push({
            mapBottom: map.getBoundingClientRect().bottom,
            resultsTop: results.getBoundingClientRect().top,
            canvas: `${canvas.width}x${canvas.height}`,
            chartFrame: results.children[1].getBoundingClientRect().height,
            legendFrame: results.children[2].getBoundingClientRect().height,
            tableFrame: results.children[3].getBoundingClientRect().height,
            chartSize: svg ? `${svg.getAttribute('width')}x${svg.getAttribute('height')}` : null,
            table: results.querySelector('[data-results-table]') !== null,
          })
          if (performance.now() - t0 < windowMs) requestAnimationFrame(tick)
          else resolve()
        }
        requestAnimationFrame(tick)
      })
      return frames
    },
    [label, ms] as const,
  )
}

// Every count of moving frames below asks for more than one paint, never for
// a number of them: how many frames a 300ms move paints is the runner's frame
// rate, and CI's painted two where a Mac paints fifteen (run 39684864494,
// 2026-10-21). What the design promises is pinned per frame, and its speed by
// `MOTION.pane` in styles.test.ts.
const distinct = <T,>(values: T[]) => new Set(values).size

async function analyzedAt(page: Page, mode: 'Show split chart and table' | 'Show chart only' | 'Show table only') {
  // A window, whose report opens the chart by itself (record 0464).
  await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55`)
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Analyze' }).click()
  await expectRanked(page)
  await page.getByRole('button', { name: mode }).click()
  await page.waitForTimeout(600)
}

// Whether every pane standing part open in a frame has its body in it: the
// data is on screen as a pane grows and as it shrinks (TJ, 2026-10-21).
const blankFrames = (frames: { chartFrame: number; tableFrame: number; chartSize: string | null; table: boolean }[]) =>
  frames.filter((f) => (f.chartFrame > 0.5 && f.chartSize === null) || (f.tableFrame > 0.5 && !f.table)).length
type Frame = 'chartFrame' | 'legendFrame' | 'tableFrame'
const partOpen = (frames: Record<Frame, number>[], key: Frame) => {
  const end = frames[frames.length - 1][key]
  return frames.filter((f) => f[key] > 0.5 && Math.abs(f[key] - end) > 0.5).length
}

// The chevron shuts and opens the panes through the same frames a press
// moves, at the same speed both ways, with the chart and the table in them
// the whole way, and the map's box holds through it, so its canvas is resized
// where the move starts and where it ends, and in no frame between.
test('the collapse chevron shuts and opens the results at the panel speed', async ({ page }) => {
  await analyzedAt(page, 'Show split chart and table')
  await expect(page.locator('[data-tour="results"] .recharts-wrapper')).toHaveCount(1)
  const resting = await page.locator('main > div').first().evaluate((el) => el.getBoundingClientRect().bottom)

  const collapsing = await paneFramesAfter(page, 'Collapse results', 900)
  for (const f of collapsing) expect(Math.abs(f.mapBottom - f.resultsTop)).toBeLessThan(1)
  expect(distinct(collapsing.map((f) => Math.round(f.mapBottom)))).toBeGreaterThan(1)
  expect(distinct(collapsing.map((f) => f.canvas))).toBeLessThanOrEqual(3)
  // The chart and the table stay drawn, the chart at the one size, until
  // their frames have shut.
  expect(partOpen(collapsing, 'chartFrame')).toBeGreaterThan(0)
  expect(partOpen(collapsing, 'tableFrame')).toBeGreaterThan(0)
  expect(blankFrames(collapsing)).toBe(0)
  expect(distinct(collapsing.flatMap((f) => (f.chartSize ? [f.chartSize] : [])))).toBe(1)
  expect(collapsing[collapsing.length - 1].chartFrame).toBe(0)
  await expect(shutChart(page)).toHaveCount(1)
  await expect(shutTable(page)).toHaveCount(1)

  const expanding = await paneFramesAfter(page, 'Expand results', 900)
  for (const f of expanding) expect(Math.abs(f.mapBottom - f.resultsTop)).toBeLessThan(1)
  expect(distinct(expanding.map((f) => Math.round(f.mapBottom)))).toBeGreaterThan(1)
  expect(distinct(expanding.map((f) => f.canvas))).toBeLessThanOrEqual(3)
  expect(expanding[expanding.length - 1].mapBottom).toBeCloseTo(resting, 0)
  // Both come back with their data as they open.
  expect(partOpen(expanding, 'chartFrame')).toBeGreaterThan(0)
  expect(partOpen(expanding, 'tableFrame')).toBeGreaterThan(0)
  expect(blankFrames(expanding)).toBe(0)
  await expect(page.locator('[data-tour="results"] .recharts-wrapper')).toHaveCount(1)
  await expect(shutChart(page)).toHaveCount(0)
  await expect(shutTable(page)).toHaveCount(0)
  await expect(resultRows(page)).toHaveCount(DESTINATION_NAMES.length)
})

// The view pressed stands whole from the first frame (record 0479): the chart
// at the size it keeps, with nothing in it moving.
test('a press stands the chart at its end size from the first frame', async ({ page }) => {
  await analyzedAt(page, 'Show table only')
  const opening = await paneFramesAfter(page, 'Show split chart and table', 900)
  const end = opening[opening.length - 1]
  expect(end.chartFrame).toBeGreaterThan(0)
  for (const f of opening) {
    expect(f.chartFrame).toBeCloseTo(end.chartFrame, 0)
    expect(f.chartSize).toBe(end.chartSize)
    expect(f.table).toBe(true)
  }
})

// Every view opens as tall as Split (the maintainer, 2026-12-18; record 0480),
// so the results and the map stand still through a press on any of them.
test('every view opens at one height, and the map holds still', async ({ page }) => {
  await analyzedAt(page, 'Show split chart and table')
  const end = <T,>(frames: T[]) => frames[frames.length - 1]
  const top = await page.locator('[data-tour="results"]').evaluate((el) => el.getBoundingClientRect().top)
  const size = await page
    .locator('[data-tour="results"] .recharts-surface')
    .evaluate((el) => `${el.getAttribute('width')}x${el.getAttribute('height')}`)
  const heightOf = (drawn: string | null) => Number(drawn!.split('x')[1])
  const still = async (press: string) => {
    const frames = await paneFramesAfter(page, press, 600)
    for (const f of frames) expect(Math.abs(f.resultsTop - top), press).toBeLessThan(1)
    expect(distinct(frames.map((f) => f.canvas)), press).toBe(1)
    return end(frames)
  }

  const chart = await still('Show chart only')
  expect([chart.tableFrame, chart.legendFrame > 0]).toEqual([0, true])
  // Never shorter than Split draws it.
  expect(heightOf(chart.chartSize)).toBeGreaterThanOrEqual(heightOf(size))
  expect((await still('Show split chart and table')).chartSize).toBe(size)
  await still('Show summary only')
  await still('Show table only')
  await expect(shutChart(page)).toHaveCount(1)
  expect((await still('Show chart only')).chartSize).toBe(chart.chartSize)
})

// One animation for every switch (TJ, 2026-12-18: "one, single, animation that
// plays for each transition that is the same every time"; record 0479): the
// view pressed fills the results from the bar down in every frame, and the
// results slide, one way, only where the two heights differ: here to and from a
// table sized shorter. The route goes both ways between every two views.
test('every switch has its view in place at once and slides only to another height', async ({ page }) => {
  await analyzedAt(page, 'Show table only')
  await shorten(page)
  const names = { table: 'Show table only', chart: 'Show chart only', split: 'Show split chart and table', summary: 'Show summary only' }
  const tall = { table: false, chart: true, split: true, summary: true }
  const route = ['chart', 'table', 'summary', 'table', 'split', 'chart', 'summary', 'chart', 'split', 'summary', 'split', 'table'] as const
  let from: keyof typeof names = 'table'
  for (const to of route) {
    const press = `${from} to ${to}`
    const frames = await page.evaluate(
      (label) =>
        new Promise<{ gap: number; foot: number; height: number }[]>((resolve) => {
          const sheet = document.querySelector('[data-tour="results"]')!
          const [bar, ...panes] = sheet.children
          const seen: { gap: number; foot: number; height: number }[] = []
          const read = () => {
            const boxes = panes.map((pane) => pane.getBoundingClientRect()).filter((box) => box.height > 0.5)
            const box = sheet.getBoundingClientRect()
            seen.push({
              gap: Math.min(...boxes.map((b) => b.top)) - bar.getBoundingClientRect().bottom,
              foot: box.bottom - Math.max(...boxes.map((b) => b.bottom)),
              height: box.height,
            })
          }
          read()
          document.querySelector<HTMLElement>(`button[aria-label="${label}"]`)!.click()
          const t0 = performance.now()
          const tick = () => {
            read()
            if (performance.now() - t0 < 700) requestAnimationFrame(tick)
            else resolve(seen)
          }
          requestAnimationFrame(tick)
        }),
      names[to],
    )
    const [start, end] = [frames[0].height, frames[frames.length - 1].height]
    const dir = Number(tall[to]) - Number(tall[from])
    if (dir === 0) for (const f of frames) expect(Math.abs(f.height - start), press).toBeLessThan(1)
    else expect((end - start) * dir, press).toBeGreaterThan(100)
    frames.forEach((f, i) => {
      expect(Math.abs(f.gap), press).toBeLessThan(1)
      expect(f.foot, press).toBeLessThan(1)
      if (i > 0 && dir !== 0) expect((f.height - frames[i - 1].height) * dir, press).toBeGreaterThan(-1)
    })
    from = to
  }
})

// The desk's first report (record 0491): with no view ever pressed, the
// pending rows stand in the table alone and the report widens it to Split.
// The chart opens inside results that keep their height, so their top edge
// moves 0px and the map's canvas keeps one size in every frame. The forecasts
// are held back until the pending table has settled, since the fixtures
// answer at once and the rows would land with the report.
test("a first report's chart opens inside the results, with the map still", async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('https://api.open-meteo.com/**', async (route) => {
    await held
    return route.fallback()
  })
  await page.goto(`/?mode=days&d1=${isoDay(1)}&d2=${isoDay(2)}&type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55`)
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'Analyze' }).click()
  await expect(resultRows(page)).toHaveCount(DESTINATION_NAMES.length)
  const view = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(view('Show table only')).toHaveAttribute('aria-pressed', 'true')
  // The table's own arrival, which resizes the map once, is over.
  await page.waitForTimeout(600)

  await page.evaluate(() => {
    const results = document.querySelector('[data-tour="results"]')!
    const canvas = document.querySelector('.maplibregl-canvas') as HTMLCanvasElement
    const frames: { top: number; height: number; canvas: string; chartFrame: number }[] = []
    const state = { stop: false }
    Object.assign(window, { __firstReport: { frames, state } })
    const tick = () => {
      if (state.stop) return
      const box = results.getBoundingClientRect()
      frames.push({
        top: box.top,
        height: box.height,
        canvas: `${canvas.width}x${canvas.height}`,
        chartFrame: results.children[1].getBoundingClientRect().height,
      })
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    // One frame read before anything is let go.
    return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  })
  release()
  await expectRanked(page)
  await expect(view('Show split chart and table')).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(1_000)
  const frames = await page.evaluate(() => {
    const kept = (window as unknown as { __firstReport: { frames: { top: number; height: number; canvas: string; chartFrame: number }[]; state: { stop: boolean } } })
      .__firstReport
    kept.state.stop = true
    return kept.frames
  })

  // From the table alone to the chart standing open over it.
  expect(frames[0].chartFrame).toBe(0)
  expect(frames[frames.length - 1].chartFrame).toBeGreaterThan(200)
  for (const f of frames) {
    expect(Math.abs(f.top - frames[0].top)).toBeLessThan(0.5)
    expect(Math.abs(f.height - frames[0].height)).toBeLessThan(0.5)
  }
  expect(distinct(frames.map((f) => f.canvas))).toBe(1)
  // The table is drawn at Split's height once the pane has opened, and the
  // results let go of the height they held.
  await expect(page.locator('[data-tour="results"]')).not.toHaveAttribute('style', /height/)
  const end = await page.locator('[data-tour="results"]').evaluate((el) => {
    const box = el.getBoundingClientRect()
    return { top: box.top, height: box.height, table: el.children[3].getBoundingClientRect().height }
  })
  expect(Math.abs(end.top - frames[0].top)).toBeLessThan(0.5)
  expect(Math.abs(end.height - frames[0].height)).toBeLessThan(0.5)
  expect(end.table).toBeLessThan(frames[0].height / 2 + 10)
})
