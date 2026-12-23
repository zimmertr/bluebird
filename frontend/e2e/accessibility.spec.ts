import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { test, expect, answerAirAt, drawRing, expectRanked, resultRows, DESTINATION_NAMES } from './fixtures'

// Serious and critical fail the test. Minor and moderate are logged on the
// test's annotations, so they are visible in the report without gating.
const GATING = new Set(['serious', 'critical'])

// Serious violations accepted for now, each matched by its rule and the text
// of the node it lands on, so a new node failing the same rule still fails
// the test. An entry that stops matching fails the test too, so the list can
// only shrink along with a fix. Each entry names the issue that fixes it.
const KNOWN: { rule: string; html: string; why: string }[] = []

async function audit(page: Page, state: string, seen: Set<string>) {
  // Park the pointer: a hovered accent button is the one state CLAUDE.md
  // records as deliberately under AA, and a click leaves the pointer on it.
  await page.mouse.move(0, 0)
  // The accent's hover fades out over a transition, and axe reads the colour
  // mid-fade. Finite animations on the clock only: MapLibre and the spinners
  // may loop, and the panel's scroll shadows run on a scroll timeline, whose
  // progress is the scroll position and which never finishes (#687).
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.timeline === document.timeline)
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  test.info().annotations.push({
    type: `axe: ${state}`,
    description: violations.length
      ? violations.map((v) => `${v.id} (${v.impact}, ${v.nodes.length} nodes)`).join('; ')
      : 'no violations',
  })
  const unknown: string[] = []
  for (const v of violations.filter((v) => GATING.has(v.impact ?? ''))) {
    for (const node of v.nodes) {
      const known = KNOWN.find((k) => k.rule === v.id && node.html.includes(k.html))
      if (known) seen.add(known.html)
      else unknown.push(`${v.id}: ${node.target.join(' ')}: ${node.failureSummary ?? ''}`)
    }
  }
  expect.soft(unknown, `serious or critical axe violations with the ${state}`).toEqual([])
}

// Both themes (#706): the same five states, the light one opened the way a
// returning reader's browser opens it, with the theme already stored, so
// `theme.js` paints it before the app mounts. The result card follows the
// theme too (#740), so its colours are audited on each card.
for (const theme of ['dark', 'light'] as const) {
  test(`axe finds nothing serious on the panel, the results, a result card, or a popover in the ${theme} theme`, async ({
    page,
  }) => {
    if (theme === 'light') {
      await page.addInitScript(() => localStorage.setItem('bluebird_forecast_theme', 'light'))
    }
    const seen = new Set<string>()
    await page.goto('/')
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.dataset.theme ?? 'dark')).toBe(theme)
    await audit(page, `${theme}: panel open`, seen)

    // Drawn first: the types are greyed until there is a ring to search.
    await drawRing(page)
    await page.getByRole('checkbox', { name: 'Peaks', exact: true }).check()
    await page.getByRole('button', { name: 'Analyze' }).click()
    // The ranked table is the state audited, and a pending row's centring
    // opens no card.
    await expectRanked(page)
    await audit(page, `${theme}: results open`, seen)

    await page.getByRole('button', { name: `Center map on ${DESTINATION_NAMES[0]}` }).click()
    await expect(page.locator('.maplibregl-popup:not([data-popup-leaving])')).toContainText(DESTINATION_NAMES[0])
    await audit(page, `${theme}: result card open`, seen)

    await page.getByRole('button', { name: 'Layers' }).click()
    await expect(page.getByText('Forecast player')).toBeVisible()
    await audit(page, `${theme}: layers popover open`, seen)

    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Show summary only' }).click()
    await expect(page.locator('[data-results-summary] p').first()).toBeVisible()
    await audit(page, `${theme}: summary open`, seen)

    expect(KNOWN.filter((k) => !seen.has(k.html)).map((k) => k.why), 'known violations that no longer occur').toEqual([])
  })
}

// Unhealthy air's triangle, on the three surfaces that draw it (#1134, record
// 0489), in each theme: the table's one AQI column of a single hour, the
// marker's card, and the Summary's label with its popup.
for (const theme of ['dark', 'light'] as const) {
  test(`unhealthy air is warned of in the table, on a card and in the Summary, in the ${theme} theme`, async ({ page }) => {
    if (theme === 'light') {
      await page.addInitScript(() => localStorage.setItem('bluebird_forecast_theme', 'light'))
    }
    // Registered after the fixture's, so it answers first.
    await page.route('https://air-quality-api.open-meteo.com/**', answerAirAt(162))
    const seen = new Set<string>()
    await page.goto('/')
    await expect(page.locator('.maplibregl-canvas')).toBeVisible()
    await drawRing(page)
    await page.getByRole('checkbox', { name: 'Peaks', exact: true }).check()
    await page.getByRole('button', { name: 'Analyze' }).click()
    await expectRanked(page)

    // The table: the triangle before the number, the category after it and out of sight.
    const cell = resultRows(page).first().locator('td', { hasText: '162' })
    await expect(cell.locator('svg')).toHaveCount(1)
    await expect(cell).toHaveText('162 Unhealthy')
    await audit(page, `${theme}: unhealthy air in the table`, seen)

    await page.getByRole('button', { name: `Center map on ${DESTINATION_NAMES[0]}` }).click()
    const card = page.locator('.maplibregl-popup:not([data-popup-leaving])')
    await expect(card).toContainText(DESTINATION_NAMES[0])
    const number = card.locator('td', { hasText: '162' })
    await expect(number.locator('svg')).toHaveCount(1)
    await expect(number).toContainText('Unhealthy')
    await audit(page, `${theme}: unhealthy air on a card`, seen)

    await page.getByRole('button', { name: 'Show summary only' }).click()
    const label = page.getByRole('button', { name: 'AQI 162', exact: true }).first()
    await expect(label).toBeVisible()
    await label.click()
    await expect(label).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('Unhealthy', { exact: true }).last()).toBeVisible()
    await audit(page, `${theme}: unhealthy air in the Summary`, seen)
  })
}
