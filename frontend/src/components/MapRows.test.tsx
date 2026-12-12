import { createRef, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import MapRows from './MapRows'
import type { SearchBoxHandle } from './SearchBox'
import { render } from '../testSupport/render'
import { DESK_CARD, MAP_CHIP_SUMMARY_REST, MAP_CHIP_SUMMARY_TEXT, MAP_PILL_RULE, MAP_ROWS, MENU_MS, MENU_TRIGGER } from '../styles'

// The search has a suite of its own; what this one needs from it is the
// report that the field has the keyboard, which steps the chip row aside, and
// whether it is told to keep the keyboard after a pick, and the lead it
// stands at its left end (a desk's controls button, PR 1048).
vi.mock('./SearchBox', () => ({
  default: (props: { onExpandedChange: (expanded: boolean) => void; keepFocus?: boolean; lead?: ReactNode }) => (
    <>
      <div data-testid="pill">{props.lead}</div>
      <button data-keep={String(props.keepFocus === true)} onClick={() => props.onExpandedChange(true)}>
        Search
      </button>
      <button onClick={() => props.onExpandedChange(false)}>Leave</button>
    </>
  ),
}))

function rows(over: Partial<Parameters<typeof MapRows>[0]> = {}) {
  return (
    <MapRows
      searchBoxRef={createRef<SearchBoxHandle>()}
      onSearchSelect={() => {}}
      searchLists={{ added: [], onAdd: () => {} }}
      searchView={() => null}
      onLocateSlot={() => {}}
      onTerrainSlot={() => {}}
      onCompassSlot={() => {}}
      desk={false}
      sidebarOpen={false}
      onOpenControls={() => {}}
      onCloseControls={() => {}}
      controlsSummary={{ window: 'Current', model: 'NOAA GFS', more: '' }}
      layers={<button>Layers</button>}
      legend={<button>Legend</button>}
      {...over}
    />
  )
}

describe('MapRows', () => {
  // The summary chip opens the panel under the name the panel's own button
  // carried, followed by the summary it shows (WCAG 2.5.3).
  it('opens the panel from the summary chip, which carries the summary', () => {
    const onOpenControls = vi.fn()
    render(rows({ onOpenControls }))
    const chip = screen.getByRole('button', { name: 'Open controls: Current NOAA GFS' })
    // The window, a dot, then the model, the dot alone in quieter ink (PR
    // 1048; TJ, 2026-12-11). The dot is hidden from a screen reader, which
    // hears the button's name.
    expect(screen.getByText('Current').className).toBe(MAP_CHIP_SUMMARY_TEXT)
    expect(screen.getByText('NOAA GFS').className).toBe(MAP_CHIP_SUMMARY_REST.model)
    const dot = screen.getByText('NOAA GFS').previousElementSibling!
    expect(dot.textContent).toBe('·')
    expect(dot.getAttribute('aria-hidden')).toBe('true')
    expect(dot.className).toBe(MAP_CHIP_SUMMARY_REST.dot.rest)
    expect(dot.previousElementSibling).toBe(screen.getByText('Current'))
    fireEvent.click(chip)
    expect(onOpenControls).toHaveBeenCalledOnce()
  })

  // A long model's name is what gives way, and the compared count after it
  // stays whole, so a cut name still says `+1` (TJ, 2026-12-11).
  it('keeps the compared count apart from the name the words cut', () => {
    render(rows({ controlsSummary: { window: 'Dec 11–13', model: 'Meteo-France ARPEGE', more: '+1' } }))
    screen.getByRole('button', { name: 'Open controls: Dec 11–13 Meteo-France ARPEGE +1' })
    const name = screen.getByText('Meteo-France ARPEGE')
    expect(name.className).toBe(MAP_CHIP_SUMMARY_REST.model)
    expect(name.nextElementSibling!.textContent).toBe('+1')
    expect(name.nextElementSibling!.className).toBe(MAP_CHIP_SUMMARY_REST.more)
  })

  // A phone's chip lowers the Controls sheet it raised, lit while it is up.
  it('lowers a phone\'s Controls sheet from the same chip', () => {
    const onCloseControls = vi.fn()
    render(rows({ sidebarOpen: true, onCloseControls }))
    const chip = screen.getByRole('button', { name: /^Open controls/ })
    expect(chip.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(chip)
    expect(onCloseControls).toHaveBeenCalledOnce()
  })

  // Legend before Layers, so the card open by default hangs over the map's
  // left edge (TJ, 2026-10-18).
  it('stands the Legend and Layers chips it is handed after the summary', () => {
    render(rows())
    const names = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)
    expect(names.slice(-3)).toEqual(['Open controls: Current NOAA GFS', 'Legend', 'Layers'])
  })

  // A phone's Analyze is the floating button at the map's foot (record
  // 0135), so its rows carry none.
  it("carries no Analyze on a phone", () => {
    render(rows())
    expect(screen.queryByRole('button', { name: /^Analyz/ })).toBeNull()
  })

  // The chips stand while the search is open, at either width (the
  // maintainer, 2026-12-10): the list hangs over them. Hiding them left a
  // desk, which keeps the keyboard after a pick, without Legend and Layers
  // until a press elsewhere.
  it('keeps the chips while the search is open', () => {
    render(rows())
    const chips = screen.getByRole('button', { name: /^Open controls/ }).parentElement!
    const before = chips.className
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(chips.className).toBe(before)
    expect(chips.className).not.toContain('hidden')
  })

  // The search is the map's bar at every width (PR 1048), and a desk's
  // keeps the keyboard after a pick.
  it('carries the search at both widths, keeping the keyboard at a desk', () => {
    const { rerender } = render(rows())
    expect(screen.getByRole('button', { name: 'Search' }).dataset.keep).toBe('false')
    rerender(rows({ desk: true }))
    expect(screen.getByRole('button', { name: 'Search' }).dataset.keep).toBe('true')
  })

  it('hands up the slot the map stands its locate button in', () => {
    const onLocateSlot = vi.fn()
    render(rows({ onLocateSlot }))
    expect(onLocateSlot).toHaveBeenCalledWith(expect.any(HTMLDivElement))
  })

  // A phone's 3D button, in the search row beside the locate button (#799),
  // and so out of the chip row.
  it('hands up the 3D button\'s slot in the search row, before the locate button\'s', () => {
    const onTerrainSlot = vi.fn()
    const onLocateSlot = vi.fn()
    render(rows({ onTerrainSlot, onLocateSlot }))
    const slot = onTerrainSlot.mock.calls[0][0] as HTMLDivElement
    const locate = onLocateSlot.mock.calls[0][0] as HTMLDivElement
    expect(slot.parentElement).toBe(locate.parentElement)
    expect(slot.nextElementSibling).toBe(locate)
    expect(slot.parentElement).not.toBe(screen.getByRole('button', { name: /^Open controls/ }).parentElement)
  })

  // A phone's compass, at the chip row's right end under the locate button
  // (record 0147).
  it('hands up the compass\'s slot at the end of a phone\'s chip row', () => {
    const onCompassSlot = vi.fn()
    render(rows({ onCompassSlot }))
    const slot = onCompassSlot.mock.calls[0][0] as HTMLDivElement
    expect(slot.parentElement).toBe(screen.getByRole('button', { name: /^Open controls/ }).parentElement)
    expect(slot.parentElement!.lastElementChild).toBe(slot)
  })

  // The chip stands in for the Controls sheet's Done, so it takes the
  // keyboard when the sheet shuts under it (#576).
  it('takes the keyboard back when a phone\'s sheet shuts', () => {
    const page = (open: boolean) => (
      <>
        <div inert={!open}>
          <button>Done</button>
        </div>
        {rows({ sidebarOpen: open })}
      </>
    )
    const { rerender } = render(page(true))
    screen.getByRole('button', { name: 'Done' }).focus()
    rerender(page(false))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Open controls/ }))
  })
})

