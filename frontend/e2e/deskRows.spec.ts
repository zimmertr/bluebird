import { test, expect, isoDay } from './fixtures'
import type { Page } from '@playwright/test'

// A desk's two rows over the map share both edges (record 0452): Legend
// starts where the search bar does, Analyze ends where it does, and the 6px
// between Layers and Analyze is centred on the bar's rule. The controls card
// under the bar is the bar's width. And the controls button holds the words
// its width is promised for, whole (record 0497). `styles.test.ts` does the
// sums on the recipes; this reads the boxes the browser lays out, which is
// where a width that no longer adds up shows.

const BAR_PX = 414
const LEAD_PX = 230
const GAP_PX = 6
const HALF_PX = 0.5

const controlsButton = (page: Page) => page.getByRole('button', { name: /^Open controls/ })

// Every box the rows' edges are read from, in one read so they are one frame's.
function boxes(page: Page) {
  return page.evaluate(() => {
    const at = (el: Element | null) => {
      const box = el!.getBoundingClientRect()
      return { left: box.left, right: box.right, width: box.width }
    }
    const button = (name: string) => [...document.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!
    const lead = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? '').startsWith('Open controls'))!
    return {
      bar: at(document.querySelector('[role="combobox"][aria-label="Search for a place"]')!.parentElement),
      lead: at(lead),
      rule: at(lead.nextElementSibling),
      legend: at(button('Legend')),
      layers: at(button('Layers')),
      analyze: at(document.querySelector('[data-tour="analyze-split"]')),
      card: document.querySelector('aside') ? at(document.querySelector('aside')) : null,
    }
  })
}

// The rows once they have stopped moving: the chip row glides to its place
// when the card opens or shuts (record 0412).
async function settled(page: Page) {
  let last = ''
  await expect
    .poll(async () => {
      const now = JSON.stringify(await boxes(page))
      const still = now === last
      last = now
      return still
    })
    .toBe(true)
  return boxes(page)
}

// The parts of the button's words that are cut: each is a span that hides
// what it cannot hold behind an ellipsis.
const cutWords = (page: Page) =>
  controlsButton(page).evaluate((button) =>
    [...button.querySelectorAll(':scope > span')]
      .filter((part) => part.scrollWidth > part.clientWidth + 1)
      .map((part) => part.textContent),
  )

test("a desk's chip row shares both edges with the search bar, and the card its width", async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const card = page.locator('aside')
  await expect(card).toBeVisible()

  // Open: the bar and the card under it are one column.
  const open = await settled(page)
  expect(open.bar.width).toBe(BAR_PX)
  expect(open.lead.width).toBe(LEAD_PX)
  expect(open.card).not.toBeNull()
  expect(Math.abs(open.card!.left - open.bar.left)).toBeLessThanOrEqual(HALF_PX)
  expect(Math.abs(open.card!.right - open.bar.right)).toBeLessThanOrEqual(HALF_PX)

  // Shut: the chip row stands under the bar.
  await controlsButton(page).click()
  await expect(card).toBeHidden()
  const shut = await settled(page)
  expect(shut.bar.width).toBe(BAR_PX)
  expect(Math.abs(shut.legend.left - shut.bar.left), 'Legend starts where the bar does').toBeLessThanOrEqual(HALF_PX)
  expect(Math.abs(shut.analyze.right - shut.bar.right), 'Analyze ends where the bar does').toBeLessThanOrEqual(HALF_PX)
  expect(Math.abs(shut.legend.width - shut.layers.width), 'Legend and Layers are one width').toBeLessThanOrEqual(HALF_PX)
  expect(Math.abs(shut.layers.left - shut.legend.right - GAP_PX)).toBeLessThanOrEqual(HALF_PX)
  expect(Math.abs(shut.analyze.left - shut.layers.right - GAP_PX)).toBeLessThanOrEqual(HALF_PX)
  const gapMiddle = (shut.layers.right + shut.analyze.left) / 2
  const ruleMiddle = (shut.rule.left + shut.rule.right) / 2
  expect(Math.abs(gapMiddle - ruleMiddle), "the gap is centred on the bar's rule").toBeLessThanOrEqual(HALF_PX)
})

test("a desk's controls button shows its window and its model whole", async ({ page, request }) => {
  const caps = (await (await request.get('/api/capabilities')).json()) as {
    forecast_models: { id: string; label: string }[]
  }
  const model = (label: string) => caps.forecast_models.find((m) => m.label === label)!
  // The page as it opens, then the widest summaries the width is promised
  // for: two days of two figures in one month with the widest name it
  // holds, and a range across a month's end with the default model.
  const cases = [
    { link: '/', words: [] as string[] },
    {
      link: `/?mode=days&d1=${isoDay(1)}&d2=${isoDay(5)}&model=${model('UK Met Office').id}`,
      words: ['Sep 16–20', 'UK Met Office'],
    },
    {
      link: `/?mode=days&d1=${isoDay(-18)}&d2=${isoDay(-12)}&model=${model('NOAA GFS').id}`,
      words: ['Aug 28–Sep 3', 'NOAA GFS'],
    },
  ]
  for (const { link, words } of cases) {
    await page.goto(link)
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    const button = controlsButton(page)
    await expect(button).toBeVisible()
    for (const word of words) await expect(button, link).toContainText(word)
    expect(await button.evaluate((el) => el.getBoundingClientRect().width), link).toBe(LEAD_PX)
    expect(await cutWords(page), link).toEqual([])
  }
})
