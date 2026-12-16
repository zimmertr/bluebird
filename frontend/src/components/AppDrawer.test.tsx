import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { type ComponentProps, type ReactNode, createRef } from 'react'
import AppDrawer from './AppDrawer'
import type { MapViewHandle } from './MapView'
import { render } from '../testSupport/render'
import { capabilities, chartMetricsOf, panelMessages } from '../testSupport/fixtures'
import { DEFAULT_SELECTION } from '../utils/calendar/calendar'
import { NO_CONSTRAINTS } from '../utils/constraints'
import { DEFAULT_FAMILY_KEY } from '../metrics'
import type { PanelMessages } from '../hooks/usePanelMessages'
import { DESK_CARD } from '../styles'

vi.mock('./ControlPanel', () => ({
  default: (props: {
    pointSample: boolean
    messages: PanelMessages
    phone?: boolean
    tab?: string
    destinations: object
    card?: { open: boolean; isOpen: (id: string) => boolean; onSection: (id: string) => void }
    theme?: ReactNode
  }) => (
    <div
      data-testid="panel"
      data-phone={String(props.phone)}
      data-tab={String(props.tab)}
      data-messages={String(props.messages.count)}
      data-search={String('onSearchSelect' in props.destinations)}
      data-card={
        props.card
          ? `${props.card.open ? 'open' : 'shut'}:${['destinations', 'forecast', 'metrics'].filter(props.card.isOpen).join(',')}`
          : 'none'
      }
    >
      <span data-testid="sample">{props.pointSample ? 'point' : 'window'}</span>
      {props.card && <button onClick={() => props.card?.onSection('metrics')}>open metrics</button>}
      <footer data-testid="footer">{props.theme}</footer>
    </div>
  ),
}))

const NOOP = () => {}
const DRAW = {
  drawing: false,
  drawPointCount: 0,
  editing: null,
  draftName: '',
  setDraftName: NOOP,
  startArea: NOOP,
  editArea: NOOP,
  removeArea: NOOP,
  doneDrawing: NOOP,
  handleCancelDrawing: NOOP,
}
const INPUTS = {
  areas: [],
  areaNames: [],
  areaKm2s: [],
  draftAreaKm2: null,
  presetLists: { ids: [], add: NOOP, remove: NOOP, rows: [], arriving: false },
  places: [],
  removePlace: NOOP,
  destinationTypes: [],
  setDestinationTypes: NOOP,
  customCsv: '',
  setCustomCsv: NOOP,
  includeUnnamedPeaks: false,
  setIncludeUnnamedPeaks: NOOP,
}
const SELECTION = {
  selection: DEFAULT_SELECTION,
  changeSelection: NOOP,
  forecastModel: 'gfs_seamless',
  changeForecastModel: NOOP,
  comparedModels: [],
  setComparedModels: NOOP,
  panelPointSample: true,
}
const KNOBS = {
  sortBy: 'temp_avg_f' as const,
  setSortBy: NOOP,
  rankDesc: false,
  byScore: false,
  rankByScore: () => {},
  tripHours: 8 as const,
  setTripHours: NOOP,
  setRankDesc: NOOP,
  rowKeys: DEFAULT_FAMILY_KEY,
  constraints: NO_CONSTRAINTS,
  setConstraints: NOOP,
  limit: 200,
  setLimit: NOOP,
  clearFilters: NOOP,
}
const CAPS = { ...capabilities(), settled: true }
const MAP = createRef<MapViewHandle>()
const MESSAGES = panelMessages()

function drawer(open: boolean, onClose = NOOP, over: Partial<ComponentProps<typeof AppDrawer>> = {}) {
  return (
    <AppDrawer
      open={open}
      isDesktop={true}
      sheetHeld={null}
      sheetRestPx={600}
      onSheetHeld={NOOP}
      tab="destinations"
      onTab={NOOP}
      onClose={onClose}
      theme="dark"
      onToggleTheme={NOOP}
      onTutorial={NOOP}
      drawMode={DRAW}
      destinationInputs={INPUTS}
      forecastSelection={SELECTION}
      rankingKnobs={KNOBS}
      chartMetrics={chartMetricsOf()}
      caps={CAPS}
      mapRef={MAP}
      onPointAtMapPois={NOOP}
      onFocusSearch={NOOP}
      onFramePlace={NOOP}
      messages={MESSAGES}
      autoAnalyze={false}
      capabilitiesSettled
      onAutoAnalyze={NOOP}
      {...over}
    />
  )
}

