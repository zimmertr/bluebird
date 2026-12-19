import { test, expect, expectRanked, isoDay, resultRows, DESTINATION_NAMES } from './fixtures'
import type { Page } from '@playwright/test'

// A desk's controls are a card over the map (#825; record 0363), so opening
// or closing them moves no edge: the map keeps the window's width and is
// never resized. A press on Table, Chart or Split opens and closes the results
// panes over the panel speed's 300ms (#714; record 0202).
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

// Each view has a height of its own (record 0465), so a press slides the
// results' top one way to where it will stand, with the map on it in every
// frame and its canvas resized only where the move starts and ends.
const slides = (frames: { mapBottom: number; resultsTop: number; canvas: string }[], dir: 1 | -1) => {
  for (const f of frames) expect(Math.abs(f.mapBottom - f.resultsTop)).toBeLessThan(1)
  for (let i = 1; i < frames.length; i += 1) {
    expect((frames[i].mapBottom - frames[i - 1].mapBottom) * dir).toBeGreaterThan(-1)
  }
  expect(distinct(frames.map((f) => Math.round(f.mapBottom)))).toBeGreaterThan(1)
  expect(distinct(frames.map((f) => f.canvas))).toBeLessThanOrEqual(3)
}

test('a press on Split and back slides the results one way, with the map on them', async ({ page }) => {
  // Read once the press to Table has finished moving: the chart's pane is
  // inert from the press, so its shut body says nothing about where the map
  // stands.
  await analyzedAt(page, 'Show table only')
  await expect(shutChart(page)).toHaveCount(1)
  const mapBottom = () => page.locator('main > div').first().evaluate((el) => el.getBoundingClientRect().bottom)
  const before = await mapBottom()

  const opening = await paneFramesAfter(page, 'Show split chart and table', 900)
  slides(opening, -1)
  expect(partOpen(opening, 'chartFrame')).toBeGreaterThan(0)
  // Split's two panels and divider, 448px, less Table's 291.
  expect(before - (await mapBottom())).toBeCloseTo(157, 0)

  const closing = await paneFramesAfter(page, 'Show table only', 900)
  slides(closing, 1)
  expect(partOpen(closing, 'chartFrame')).toBeGreaterThan(0)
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

// An opening pane brings its data with it (TJ, 2026-10-21: "I think the data
// should be there as it extends up"): the chart is mounted at the press and
// drawn at the size it will stand at, and its frame uncovers it.
test('an opening pane\'s chart is mounted and drawn at its end size in every moving frame', async ({ page }) => {
  await analyzedAt(page, 'Show table only')
  const opening = await paneFramesAfter(page, 'Show split chart and table', 900)
  const end = opening[opening.length - 1]
  const moving = opening.filter((f) => f.chartFrame > 0.5 && f.chartFrame < end.chartFrame - 1)
  expect(moving.length).toBeGreaterThan(0)
  for (const f of moving) expect(f.chartSize).toBe(end.chartSize)
  // The table stays mounted throughout.
  for (const f of opening) expect(f.table).toBe(true)
})

// Chart alone stands at the height Table alone does, its legend counted, so a
// press between those two moves nothing (TJ, 2026-12-18; record 0465). The
// legend opens as the table's frame shuts, and shuts as it opens.
test('Chart and Table stand at one height, and Split comes back to its own', async ({ page }) => {
  await analyzedAt(page, 'Show split chart and table')
  const top = await page.locator('[data-tour="results"]').evaluate((el) => el.getBoundingClientRect().top)
  const size = await page
    .locator('[data-tour="results"] .recharts-surface')
    .evaluate((el) => `${el.getAttribute('width')}x${el.getAttribute('height')}`)
  const heightOf = (drawn: string | null) => Number(drawn!.split('x')[1])
  const end = <T,>(frames: T[]) => frames[frames.length - 1]

  const toChart = await paneFramesAfter(page, 'Show chart only', 900)
  slides(toChart, 1)
  expect(partOpen(toChart, 'legendFrame')).toBeGreaterThan(0)
  expect(partOpen(toChart, 'tableFrame')).toBeGreaterThan(0)
  expect(end(toChart).tableFrame).toBe(0)
  expect(end(toChart).legendFrame).toBeGreaterThan(0)
  expect(end(toChart).resultsTop - top).toBeCloseTo(157, 0)
  // Never shorter than Split draws it: a one-line legend leaves it more.
  const chartSize = end(toChart).chartSize
  expect(heightOf(chartSize)).toBeGreaterThanOrEqual(heightOf(size))

  const toBoth = await paneFramesAfter(page, 'Show split chart and table', 900)
  slides(toBoth, -1)
  expect(partOpen(toBoth, 'legendFrame')).toBeGreaterThan(0)
  expect(end(toBoth).legendFrame).toBe(0)
  expect(end(toBoth).resultsTop).toBeCloseTo(top, 0)
  expect(end(toBoth).chartSize).toBe(size)

  const toTable = await paneFramesAfter(page, 'Show table only', 900)
  slides(toTable, 1)
  expect(blankFrames(toTable)).toBe(0)
  await expect(shutChart(page)).toHaveCount(1)
  const tableToChart = await paneFramesAfter(page, 'Show chart only', 900)
  expect(partOpen(tableToChart, 'legendFrame')).toBeGreaterThan(0)
  for (const f of tableToChart) expect(Math.abs(f.resultsTop - end(toTable).resultsTop)).toBeLessThan(1)
  expect(end(tableToChart).chartSize).toBe(chartSize)
})

// A view shorter than the one before it keeps the taller table until the
// results have come down to it, where a table already short stood under empty
// room (TJ, 2026-12-18, on Summary to Table).
test('no switch leaves empty room between the results bar and what stands under it', async ({ page }) => {
  await analyzedAt(page, 'Show table only')
  for (const press of ['Show summary only', 'Show table only', 'Show split chart and table', 'Show summary only', 'Show split chart and table', 'Show table only']) {
    const empty = await page.evaluate(
      (label) =>
        new Promise<number>((resolve) => {
          const [bar, ...panes] = document.querySelector('[data-tour="results"]')!.children
          document.querySelector<HTMLElement>(`button[aria-label="${label}"]`)!.click()
          const t0 = performance.now()
          let most = 0
          const tick = () => {
            const tops = panes.map((pane) => pane.getBoundingClientRect()).filter((r) => r.height > 0.5).map((r) => r.top)
            most = Math.max(most, Math.min(...tops) - bar.getBoundingClientRect().bottom)
            if (performance.now() - t0 < 900) requestAnimationFrame(tick)
            else resolve(most)
          }
          requestAnimationFrame(tick)
        }),
      press,
    )
    expect(empty, press).toBeLessThan(1)
  }
})