describe('MapRows under a full-screen sheet', () => {
  // A full-screen results sheet stands over the rows (#837): they stay where
  // they are, mounted so the map keeps its slots, and out of reach.
  it('goes out of reach while covered, and keeps its slots', () => {
    const onLocateSlot = vi.fn()
    const { container, rerender } = render(rows({ onLocateSlot }))
    const stack = container.firstElementChild as HTMLElement
    expect(stack.hasAttribute('inert')).toBe(false)
    rerender(rows({ onLocateSlot, covered: true }))
    expect(stack.hasAttribute('inert')).toBe(true)
    expect(onLocateSlot).toHaveBeenCalledTimes(1)
  })
})

describe('MapRows at a desk', () => {
  // A desk's controls button is the search pill's left end (PR 1048, the
  // maintainer, 2026-12-11), so it and the card it drops share one left
  // edge. It stands whether the card is open or shut, opens and shuts it,
  // and lights while it is open.
  it("stands the controls button at the search pill's left end, which opens and shuts the card", () => {
    const onOpenControls = vi.fn()
    const onCloseControls = vi.fn()
    const { rerender } = render(rows({ desk: true, sidebarOpen: false, onOpenControls, onCloseControls }))
    const button = screen.getByRole('button', { name: 'Open controls: Current NOAA GFS' })
    expect(button.className).toBe(MENU_TRIGGER.lead)
    expect(screen.getByTestId('pill').contains(button)).toBe(true)
    expect(button.getAttribute('aria-expanded')).toBe('false')
    // A chevron after the words, as Legend's and Layers' chips carry: the
    // button is the card's one way open and shut (PR 1048).
    expect(button.querySelectorAll('svg')).toHaveLength(2)
    // The rule between the pill's halves shows while the button is not lit,
    // and keeps its place while it is, so the field never moves.
    const rule = screen.getByTestId('pill').querySelector(`[class="${MAP_PILL_RULE.rest}"]`)
    expect(rule).not.toBeNull()
    fireEvent.click(button)
    expect(onOpenControls).toHaveBeenCalledOnce()
    rerender(rows({ desk: true, sidebarOpen: true, onOpenControls, onCloseControls }))
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('NOAA GFS').previousElementSibling!.className).toBe(MAP_CHIP_SUMMARY_REST.dot.open)
    expect(rule!.className).toBe(MAP_PILL_RULE.lit)
    fireEvent.click(button)
    expect(onCloseControls).toHaveBeenCalledOnce()
    // No chip carries the summary at a desk: Legend leads the chip row.
    const chips = screen.getByRole('button', { name: 'Legend' }).parentElement!
    expect(chips.firstElementChild).toBe(screen.getByRole('button', { name: 'Legend' }))
  })

  // While the field has the keyboard or its list is out, the button folds to
  // its ☰ and the search takes the room, named Controls (the maintainer,
  // 2026-12-11); leaving the field brings the words back.
  it('folds the controls button to its glyph while the search is open', () => {
    render(rows({ desk: true }))
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    const folded = screen.getByRole('button', { name: 'Controls' })
    expect(folded.textContent).toBe('')
    expect(folded.querySelectorAll('svg')).toHaveLength(1)
    expect(screen.queryByText('NOAA GFS')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }))
    expect(screen.getByRole('button', { name: 'Open controls: Current NOAA GFS' })).toBe(folded)
  })

  // A phone's pill carries no lead: its summary is the chip row's first chip.
  it("leaves a phone's pill to the search", () => {
    render(rows())
    expect(screen.getByTestId('pill').childElementCount).toBe(0)
  })

  // A desk's controls card stands under the search bar (record 0363, PR
  // 1048), the two one column at the head of the rows, the search row raised
  // over the card so its list is never painted over. The chips stand beside
  // the column whenever the card is open, whatever its height (record 0389).
  it("stands a desk's card under the search bar, with the chips beside them while it is open", () => {
    const card = () => <aside data-testid="card" />
    const { container, rerender } = render(rows({ desk: true, sidebarOpen: true, card }))
    const stack = container.firstElementChild as HTMLElement
    const lead = stack.firstElementChild as HTMLElement
    expect(lead.className).toBe(MAP_ROWS.lead)
    const searchRow = screen.getByRole('button', { name: 'Search' }).closest(`[class="${MAP_ROWS.row}"]`)
    expect(lead.firstElementChild).toBe(searchRow)
    expect(searchRow!.nextElementSibling).toBe(screen.getByTestId('card'))
    expect(searchRow!.hasAttribute('data-map-overlay')).toBe(true)
    expect(stack.className).toContain(DESK_CARD.stackOpen)
    // The rows publish where they end for the legend's card: the chip row
    // alone, and the wider map it clears the player on.
    expect(stack.style.getPropertyValue('--legend-rows')).toBe('44px')
    expect(stack.style.getPropertyValue('--legend-line')).toBe('1672px')
    const chips = screen.getByRole('button', { name: 'Legend' }).parentElement!
    expect(chips.className).toBe(MAP_ROWS.chips)
    // The card and the chip row are each a surface a popup keeps clear of,
    // and the stack around them is none: the corner under the chips is the
    // map's (`AppDrawer` marks the card).
    expect(stack.hasAttribute('data-map-overlay')).toBe(false)
    expect(chips.hasAttribute('data-map-overlay')).toBe(true)

    // Shut, the card hides itself (`AppDrawer`), and Legend leads the chip
    // row under the search bar, the button that opens the card again being
    // the bar's left end.
    rerender(rows({ desk: true, sidebarOpen: false, card }))
    expect(stack.className).not.toContain(DESK_CARD.stackOpen)
    expect(stack.style.getPropertyValue('--legend-rows')).toBe('')
    expect(chips.firstElementChild).toBe(screen.getByRole('button', { name: 'Legend' }))
    expect(searchRow!.contains(screen.getByRole('button', { name: /^Open controls/ }))).toBe(true)
  })

  // The chips move the moment the card opens or shuts, and glide from where
  // they stood over the card's own 150ms rather than jumping (record 0412).
  it('glides the chips to their new place as the card opens and shuts', () => {
    const card = () => <aside data-testid="card" />
    const animate = vi.fn()
    const place = { left: 0, top: 44 }
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ left: place.left, top: place.top }) as DOMRect,
    )
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate })
    try {
      const { container, rerender } = render(rows({ desk: true, sidebarOpen: false, card }))
      const stack = container.firstElementChild as HTMLElement
      expect(animate).not.toHaveBeenCalled()
      Object.assign(place, { left: 404, top: 0 })
      rerender(rows({ desk: true, sidebarOpen: true, card }))
      expect(stack.className).toContain(DESK_CARD.stackOpen)
      expect(animate).toHaveBeenLastCalledWith(
        [{ transform: 'translate(-404px, 44px)' }, { transform: 'none' }],
        { duration: MENU_MS, easing: 'ease-out' },
      )
      // Shut, the row turns at once, with no wait for the card's fade.
      Object.assign(place, { left: 0, top: 44 })
      rerender(rows({ desk: true, sidebarOpen: false, card }))
      expect(stack.className).not.toContain(DESK_CARD.stackOpen)
      expect(animate).toHaveBeenLastCalledWith(
        [{ transform: 'translate(404px, -44px)' }, { transform: 'none' }],
        { duration: MENU_MS, easing: 'ease-out' },
      )
      expect(animate).toHaveBeenCalledTimes(2)
    } finally {
      delete (HTMLElement.prototype as { animate?: unknown }).animate
      vi.restoreAllMocks()
    }
  })

  // With no card the rows are one surface, as on a phone.
  it('marks the stack as the one surface a popup keeps clear of where it holds no card', () => {
    const { container } = render(rows())
    expect((container.firstElementChild as HTMLElement).hasAttribute('data-map-overlay')).toBe(true)
    expect(screen.getByRole('button', { name: 'Legend' }).parentElement!.hasAttribute('data-map-overlay')).toBe(false)
  })

  // A desk's Analyze stands at the chip row's end, after Layers, whether the
  // card is open or shut (record 0377).
  it('stands the Analyze it is handed after Layers, the card open or shut', () => {
    for (const sidebarOpen of [false, true]) {
      const { unmount } = render(rows({ desk: true, sidebarOpen, analyze: <button>Analyze</button> }))
      const names = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)
      expect(names.slice(-3)).toEqual(['Legend', 'Layers', 'Analyze'])
      expect(screen.getByRole('button', { name: 'Analyze' }).parentElement).toBe(
        screen.getByRole('button', { name: 'Layers' }).parentElement,
      )
      unmount()
    }
  })

  it('keeps Legend and Layers while the panel is open', () => {
    render(rows({ desk: true, sidebarOpen: true }))
    const names = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)
    expect(names.slice(-2)).toEqual(['Legend', 'Layers'])
  })

  // A desk's map buttons stand in the map's top-right corner with the zoom
  // pair (record 0174), so its rows hand up no slot for either.
  it('hands up no slot for the locate button, the 3D button or the compass', () => {
    const onLocateSlot = vi.fn()
    const onTerrainSlot = vi.fn()
    const onCompassSlot = vi.fn()
    render(rows({ desk: true, onLocateSlot, onTerrainSlot, onCompassSlot }))
    expect(onLocateSlot).not.toHaveBeenCalledWith(expect.any(HTMLDivElement))
    expect(onTerrainSlot).not.toHaveBeenCalledWith(expect.any(HTMLDivElement))
    expect(onCompassSlot).not.toHaveBeenCalledWith(expect.any(HTMLDivElement))
  })

  // Closing the panel makes it inert under a keyboard inside it, and the
  // button that opens it takes the focus (#576).
  it('takes the keyboard when the panel it reopens closes under it', () => {
    const page = (open: boolean) => (
      <>
        <aside inert={!open}>
          <button>Forecast</button>
        </aside>
        {rows({ desk: true, sidebarOpen: open })}
      </>
    )
    const { rerender } = render(page(true))
    screen.getByRole('button', { name: 'Forecast' }).focus()
    rerender(page(false))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Open controls/ }))
  })

  // The reader left the focus where it was, say by pressing the map: the
  // panel closing then leaves the page as they left it.
  it('takes nothing when the focus was not lost', () => {
    const { rerender } = render(rows({ desk: true, sidebarOpen: true }))
    const layers = screen.getByRole('button', { name: 'Layers' })
    layers.focus()
    layers.blur()
    rerender(rows({ desk: true, sidebarOpen: false }))
    expect(document.activeElement).toBe(document.body)
  })
})
