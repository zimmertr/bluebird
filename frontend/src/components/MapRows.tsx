import { useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { GLIDE_ATTR, useGlide } from '../hooks/useGlide'
import SearchBox, { type SearchBoxHandle } from './SearchBox'
import { IconMenu } from './icons'
import { MenuButton } from './Menu'
import { useTakeOrphanedFocus } from '../hooks/useFocusHandoff'
import { DESK_CARD, LAYER, MAP_CHIP_SUMMARY_REST, MAP_CHIP_SUMMARY_TEXT, MAP_PILL_RULE, MAP_ROWS, MAP_SLOT, MENU_MS } from '../styles'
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
  /** Receives a phone's locate button slot, which the map stands its own button in; null at a desk. */
  onLocateSlot: (slot: HTMLDivElement | null) => void
  /** Receives a phone's 3D button slot, left of the locate button (#799); null at a desk. */
  onTerrainSlot: (slot: HTMLDivElement | null) => void
  /** Receives a phone's compass slot, under the locate button at the chip row's end (record 0147); null at a desk. */
  onCompassSlot: (slot: HTMLDivElement | null) => void
  /** A desk's width (#714): the controls are a card in these rows, opened from the search pill's left end rather than a chip. */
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
  /** Lowers a phone's Controls sheet, from the chip that raised it. */
  onCloseControls: () => void
  /** The summary chip's words: the window and the model (`controlsSummary`). */
  controlsSummary: ControlsSummary
  /** The Layers chip and its menu (`LayersPopover`). */
  layers: ReactNode
  /** The Legend chip and its key (`MapLegend`). */
  legend: ReactNode
  /** A desk's Analyze and its messages (`AnalyzeSplit`, record 0377), the row's last member. Absent on a phone, whose Analyze stands at the map's foot. */
  analyze?: ReactNode
  /** A full-screen results sheet stands over the rows (#837), which are out of reach until it comes down. */
  covered?: boolean
}

/**
 * The map's rows across its top (#696; record 0135): the search bar at every
 * width (PR 1048), and under it (#714, record 0174) the chip row: the
 * controls summary on a phone, Legend, Layers, and at a desk Analyze with
 * its message count (record 0377). The row keeps that one shape from
 * arrival to results: Legend greys until it has a key to show rather than
 * coming and going. On a phone the locate button stands at the pill's right,
 * the 3D button beside it (#799), and the compass, while the map is turned or
 * tilted, at the chip row's end under them. A desk's map buttons stand in the
 * map's bottom-right corner instead (`MapCorner`), so a desk's rows have no
 * slots (record 0174).
 *
 * The summary opens the controls. A phone's is the chip row's first chip and
 * raises the Controls sheet and lowers it again, lit while it is up. A desk's
 * controls are a card in these rows (#825; record 0363), under the search bar
 * at its width, and the summary is the bar's left end, which opens and shuts
 * the card it stands over (PR 1048). The chip row stands beside the two
 * while the card is open, whatever its height, and under the bar while it
 * is shut, so the chips move only when the reader opens or shuts the card
 * (TJ, 2026-12-11; record 0389), and a shut card leaves the legend's card
 * hanging at the map's left edge rather than in the middle of the map.
 *
 * While the field has the keyboard or its list is open, a phone's pill takes
 * the whole first row, over the two buttons. The chip row stays, and the
 * list hangs over it.
 */
