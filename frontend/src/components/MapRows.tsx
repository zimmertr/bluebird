import { useCallback, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { GLIDE_ATTR, useGlide } from '../hooks/useGlide'
import SearchBox, { type SearchBoxHandle } from './SearchBox'
import { IconMenu } from './icons'
import { MenuButton } from './Menu'
import { useTakeOrphanedFocus } from '../hooks/useFocusHandoff'
import { DESK_CARD, LAYER, MAP_CHIP_SUMMARY_REST, MAP_CHIP_SUMMARY_TEXT, MAP_PILL_RULE, MAP_ROWS, MENU_MS } from '../styles'
import { SUMMARY_DOT, modelWords, type ControlsSummary } from '../utils/controlsSummary'
import type { Place, SearchView } from '../utils/geocode'
import { CARD_OPEN_ROW_VARS } from '../utils/results/resultsSheet'

interface MapRowsProps {
  /** The search field's handle, which `MapStage` holds. */
  searchBoxRef: RefObject<SearchBoxHandle | null>
  /** A place picked in the search bar. */
  onSearchSelect: (place: Place) => void
  /** The ready-made lists the search bar finds as the reader types: those added, and the add (`SearchBox`). */
  searchLists: { added: readonly string[]; onAdd: (id: string) => void }
  /** The map's view, which a place search prefers. */
  searchView: () => SearchView | null
  /** Told as the search takes the keyboard or opens its list, and as it lets go. */
  onSearching?: (searching: boolean) => void
  /** A desk's width (#714): the controls are a card in these rows rather than a sheet. */
  desk: boolean
  /** Whether the controls are open: the card at a desk, the Controls sheet on a phone. */
  sidebarOpen: boolean
  /**
   * A desk's controls card (record 0363; `AppDrawer`), which stands where a
   * phone's first row does, handed the button that opens it, where the
   * keyboard goes back when it shuts. Absent on a phone.
   */
  card?: (returnRef: RefObject<HTMLButtonElement | null>) => ReactNode
  /** Opens the controls: raises the Controls sheet (record 0141) or opens the desk's card. */
  onOpenControls: () => void
  /** Lowers a phone's Controls sheet, from the button that raised it. */
  onCloseControls: () => void
  /** The controls button's words: the window and the model (`controlsSummary`). */
  controlsSummary: ControlsSummary
  /** The Layers chip and its menu (`LayersPopover`). */
  layers: ReactNode
  /** The Legend chip and its key (`MapLegend`). */
  legend: ReactNode
  /** Analyze and its messages (`AnalyzeSplit`, record 0377), the row's last member. */
  analyze: ReactNode
  /** A full-screen results sheet stands over the rows (#837), which are out of reach until it comes down. */
  covered?: boolean
  /** While a ring is drawn, the draw bar (`MapDrawBar`), which hangs under the chip row at its width (record 0455). */
  drawBar?: ReactNode
}

/**
 * The map's rows across its top (#696; record 0135), one shape at every
 * width (record 0433): the search bar with the controls button at its left
 * end (PR 1048), and under it (#714, record 0174) the chip row: Legend,
 * Layers and Analyze with its message count (records 0377 and 0448). The row
 * keeps that shape from arrival to results: Legend greys until it has a key
 * to show rather than coming and going. The map's own buttons stand at its
 * bottom right, in a desk's corner (`MapCorner`) and on a phone's results
 * sheet (`PhoneFoot`).
 *
 * The controls button raises a phone's Controls sheet and lowers it again,
 * lit while it is up. The rows stand over that sheet's dim meanwhile (record
 * 0448), so Analyze runs without a press to shut the sheet first, and the
 * field shuts it as it takes the keyboard; Legend and Layers stay dimmed. A desk's
 * controls are a card in these rows (#825; record 0363), under the search bar
 * at its width, which the button opens and shuts (PR 1048). The chip row stands beside the two
 * while the card is open, whatever its height, and under the bar while it
 * is shut, so the chips move only when the reader opens or shuts the card
 * (TJ, 2026-12-11; record 0389), and a shut card leaves the legend's card
 * hanging at the map's left edge rather than in the middle of the map.
 *
 * While the field has the keyboard or its list is open, the controls button
 * folds to its ☰ and leaves the field the room. The chip row stays, and the
 * list hangs over it.
 */
export default function MapRows({
  searchBoxRef,
  onSearchSelect,
  searchLists,
  searchView,
  onSearching,
  desk,
  sidebarOpen,
  card,
  onOpenControls,
  onCloseControls,
  controlsSummary,
  layers,
  legend,
  analyze,
  covered = false,
  drawBar,
}: MapRowsProps) {
  const [searching, setSearching] = useState(false)
  // A phone's Controls sheet is up: the rows stand over its dim (record 0448).
  const underSheet = !desk && sidebarOpen
  const reportSearching = useCallback(
    (now: boolean) => {
      setSearching(now)
      onSearching?.(now)
      // A phone's results list would hang over the sheet it was typed above.
      if (now && underSheet) onCloseControls()
    },
    [onSearching, underSheet, onCloseControls],
  )
  const cardOpen = card !== undefined && sidebarOpen
  // The chip row moves as the card opens or shuts, over the card's own fade,
  // rather than jumping once it has gone (record 0412): the row turns from
  // beside the card to under the bar at once, and the glide draws the chips
  // from the one place to the other. A shutting card stands out of the
  // column while it fades (`DESK_CARD.card`), so the row lands under the bar.
  // The glide is the column's, so the draw bar under the chips moves with
  // them as one (TJ, 2026-12-16; record 0455), and whatever joins the column
  // after it.
  const columnRef = useRef<HTMLDivElement>(null)
  useGlide(columnRef, cardOpen, MENU_MS)

  // Stands in for the Controls sheet's Done, or a control inside a desk's
  // card, so it takes the keyboard when that goes inert under it (#576).
  const controlsRef = useRef<HTMLButtonElement>(null)
  useTakeOrphanedFocus(controlsRef, !sidebarOpen)

  // The words the controls button shows after its ☰: the window, a middle
  // dot, the model and the count of models compared beside it, the dot alone
  // in quieter ink while the button is not lit (PR 1048; TJ, 2026-12-11). A
  // long name is what gives way, and the count stays (`MAP_CHIP_SUMMARY_REST`).
  // The button is named by `summaryName`, which says the words without the
  // dot, a mark a screen reader would only read out.
  const words = (
    <>
      <span className={MAP_CHIP_SUMMARY_TEXT}>{controlsSummary.window}</span>
      <span aria-hidden="true" className={sidebarOpen ? MAP_CHIP_SUMMARY_REST.dot.open : MAP_CHIP_SUMMARY_REST.dot.rest}>
        {SUMMARY_DOT}
      </span>
      <span className={MAP_CHIP_SUMMARY_REST.model}>{controlsSummary.model}</span>
      {controlsSummary.more && <span className={MAP_CHIP_SUMMARY_REST.more}>{controlsSummary.more}</span>}
    </>
  )
  // Named with the words it shows after its verb, so the name a screen
  // reader hears holds the text a sighted reader sees (WCAG 2.5.3), which an
  // audit of a desk with the panel shut asks for now that a finished run
  // shuts it (record 0356).
  const summaryName = `Open controls: ${controlsSummary.window} ${modelWords(controlsSummary)}`
  const toggleControls = sidebarOpen ? onCloseControls : onOpenControls

  // The controls button is the search pill's left end (PR 1048, the
  // maintainer, 2026-12-11), so at a desk it and the card it drops share the
  // map's left edge, and it stands whether the card is open or shut, lit
  // while it is open. A desk's carries a chevron as Legend's and Layers' chips
  // do, since it is the card's one way open and shut (the maintainer,
  // 2026-12-11); a phone's has none, its sheet rising from below. While the
  // field has the keyboard or its list is out, it folds to its ☰ alone,
  // which leaves the search the pill's width; lit, the button's fill
  // runs to the rule between the two halves, which goes unseen and keeps its
  // place so the field does not move.
  const lead = (
    <>
      <MenuButton
        ref={controlsRef}
        shape="lead"
        open={sidebarOpen}
        chevron={desk && !searching}
        onClick={toggleControls}
        aria-label={searching ? 'Controls' : summaryName}
        className={searching ? undefined : MAP_ROWS.leadButton}
      >
        <IconMenu className="flex-shrink-0" />
        {!searching && words}
      </MenuButton>
      <span aria-hidden="true" className={sidebarOpen ? MAP_PILL_RULE.lit : MAP_PILL_RULE.rest} />
    </>
  )

  // The search bar, at the map's top left at every width (PR 1048): a
  // phone's across the map, a desk's the card's width over it. A desk keeps the keyboard in it after a pick, so a
  // second search is typed straight in.
  const search = (
    <div data-map-overlay={card ? '' : undefined} className={MAP_ROWS.row}>
      <div className={MAP_ROWS.pill}>
        <SearchBox
          ref={searchBoxRef}
          onSelect={onSearchSelect}
          lists={searchLists}
          view={searchView}
          keepFocus={desk}
          onExpandedChange={reportSearching}
          lead={lead}
        />
      </div>
    </div>
  )

  return (
    // A popup keeps clear of the rows (`resultsLayer.ts` finds every
    // `data-map-overlay`), which stand over the top of every map. Around a
    // desk's card the stack is no one box: the card and the chip row can
    // stand side by side over an empty corner a popup may use, so each is
    // its own surface (`AppDrawer` marks the card). The stack publishes where
    // its rows end for the legend's card, which hangs from a chip in it
    // (`CARD_OPEN_ROW_VARS`).
    <div
      data-map-overlay={card ? undefined : ''}
      className={`${MAP_ROWS.stack} ${cardOpen ? DESK_CARD.stackOpen : ''} ${underSheet ? LAYER.liveRows : LAYER.mapControls}`}
      style={cardOpen ? (CARD_OPEN_ROW_VARS as CSSProperties) : undefined}
      inert={covered}
    >
      {/* The bar and a desk's card are one column, which the chip row
          stands beside while the card is open (record 0389). */}
      <div className={MAP_ROWS.lead}>
        {search}
        {card?.(controlsRef)}
      </div>
      {/* Stands whatever the search is doing: the bar's list hangs over
          the chips as it does over the card (`MAP_ROWS.row`), so a pick
          leaves Legend and Layers where they were (PR 1048, the maintainer,
          2026-12-10). */}
      <div ref={columnRef} {...{ [GLIDE_ATTR]: '' }} className={MAP_ROWS.chipColumn}>
        <div data-map-overlay={card ? '' : undefined} className={underSheet ? `${MAP_ROWS.chips} ${MAP_ROWS.chipsUnderSheet}` : MAP_ROWS.chips}>
          {/* Legend first, so its card, the one open by default, hangs over
              the map's left edge and covers less of it (TJ, 2026-10-18). */}
          {legend}
          {layers}
          {/* The one Analyze, always here, at the row's end: next to the
              search a reader just used and the menus beside it, whether the
              controls are open or shut (records 0377 and 0448). */}
          {analyze}
        </div>
        {drawBar}
      </div>
    </div>
  )
}
