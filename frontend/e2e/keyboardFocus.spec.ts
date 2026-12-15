import type { Page } from '@playwright/test'
import { test, expect, expectRanked, DESTINATION_NAMES, resultRows } from './fixtures'

// Where the keyboard goes in a real browser (#575, #576). The unit suites hold
// each rule in jsdom, which implements neither `inert` nor a hidden element's
// refusal of focus, so the two that rest on those are proven here.

const MAX_TABS = 250

async function tabUntil(page: Page, name: string) {
  for (let i = 0; i < MAX_TABS; i++) {
    await page.keyboard.press('Tab')
    const here = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? null)
    if (here === name) return
  }
  throw new Error(`Tab never reached "${name}" in ${MAX_TABS} presses`)
}

async function analyzeFromTheKeyboard(page: Page) {
  await page.goto('/?type=peak&poly=-121.9,47.4;-121.7,47.4;-121.7,47.55')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const analyze = page.getByRole('button', { name: 'Analyze', exact: true })
  await analyze.focus()
  await page.keyboard.press('Enter')
  // The tests read a row's links and Tab through its controls, so not
  // before the rows are ranked.
  await expectRanked(page)
  return analyze
}

test('the keyboard comes back to Analyze after a run', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const analyze = await analyzeFromTheKeyboard(page)
  // Disabled under the press while the run was up, and handed back after,
  // though the report closes the panel (record 0356): the button pressed is
  // still on the map.
  await expect(analyze).toBeFocused()
})

test('a value link is named by its value and described', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await analyzeFromTheKeyboard(page)
  // The value is the link's name, and the sentence its description.
  const value = resultRows(page).first().locator('a[href*="windy.com"]').first()
  await expect(value).toHaveAccessibleName((await value.textContent()) ?? '')
  await expect(value).toHaveAccessibleDescription(/ on Windy\. Opens in a new tab\.$/)
})

test("Tab reaches a row's remove and shows it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await analyzeFromTheKeyboard(page)
  // Hidden with `invisible`, the remove was never a Tab stop. The walk starts
  // from Analyze, where the run hands the keyboard back.
  const remove = `Remove ${DESTINATION_NAMES[0]}`
  await tabUntil(page, remove)
  const button = page.getByRole('button', { name: remove })
  await expect(button).toBeFocused()
  expect(await button.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
})

test('the drawer leaves the Tab order when it closes, and each way through hands the keyboard on', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  // The card shuts from the button that opened it, the search pill's left
  // end, which stays and keeps the keyboard as a disclosure does (PR 1048).
  const card = page.locator('aside')
  const open = page.getByRole('button', { name: /^Open controls/ })
  await open.focus()
  await page.keyboard.press('Enter')
  // Shut, the card hides everything, so none of it is a Tab stop (record
  // 0363).
  await expect(card).toBeHidden()
  await expect(open).toBeFocused()
  await expect(open).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Enter')
  await expect(card).toBeVisible()
  await expect(open).toBeFocused()
  await expect(open).toHaveAttribute('aria-expanded', 'true')
  // A keyboard inside the card goes back to the button as it shuts.
  await card.getByRole('button', { name: /^Metrics/ }).focus()
  await open.dispatchEvent('click')
  await expect(card).toBeHidden()
  await expect(open).toBeFocused()
})

test('the first Tab offers the skip link, which shows and lands on the main landmark', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const skip = page.getByRole('link', { name: 'Skip to map' })
  expect(await skip.evaluate((el) => getComputedStyle(el).opacity)).toBe('0')
  await page.locator('body').focus()
  await page.keyboard.press('Tab')
  await expect(skip).toBeFocused()
  expect(await skip.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  expect(new URL(page.url()).hash).toBe('')
})

test('a results bar popover takes the keyboard in and gives it back', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await analyzeFromTheKeyboard(page)
  const columns = page.getByRole('button', { name: 'Choose which columns to display' })
  await columns.focus()
  await page.keyboard.press('Enter')
  await expect(columns).toHaveAttribute('aria-expanded', 'true')
  const inside = await page.evaluate(() => document.activeElement?.closest('[style*="position: fixed"]') !== null)
  expect(inside).toBe(true)
  await page.keyboard.press('Escape')
  await expect(columns).toHaveAttribute('aria-expanded', 'false')
  await expect(columns).toBeFocused()
})
