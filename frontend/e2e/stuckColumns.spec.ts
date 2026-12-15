import type { Page } from '@playwright/test'
import { test, expect, expectRanked } from './fixtures'

// The columns that stand while the results table scrolls sideways (records
// 0142, 0397 and 0413): at a desk the chart box, the rank, the name and the
// score, each beside the last; on a phone the name alone, at the left edge.
// The browser is the test, because what broke was the cascade: an unlayered
// rule in index.css held the desk-only heads still while their body cells
// stuck, so Name stood over the box and the rank.

const LINK = '/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55'

type Stuck = { kind: string; head: [number, number]; cell: [number, number] }

/** Every stuck column's head and first body cell, as [left, right] on screen, after scrolling the table sideways by `dx`. */
async function stuckAfter(page: Page, dx: number): Promise<{ stuck: Stuck[]; moved: number }> {
  return page.locator('[data-results-table]').evaluate((table, by) => {
    // The nearest box that scrolls sideways, as a browser would find it.
    let scroller: HTMLElement | null = table.parentElement
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowX)) scroller = scroller.parentElement
    const loose = table.querySelector<HTMLElement>('thead th[data-col="type"]')!
    const before = loose.getBoundingClientRect().left
    scroller!.scrollLeft += by
    const row = table.querySelector('tbody tr')!
    const span = (el: Element): [number, number] => {
      const r = el.getBoundingClientRect()
      return [Math.round(r.left), Math.round(r.right)]
    }
    const stuck = [...table.querySelectorAll<HTMLElement>('thead th[data-stick]')]
      .filter((th) => getComputedStyle(th).position === 'sticky')
      .map((th) => ({ kind: th.dataset.stick!, head: span(th), cell: span(row.children[th.cellIndex]) }))
    return { stuck, moved: Math.round(before - loose.getBoundingClientRect().left) }
  }, dx)
}

test('a desk keeps the box, the rank, the name and the score in place, side by side', async ({ page }) => {
  await page.goto(LINK)
  await page.getByRole('button', { name: 'Analyze' }).click()
  await expectRanked(page)
  // The line over the table says something about the whole report, so it
  // stands outside the scroller and a sideways scroll leaves it where it
  // was (record 0418).
  const line = page.getByText('Best windows mostly:')
  const lineAt = await line.boundingBox()
  const at = await stuckAfter(page, 0)
  const { stuck, moved } = await stuckAfter(page, 300)
  expect(moved).toBeGreaterThan(0)
  expect(await line.boundingBox()).toEqual(lineAt)
  expect(lineAt).not.toBeNull()
  expect(stuck.map((s) => s.kind)).toEqual(['box', 'rank', 'name', 'score'])
  // Nothing stuck moved, each head stands over its own cells, and each
  // starts where the one before it ends, so none covers another.
  expect(stuck).toEqual(at.stuck)
  for (const s of stuck) expect(s.cell).toEqual(s.head)
  for (let i = 1; i < stuck.length; i++) expect(stuck[i].head[0]).toBe(stuck[i - 1].head[1])
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('keeps the name alone in place, at the left edge', async ({ page }) => {
    await page.goto(LINK)
    await page.getByRole('button', { name: 'Analyze' }).click()
    await expectRanked(page)
    // The name starts after the columns before it, which scroll away under
    // it, so it is compared between two scrolled positions: once it has
    // reached the edge it stays there.
    const at = await stuckAfter(page, 200)
    const { stuck, moved } = await stuckAfter(page, 100)
    expect(at.moved).toBeGreaterThan(0)
    expect(moved).toBeGreaterThan(0)
    expect(stuck.map((s) => s.kind)).toEqual(['name'])
    expect(stuck).toEqual(at.stuck)
    expect(stuck[0].head[0]).toBe(0)
    expect(stuck[0].cell).toEqual(stuck[0].head)
  })
})