export default function MapRows({
  searchBoxRef,
  onSearchSelect,
  searchLists,
  searchView,
  onLocateSlot,
  onTerrainSlot,
  onCompassSlot,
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
}: MapRowsProps) {
  const [searching, setSearching] = useState(false)
  const cardOpen = card !== undefined && sidebarOpen
  // The chip row moves as the card opens or shuts, over the card's own fade,
  // rather than jumping once it has gone (record 0412): the row turns from
  // beside the card to under the bar at once, and the glide draws the chips
  // from the one place to the other. A shutting card stands out of the
  // column while it fades (`DESK_CARD.card`), so the row lands under the bar.
  const chipsRef = useRef<HTMLDivElement>(null)
  useGlide(chipsRef, cardOpen, MENU_MS)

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

  // A desk's controls button is the search pill's left end (PR 1048, the
  // maintainer, 2026-12-11), so it and the card it drops share the map's left
  // edge, and it stands whether the card is open or shut, lit while it is
  // open. It carries a chevron as Legend's and Layers' chips do, since it is
  // the card's one way open and shut (the maintainer, 2026-12-11). While the
  // field has the keyboard or its list is out, it folds to its ☰ alone,
  // which leaves the search the pill's width; lit, the button's fill
  // runs to the rule between the two halves, which goes unseen and keeps its
  // place so the field does not move.
  const lead = desk ? (
    <>
      <MenuButton
        ref={controlsRef}
        shape="lead"
        open={sidebarOpen}
        chevron={!searching}
        onClick={toggleControls}
        aria-label={searching ? 'Controls' : summaryName}
      >
        <IconMenu className="flex-shrink-0" />
        {!searching && words}
      </MenuButton>
      <span aria-hidden="true" className={sidebarOpen ? MAP_PILL_RULE.lit : MAP_PILL_RULE.rest} />
    </>
  ) : undefined

  // The search bar, at the map's top left at every width (PR 1048). A
  // phone's stands with the 3D and locate buttons beside it; a desk's is the
  // card's width over it. A desk keeps the keyboard in it after a pick, so a
  // second search is typed straight in.
  const search = (
    <div data-map-overlay={card ? '' : undefined} className={MAP_ROWS.row}>
      <div className={searching ? MAP_ROWS.pillWide : MAP_ROWS.pill}>
        <SearchBox
          ref={searchBoxRef}
          onSelect={onSearchSelect}
          lists={searchLists}
          view={searchView}
          keepFocus={desk}
          onExpandedChange={setSearching}
          lead={lead}
        />
      </div>
      {/* Empty here: the map stands its own 3D and locate buttons in them,
          so each keeps its states and the locate button its permission
          prompt. */}
      {!desk && <div ref={onTerrainSlot} className={MAP_SLOT.terrain} />}
      {!desk && <div ref={onLocateSlot} className={MAP_SLOT.locate} />}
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
      className={`${MAP_ROWS.stack} ${cardOpen ? DESK_CARD.stackOpen : ''} ${LAYER.mapControls}`}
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
      <div ref={chipsRef} {...{ [GLIDE_ATTR]: '' }} data-map-overlay={card ? '' : undefined} className={MAP_ROWS.chips}>
        {/* A phone's controls chip, first in the row: its sheet rises from
            the foot, so no card hangs from it. A chip like Layers and Legend
            beside it, so it answers the pointer and lights while its sheet
            is up as they do (record 0251), with no chevron because the
            drawer is not a menu. The one chip that gives way: a narrow row
            cuts its words. */}
        {!desk && (
          <MenuButton
            ref={controlsRef}
            shape="chip"
            open={sidebarOpen}
            chevron={false}
            onClick={toggleControls}
            aria-label={summaryName}
            className="min-w-0"
          >
            <IconMenu className="flex-shrink-0" />
            {words}
          </MenuButton>
        )}
        {/* Legend first, so its card, the one open by default, hangs over
            the map's left edge and covers less of it (TJ, 2026-10-18). */}
        {legend}
        {layers}
        {/* A desk's one Analyze, always here, at the row's end: next to the
            search a reader just used and the menus beside it, whether the
            controls card is open or shut (record 0377). */}
        {analyze}
        {/* The compass's on a phone, the row's empty right end under the
            locate button (record 0147): the map stands its own compass in it,
            which shows only while the map is turned or tilted. */}
        {!desk && <div ref={onCompassSlot} className={MAP_SLOT.compass} />}
      </div>
    </div>
  )
}
