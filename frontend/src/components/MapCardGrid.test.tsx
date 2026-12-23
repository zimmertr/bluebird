import type { ComponentProps } from 'react'
import { describe, expect, it } from 'vitest'
import MapCardGrid from './MapCardGrid'
import { cardHandlers, pointer } from '../testSupport/domPopup'
import { render } from '../testSupport/render'
import { AGGREGATE } from '../metrics'
import { CARD_TEXT, SR_ONLY, SWATCH_LEVELS } from '../styles'
import {
  GRID_AGG_ATTR,
  GRID_COMPACT_INSET_PX,
  GRID_COMPACT_LABEL_GAP_PX,
  GRID_EDGE_ATTR,
  GRID_INSET_PX,
  GRID_LABEL_GAP_PX,
  GRID_RANKED_COLOR,
  INK_COLOR,
  LABEL_COLOR,
  POPUP_TINT_ATTR,
} from '../utils/popup/popupChrome'
import type { PopupGrid, PopupGridCell } from '../utils/popup/popupRows'

type Props = ComponentProps<typeof MapCardGrid>
const cell = (text: string, over: Partial<PopupGridCell> = {}): PopupGridCell => ({ text, href: null, ranked: false, tint: null, ...over })
const WIND: PopupGrid = {
  columns: [AGGREGATE.minimum, AGGREGATE.maximum],
  rows: [{ kind: 'aggregates', label: 'Wind (mph)', cells: [cell('3.2'), cell('41.8')] }],
}

function draw(grid: PopupGrid, over: Partial<Props> = {}) {
  const handlers = cardHandlers()
  const { container } = render(
    <MapCardGrid grid={grid} compact={false} widths={{}} onHeadDown={handlers.onHeadDown} onEdgeDown={handlers.onEdgeDown} {...over} />,
  )
  const all = (selector: string) => [...container.querySelectorAll<HTMLElement>(selector)]
  return { handlers, all, one: (selector: string) => all(selector)[0] }
}
const numbers = 'td.text-right'