describe('AppDrawer', () => {
  // The search is the map's bar at every width (PR 1048), so neither
  // panel holds one.
  it('puts no search in the panel at either width', () => {
    const { rerender } = render(drawer(true))
    expect(screen.getByTestId('panel').dataset.search).toBe('false')
    rerender(drawer(true, NOOP, { isDesktop: false }))
    expect(screen.getByTestId('panel').dataset.search).toBe('false')
  })

  // The theme button at a desk: one press swaps the theme (record 0422).
  it('hands the panel the theme button at a desk', () => {
    const onToggleTheme = vi.fn()
    render(drawer(true, NOOP, { onToggleTheme }))
    const theme = screen.getByRole('button', { name: 'Switch to light theme' })
    expect(screen.getByTestId('footer').contains(theme)).toBe(true)
    fireEvent.click(theme)
    expect(onToggleTheme).toHaveBeenCalledOnce()
  })

  // The card shuts from the button that opened it, as the legend's does,
  // and carries no close button of its own (PR 1048).
  it('carries no close button of its own at a desk', () => {
    render(drawer(true))
    expect(screen.queryByRole('button', { name: 'Close controls' })).toBeNull()
  })

  // A desk's controls are a card (record 0363) with nothing drawn behind it.
  it('stands as a card at a desk with no backdrop and no sheet', () => {
    const { container } = render(drawer(true))
    expect(container.querySelector('aside')?.previousElementSibling).toBeNull()
    expect(container.querySelector('aside')?.className).toBe(DESK_CARD.card)
    // A popup keeps clear of the card as it does of the map's rows.
    expect(container.querySelector('aside')?.hasAttribute('data-map-overlay')).toBe(true)
    expect(screen.queryByRole('dialog', { name: 'Controls' })).toBeNull()
    expect(screen.getByTestId('panel').dataset.phone).toBe('false')
  })

  // Shut, the card is hidden, and the panel stays mounted so its state and a
  // link's run on open outlive a close.
  it('is hidden when closed and stays mounted', () => {
    const { container, rerender } = render(drawer(true))
    rerender(drawer(false))
    expect(container.querySelector('aside')?.className).toBe('hidden')
    expect(screen.getByTestId('panel')).toBeTruthy()
  })

  // Hidden is out of the Tab order: closed, the drawer once kept some 45
  // stops a keyboard walked through blind (#576). Inert as well, from the
  // close's first frame, so nothing in it holds the keyboard while it fades.
  it('goes inert while closed', () => {
    const { container, rerender } = render(drawer(true))
    expect(container.querySelector('aside')?.hasAttribute('inert')).toBe(false)
    rerender(drawer(false))
    expect(container.querySelector('aside')?.hasAttribute('inert')).toBe(true)
  })

  // The card hands the panel whether it is open, which sections are, and
  // the press that opens or collapses one (record 0363).
  it("hands a desk's panel its card: whether it is open, its open sections and the press", () => {
    const onSection = vi.fn()
    const isSectionOpen = (id: string) => id === 'forecast'
    const { rerender } = render(drawer(true, NOOP, { onSection, isSectionOpen }))
    expect(screen.getByTestId('panel').dataset.card).toBe('open:forecast')
    fireEvent.click(screen.getByRole('button', { name: 'open metrics' }))
    expect(onSection).toHaveBeenCalledExactlyOnceWith('metrics')
    rerender(drawer(false, NOOP, { onSection, isSectionOpen }))
    expect(screen.getByTestId('panel').dataset.card).toBe('shut:forecast')
  })

  // A phone's sheet shows its sections as tabs, so its panel gets no card.
  it('hands a phone\'s panel no card', () => {
    render(drawer(true, NOOP, { isDesktop: false, onSection: NOOP, isSectionOpen: () => true }))
    expect(screen.getByTestId('panel').dataset.card).toBe('none')
  })

  // Shut with the keyboard inside, the card hands it back to the button
  // that opened it (`useExit`), which stands on the map open or shut.
  it('gives the keyboard back to the button that opened it as it shuts', () => {
    const returnRef = createRef<HTMLButtonElement>()
    const page = (open: boolean) => (
      <>
        <button ref={returnRef}>Controls</button>
        {drawer(open, NOOP, { returnRef })}
      </>
    )
    const { rerender } = render(page(true))
    screen.getByRole('button', { name: 'Switch to light theme' }).focus()
    rerender(page(false))
    expect(document.activeElement).toBe(returnRef.current)
  })

  // The Metrics table follows the When selection, not the report.
  it("hands the panel the selection's own point-sample flag", () => {
    render(drawer(true))
    expect(screen.getByTestId('sample').textContent).toBe('point')
  })

  // The messages are App's (record 0377), derived once for the panel and
  // Analyze on the map: the drawer hands them through untouched.
  it('hands the panel the messages it is given', () => {
    const { rerender } = render(drawer(true))
    expect(screen.getByTestId('panel').dataset.messages).toBe('0')
    const two = panelMessages({
      messages: [
        { key: 'map:style', text: 'Map failed.', severity: 'error' },
        { key: 'blocker:dates', text: 'Pick a date.', severity: 'info' },
      ],
    })
    rerender(drawer(true, NOOP, { messages: two }))
    expect(screen.getByTestId('panel').dataset.messages).toBe('2')
  })

  // A phone raises the panel as the Controls sheet (#696; record 0141): the
  // bottom sheet every phone menu is, modal over the dim (record 0207), its
  // height set from where it stands, and mounted for good so the panel keeps
  // its state.
  describe('on a phone', () => {
    const phone = (open: boolean, onClose = NOOP, over: Partial<ComponentProps<typeof AppDrawer>> = {}) =>
      drawer(open, onClose, { isDesktop: false, sheetRestPx: 540, ...over })
    const sheet = () => screen.getByRole('dialog', { name: 'Controls' })
    const dim = () => sheet().previousElementSibling as HTMLElement | null

    // Its tabs stand in the title's place (record 0427), and the panel is
    // told which is up; a desk's card shows all three and is told of none.
    it('heads the sheet with its tabs, and hands the panel the one that is up', async () => {
      const onTab = vi.fn()
      const { user, rerender } = render(phone(true, NOOP, { tab: 'forecast', onTab }))
      expect(screen.getByRole('tab', { name: 'Forecast' }).getAttribute('aria-selected')).toBe('true')
      expect(screen.getByTestId('panel').dataset.tab).toBe('forecast')
      await user.click(screen.getByRole('tab', { name: 'Metrics' }))
      expect(onTab).toHaveBeenCalledExactlyOnceWith('metrics')
      rerender(drawer(true, NOOP, { tab: 'forecast', onTab }))
      expect(screen.queryByRole('tab')).toBeNull()
      expect(screen.getByTestId('panel').dataset.tab).toBe('undefined')
    })

    // A press on a tab is the tab's, never the start of a drag.
    it('does not drag from a tab', () => {
      const onSheetHeld = vi.fn()
      render(phone(true, NOOP, { onSheetHeld }))
      fireEvent.pointerDown(screen.getByRole('tab', { name: 'Metrics' }), { clientY: 500, pointerId: 1 })
      fireEvent.pointerMove(document, { clientY: 300, pointerId: 1 })
      expect(onSheetHeld).not.toHaveBeenCalled()
    })

    it('is a modal sheet titled Controls, the given height, with the phone panel in it', () => {
      const { container } = render(phone(true))
      expect(sheet().getAttribute('aria-modal')).toBe('true')
      expect(sheet().style.height).toBe('540px')
      expect(screen.getByTestId('panel').dataset.phone).toBe('true')
      expect(container.querySelector('aside')).toBeNull()
      // In place rather than portalled, under a sheet opened from inside it.
      expect(container.contains(sheet())).toBe(true)
    })

    // On a phone the button stands in the panel's footer (PR 1048), and
    // opens nothing over the sheet.
    it("hands the theme button to the panel's footer", () => {
      const onToggleTheme = vi.fn()
      render(drawer(true, NOOP, { isDesktop: false, sheetRestPx: 540, onToggleTheme }))
      const theme = screen.getByRole('button', { name: 'Switch to light theme' })
      expect(screen.getByTestId('footer').contains(theme)).toBe(true)
      expect(screen.queryByRole('button', { name: 'Close controls' })).toBeNull()
      fireEvent.click(theme)
      expect(onToggleTheme).toHaveBeenCalledOnce()
    })

    it('closes from Done, from Escape and from a press on the dim', () => {
      const onClose = vi.fn()
      render(phone(true, onClose))
      fireEvent.click(screen.getByRole('button', { name: 'Done' }))
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(dim()!.getAttribute('aria-hidden')).toBe('true')
      fireEvent.click(dim()!)
      expect(onClose).toHaveBeenCalledTimes(3)
    })

    it('slides below the map, drops its dim and goes inert when shut, and stays mounted', () => {
      const { rerender } = render(phone(true))
      expect(sheet().hasAttribute('inert')).toBe(false)
      expect(sheet().className).not.toContain('translate-y-full')
      expect(dim()).not.toBeNull()
      rerender(phone(false))
      expect(sheet().hasAttribute('inert')).toBe(true)
      expect(sheet().className).toContain('translate-y-full')
      expect(dim()).toBeNull()
      expect(screen.getByTestId('panel')).toBeTruthy()
    })

    // Its grip and title drag it the way a menu's do (record 0146), with the
    // heights App holds.
    it('hands App the height a drag on its title holds it at, and its own back on a double press', () => {
      // The gesture reads each press's timeStamp, which jsdom stamps from the
      // clock: frozen, the two presses are a double press by construction
      // rather than by how fast the steps between them ran.
      vi.useFakeTimers({ toFake: ['Date', 'performance'] })
      onTestFinished(() => void vi.useRealTimers())
      // The ceiling is the screen's (record 0291), which jsdom leaves at 768.
      const screenPx = window.innerHeight
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 700 })
      onTestFinished(() => void Object.defineProperty(window, 'innerHeight', { configurable: true, value: screenPx }))
      const onSheetHeld = vi.fn()
      render(drawer(true, NOOP, { isDesktop: false, sheetRestPx: 540, onSheetHeld }))
      const title = screen.getByRole('heading', { name: 'Controls' })
      fireEvent.pointerDown(title, { clientY: 500, pointerId: 1 })
      fireEvent.pointerMove(document, { clientY: 400, pointerId: 1 })
      expect(onSheetHeld).toHaveBeenLastCalledWith({ share: 640 / 700 })
      fireEvent.pointerMove(document, { clientY: 200, pointerId: 1 })
      expect(onSheetHeld).toHaveBeenLastCalledWith({ share: 1 })
      fireEvent.pointerCancel(document, { pointerId: 1 })
      fireEvent.pointerDown(title, { clientY: 500, pointerId: 1 })
      expect(onSheetHeld).toHaveBeenLastCalledWith(null)
    })

    // As a menu sheet does: the keyboard goes into the sheet as it opens,
    // stays inside it, and goes back to the chip that raised it on Done.
    it('takes the keyboard in as it opens, keeps Tab inside, and hands it back as it shuts', () => {
      const onClose = vi.fn()
      const page = (open: boolean) => (
        <>
          <button>Open controls</button>
          {phone(open, onClose)}
        </>
      )
      const { rerender } = render(page(false))
      const chip = screen.getByRole('button', { name: /^Open controls/ })
      chip.focus()
      rerender(page(true))
      expect(document.activeElement).toBe(sheet())
      // The theme button ends the panel's footer (PR 1048), the sheet's last
      // stop, so Tab from it wraps inside the sheet rather than leaving it.
      const theme = screen.getByRole('button', { name: 'Switch to light theme' })
      theme.focus()
      expect(fireEvent.keyDown(document, { key: 'Tab' })).toBe(false)
      expect(document.activeElement).not.toBe(theme)
      expect(sheet().contains(document.activeElement)).toBe(true)
      rerender(page(false))
      expect(document.activeElement).toBe(chip)
      expect(onClose).not.toHaveBeenCalled()
    })

    // A panel step of the tutorial holds the sheet open behind its card,
    // which keeps the keyboard and its own Escape (#536).
    it('leaves the keyboard to the tutorial while it runs', () => {
      const onClose = vi.fn()
      const page = (tourRuns: boolean) => (
        <>
          <button>Next</button>
          {phone(true, onClose, { tourRuns })}
        </>
      )
      const { rerender } = render(page(true))
      const next = screen.getByRole('button', { name: 'Next' })
      next.focus()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onClose).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(next)
      // The tour ends with the sheet up: it is modal again.
      rerender(page(false))
      expect(document.activeElement).toBe(sheet())
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onClose).toHaveBeenCalledOnce()
    })
  })
})
