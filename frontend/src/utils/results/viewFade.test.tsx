import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PAGE_MS, RESULTS_PANE } from '../../styles'
import { fadeView, leavingView } from './viewFade'

// A desk's results from one view to the next (#956, record 0479): jsdom lays
// nothing out and animates nothing, so both are stood in for and read.
describe('a view fading out over the next', () => {
  const runs: { el: HTMLElement; frames: Keyframe[]; timing: KeyframeAnimationOptions; run: { onfinish: (() => void) | null } }[] = []
  const at = (el: Element, top: number, bottom: number) => {
    el.getBoundingClientRect = () => ({ top, bottom, height: bottom - top, width: 80 }) as DOMRect
  }
  const ROW_PX = 30
  const BAR_PX = 40
  const FOOT_PX = 340
  let sheet: HTMLElement

  /** The results with a bar, a shut chart and a table of `rows`, scrolled `down` rows. */
  function results(rows: number, down = 0) {
    sheet = document.createElement('div')
    sheet.innerHTML =
      '<header>Bar</header><div class="chart">Chart</div>' +
      '<div class="table"><div class="behind" inert>Behind</div><div class="overflow-auto"><table><thead><tr><th>Name</th><th>Score</th></tr></thead><tbody>' +
      Array.from({ length: rows }, (_, i) => `<tr><td>Row ${i}</td><td>${i}</td></tr>`).join('') +
      '</tbody></table></div></div>'
    at(sheet, 0, FOOT_PX)
    at(sheet.querySelector('header')!, 0, BAR_PX)
    at(sheet.querySelector('.chart')!, BAR_PX, BAR_PX)
    at(sheet.querySelector('.table')!, BAR_PX, FOOT_PX)
    sheet.querySelector('.overflow-auto')!.scrollTop = down * ROW_PX
    sheet.querySelectorAll('tbody tr').forEach((row, i) => at(row, BAR_PX + (i - down) * ROW_PX, BAR_PX + (i - down + 1) * ROW_PX))
    sheet.querySelectorAll('td').forEach((cell) => at(cell, 0, ROW_PX))
  }
  const names = (view: Element) =>
    [...view.querySelectorAll('tbody tr')].map((row) => (row.firstElementChild ? row.firstElementChild.textContent : (row as HTMLElement).style.height))

  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value(this: HTMLElement, frames: Keyframe[], timing: KeyframeAnimationOptions) {
        const run = { onfinish: null }
        runs.push({ el: this, frames, timing, run })
        return run
      },
    })
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value(this: HTMLElement, to: ScrollToOptions) {
        this.scrollTop = to.top!
      },
    })
  })
  afterEach(() => {
    runs.length = 0
    for (const name of ['animate', 'scrollTo']) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name]
    vi.unstubAllGlobals()
  })

  it('copies what is on screen under the bar, and lays the copy over the next view until it has faded', () => {
    results(3)
    const leaving = leavingView(sheet)!
    sheet.querySelector('.table')!.textContent = 'Next'
    fadeView(sheet, leaving)
    expect(sheet.lastElementChild).toBe(leaving)
    expect(leaving.className).toBe(RESULTS_PANE.leaving)
    expect([leaving.style.top, leaving.style.height]).toEqual([`${BAR_PX}px`, `${FOOT_PX - BAR_PX}px`])
    expect([leaving.inert, leaving.getAttribute('aria-hidden')]).toEqual([true, 'true'])
    // Neither the shut chart nor what is kept behind the view.
    expect(names(leaving)).toEqual(['Row 0', 'Row 1', 'Row 2'])
    expect(leaving.textContent).not.toMatch(/Bar|Chart|Behind/)
    expect(runs).toHaveLength(1)
    expect(runs[0].frames.map((f) => f.opacity)).toEqual([1, 0])
    expect(runs[0].timing).toMatchObject({ duration: PAGE_MS, easing: 'ease-out' })
    runs[0].run.onfinish!()
    expect(sheet.lastElementChild!.textContent).toBe('Next')
  })

  // A thousand rows copied would hold the press.
  it('copies the rows in view alone, with room for the rest, at their place and in their stripes', () => {
    results(1000, 20)
    const leaving = leavingView(sheet)!
    fadeView(sheet, leaving)
    // Row 20 is the first in view: an even count of rows over it, in two.
    expect(names(leaving)).toEqual([
      '600px', '0px', ...Array.from({ length: 10 }, (_, i) => `Row ${20 + i}`), '29100px',
    ])
    expect(leaving.querySelector('.overflow-auto')!.scrollTop).toBe(600)
    const table = leaving.querySelector('table')!
    expect(table.style.tableLayout).toBe('fixed')
    expect([...table.querySelectorAll('col')].map((col) => col.style.width)).toEqual(['80px', '80px'])
  })

  // The table behind Summary is skipped by the browser, which any question
  // about its layout would undo.
  it('asks nothing of what is kept behind the view', () => {
    results(2)
    const behind = sheet.querySelector('.behind')!
    behind.innerHTML = '<div class="overflow-auto">Kept</div>'
    const asked = vi.fn(() => 0)
    for (const box of [behind, behind.firstElementChild!]) Object.defineProperty(box, 'scrollTop', { get: asked })
    leavingView(sheet)
    expect(asked).not.toHaveBeenCalled()
  })

  it('drops a view still fading when the next press comes, and leaves it out of the copy', () => {
    results(2)
    fadeView(sheet, leavingView(sheet)!)
    const next = leavingView(sheet)!
    expect(sheet.querySelector('[data-leaving]')).toBeNull()
    expect(names(next)).toEqual(['Row 0', 'Row 1'])
    const drop = fadeView(sheet, next)
    drop()
    expect(sheet.querySelector('[data-leaving]')).toBeNull()
  })

  it('moves nothing for a reader who asked for less motion', () => {
    results(2)
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }))
    expect(leavingView(sheet)).toBeNull()
    expect(leavingView(null)).toBeNull()
  })
})