// The grid's numbers and bands (TJ, 2026-10-08). Every colour on the card is
// measured in both themes in `styles.test.ts`.
describe('MapCardGrid', () => {
  // A ranked family's number carries the table's fill and both themes' inks,
  // and takes its colour from the one `map.css` picks (#740); a ranked number
  // with no colour keeps the slate step.
  it('paints a coloured number with the fill and both inks it carries', () => {
    const tint = { fill: 'rgba(1, 2, 3, 0.2)', ink: { dark: 'rgb(4,5,6)', light: 'rgb(7,8,9)' } }
    const { all } = draw({
      columns: [AGGREGATE.minimum, AGGREGATE.maximum],
      rows: [
        { kind: 'aggregates', label: 'Wind (mph)', cells: [cell('3.2', { tint }), cell('41.8', { ranked: true, tint })] },
        { kind: 'value', label: 'AQI', cell: cell('24', { ranked: true }) },
      ],
    })
    const tinted = all(`td[${POPUP_TINT_ATTR}]`)
    expect(tinted.map((td) => td.textContent)).toEqual(['3.2', '41.8'])
    for (const { style } of tinted) {
      expect(style.background).toBe(tint.fill)
      expect([style.getPropertyValue('--tint-dark'), style.getPropertyValue('--tint-light')]).toEqual([tint.ink.dark, tint.ink.light])
      expect(style.color).toBe('var(--popup-tint)')
    }
    expect(all(numbers).filter((td) => td.style.background === GRID_RANKED_COLOR).map((td) => td.textContent)).toEqual(['24'])
  })

  // The number the report ranks by is bold on a cell one step past its column
  // (TJ, 2026-10-08). The values' grey reads 3.94:1 there in dark, so its
  // number takes the ink.
  it('marks the ranked number bold on its own shade, in the ink', () => {
    const { all } = draw({ ...WIND, rows: [{ kind: 'aggregates', label: 'Wind (mph)', cells: [cell('3.2'), cell('41.8', { ranked: true })] }] })
    const [plain, ranked] = all(numbers)
    expect([plain.style.background, plain.style.color, plain.firstElementChild!.className]).toEqual(['', LABEL_COLOR, CARD_TEXT.value])
    expect([ranked.style.background, ranked.style.color, ranked.firstElementChild!.className]).toEqual([
      GRID_RANKED_COLOR,
      INK_COLOR,
      `${CARD_TEXT.value} ${CARD_TEXT.bold}`,
    ])
  })

  // Key and value part as a section's line does (TJ, 2026-11-04). The colour
  // stands on the cell, so a linked number and its underline take it too.
  it('sets its heads in the ink at 600 and its values in the grey, a linked one included', () => {
    const { all } = draw({
      ...WIND,
      rows: [{ kind: 'aggregates', label: 'Wind (mph)', cells: [cell('3.2'), cell('41.8', { href: 'https://example.com' })] }],
    })
    const heads = all('th')
    expect(heads.map((th) => th.textContent)).toEqual(['Min', 'Max', 'Wind (mph)'])
    for (const th of heads) {
      expect(th.style.color).toBe(INK_COLOR)
      expect(th.className.split(' ')).toContain(CARD_TEXT.bold)
    }
    for (const td of all(numbers)) expect(td.style.color).toBe(LABEL_COLOR)
    expect(all('td a').map((a) => [a.textContent, a.hasAttribute('data-popup-link')])).toEqual([['41.8', true]])
  })

  it('stands a one-value line across Min, Max and Avg and leaves Total empty', () => {
    const { all } = draw({
      columns: [AGGREGATE.minimum, AGGREGATE.maximum, AGGREGATE.average, AGGREGATE.total],
      rows: [{ kind: 'value', label: 'Cloud deck (ft)', cell: cell('≥30,000') }],
    })
    expect(all('tbody td').map((td) => [td.getAttribute('colspan'), td.textContent])).toEqual([
      ['3', '≥30,000'],
      [null, ''],
    ])
  })

  // Every number and every family's label stays on one line: the card is sized
  // for the widest. A one-value line's longer label may break instead.
  it('never wraps a number or a family label', () => {
    const { all } = draw({ ...WIND, rows: [...WIND.rows, { kind: 'value', label: 'Cloud deck (ft)', cell: cell('≥30,000') }] })
    for (const td of all(numbers)) expect(td.className.split(' ')).toContain('whitespace-nowrap')
    expect(all('th[scope="row"]').map((th) => th.className.split(' ').includes('whitespace-nowrap'))).toEqual([true, false])
  })

  it('narrows every band and the label gap when asked', () => {
    const pads = (compact: boolean) => {
      const { one } = draw(WIND, { compact })
      return [one(numbers).style.padding, one('th[scope="col"]').style.padding, one('th[scope="row"]').style.padding]
    }
    expect(pads(false)).toEqual([`1px ${GRID_INSET_PX}px`, `1px ${GRID_INSET_PX}px`, `1px ${GRID_LABEL_GAP_PX}px 1px 0px`])
    // The page writes an inset that matches the 1px over it as one number.
    expect(GRID_COMPACT_INSET_PX).toBe(1)
    expect(pads(true)).toEqual(['1px', '1px', `1px ${GRID_COMPACT_LABEL_GAP_PX}px 1px 0px`])
  })

  it('heads nothing where every family is one number', () => {
    const { all } = draw({ columns: [], rows: [{ kind: 'value', label: 'AQI', cell: cell('24') }] })
    expect(all('thead')).toEqual([])
    expect(all('tbody td').map((td) => td.textContent)).toEqual(['24'])
  })

  // A column a reader sized (TJ 2026-10-30), and the two drags on a head
  // (`map/gridHeads.ts`): the window total is last and is not carried.
  it('wears the width a reader dragged a column to', () => {
    const { one } = draw(WIND, { widths: { [AGGREGATE.maximum]: 80 } })
    expect(one(`th[${GRID_AGG_ATTR}="Max"]`).style.width).toBe('80px')
    expect(one(`th[${GRID_AGG_ATTR}="Min"]`).style.width).toBe('')
  })

  it('hands a press on a head to the carry and one on its edge to the sizing, and carries no total', () => {
    const { handlers, one } = draw({
      columns: [AGGREGATE.minimum, AGGREGATE.total],
      rows: [{ kind: 'aggregates', label: 'Precipitation (in/hr)', cells: [cell('0.000'), cell('0.123')] }],
    })
    pointer(one(`th[${GRID_AGG_ATTR}="Min"]`), 'pointerdown')
    expect(handlers.onHeadDown).toHaveBeenCalledExactlyOnceWith('Min', expect.anything())
    pointer(one(`th[${GRID_AGG_ATTR}="Total"]`), 'pointerdown')
    expect(handlers.onHeadDown).toHaveBeenCalledOnce()
    pointer(one(`th[${GRID_AGG_ATTR}="Total"] [${GRID_EDGE_ATTR}]`), 'pointerdown')
    expect(handlers.onEdgeDown).toHaveBeenCalledExactlyOnceWith('Total', expect.anything())
  })
  // An unhealthy worst hour of air wears the table's triangle before its
  // number and says the EPA's category after it, out of sight (#1134).
  it('draws the warning triangle before a warned number, with its category for a screen reader', () => {
    const grid: PopupGrid = {
      columns: [AGGREGATE.minimum, AGGREGATE.maximum],
      rows: [{ kind: 'aggregates', label: 'AQI', cells: [cell('120'), cell('162', { warned: 'Unhealthy' })] }],
    }
    const { all } = draw(grid)
    const [min, max] = all(numbers)
    expect(min.querySelector('svg')).toBeNull()
    expect(min.textContent).toBe('120')
    const mark = max.querySelector('svg')!
    expect(mark.parentElement!.className.split(' ')).toEqual(expect.arrayContaining(SWATCH_LEVELS.badge.split(' ')))
    // The triangle, the number, then the hidden word.
    expect(max.firstElementChild).toBe(mark.parentElement)
    expect(max.textContent).toBe('162 Unhealthy')
    const said = max.lastElementChild!
    expect(said.className).toBe(SR_ONLY)
    expect(said.textContent).toBe(' Unhealthy')
  })
})
