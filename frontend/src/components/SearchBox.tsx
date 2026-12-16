import { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Place, SEARCH_LIMIT, type SearchView, parseCoordinates, searchPlaces } from '../utils/geocode'
import { type PresetList, findLists } from '../utils/presetLists'
import {
  ICON_ACTION,
  ICON_DISMISS,
  MAP_PILL,
  MAP_PILL_FIELD,
  MAP_PILL_ROOM,
  RADIUS,
  SEARCH_LIST,
  SEARCH_TYPE,
  SPINNER,
  STATUS,
  SURFACE_CHIP_CARD,
  TAP,
} from '../styles'
import { IconClose, IconList, IconSearch } from './icons'
import { coordinateLabel } from '../utils/points'
import { TYPE_COL } from '../utils/tableColumns'
import { pointerMoved } from '../utils/listbox'
import { spendPress } from '../utils/spentPress'

// The panel under the field, in both of the states it has: the list of places,
// and the line that says why there is no list. One recipe, because they are one
// slot — a reader who searches twice should not be shown two different boxes
// there — and because the state that carries bad news is the one that has to be
// legible over a busy basemap.
//
// The notice stands on the menu card's opaque fill, because behind it is the
// map and the Layers button, which a translucent tint showed straight through
// (TJ, 2026-09-14). `STATUS.warn` carries the severity in its ink.
//
// The card is every menu's (`SURFACE_CHIP_CARD.menu`, record 0201), 4px under
// the pill like every menu under its trigger. Only the surface is the menu's:
// the list stays the search box's own, a list of answers under a text field
// rather than a menu a button opens, so `usePopover` neither places it nor
// closes it. Its width is the pill's (#696, a desk's too since #714): a list
// narrower than the field it hangs from would read as a second thing. Across
// the whole row while it is open, the pill having widened over the locate
// button.
const DROPDOWN = `${SURFACE_CHIP_CARD.menu} absolute left-0 top-full mt-1 w-full`

interface Props {
  onSelect: (place: Place) => void
  /**
   * The ready-made lists the field finds as the reader types (PR 1048): the
   * ids already added, which it leaves out, and what a pick does, the same
   * add `Search by list` makes.
   */
  lists?: { added: readonly string[]; onAdd: (id: string) => void }
  /** The map's view as it stands, which a place search prefers (`searchPlaces`). */
  view?: () => SearchView | null
  /**
   * Whether the field keeps the keyboard after a pick, so a second search is
   * typed straight in: a desk's. A phone's lets it go, because its keyboard
   * covers the map the pick just moved.
   */
  keepFocus?: boolean
  // Whether the field has the keyboard or its list or its notice is open,
  // each time that changes. The map's row widens the pill over the locate
  // button and steps the chip row aside for as long as it is true.
  onExpandedChange?: (expanded: boolean) => void
  /**
   * What stands at the pill's left end in place of the search glyph: a
   * desk's controls button (PR 1048). The field then keeps room for its
   * whole placeholder (`MAP_PILL_ROOM`), and a press on the button puts an
   * open list away as a press anywhere outside the field does.
   */
  lead?: ReactNode
}

export interface SearchBoxHandle {
  focus: () => void
}

/** One row of the list: a ready-made list found as the reader typed, or a place a search answered. */
type Option = { kind: 'list'; list: PresetList } | { kind: 'place'; place: Place }

// Floating place search for the map, the pill at the map's top left at every
// width (#696; PR 1048): as wide and as tall as the slot it stands in, fully
// round. Places are searched on Enter rather than as-you-type, because
// Nominatim's usage policy forbids autocomplete; the ready-made lists ship
// with the app, so those are found as the reader types and stand above the
// places. Coordinate pairs are handled locally without ever reaching the
// geocoder. A pick empties the field, so the next search needs no clearing;
// a place picked opens its card, whose Add makes it a chip and a pin,
// removed by either's × (record 0376).
const SearchBox = forwardRef<SearchBoxHandle, Props>(function SearchBox(
  { onSelect, lists, view, keepFocus = false, onExpandedChange, lead },
  ref,
) {
  const [query, setQuery] = useState('')
  const [places, setPlaces] = useState<Place[] | null>(null)
  // -1 is no row: while only lists stand under the field, Enter searches
  // places rather than taking a list the reader never pointed at.
  const [highlight, setHighlight] = useState(-1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Escape or a press elsewhere puts the lists away until the next keystroke.
  const [listsShut, setListsShut] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const leadRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const searchRef = useRef<AbortController | null>(null)
  const listId = useId()
  const optionId = (i: number) => `${listId}-${i}`

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
  }))

  useEffect(() => () => searchRef.current?.abort(), [])

  const foundLists = lists && !listsShut ? findLists(query, lists.added) : []
  const options: Option[] = [
    ...foundLists.map((list) => ({ kind: 'list' as const, list })),
    ...(places ?? []).map((place) => ({ kind: 'place' as const, place })),
  ]
  const listOpen = options.length > 0
  const active = highlight >= 0 && highlight < options.length ? highlight : -1

  // The list scrolls once it holds more rows than its height (#696), so the
  // highlight the arrow keys move must stay in view, or the keyboard walks it
  // off the bottom of the box. `nearest` moves the list only when the option
  // is out of view, so a pointer's hover, which moves the highlight too, never
  // scrolls it. Optional because jsdom implements no `scrollIntoView`.
  useEffect(() => {
    if (active < 0) return
    document.getElementById(`${listId}-${active}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, listId])

  const open = listOpen || error !== null

  // Focus alone would let go the moment a press on a result began, which on a
  // phone narrowed the pill and its list under the finger before the press
  // landed, so an open list holds the pill wide as well.
  const [focused, setFocused] = useState(false)
  const expanded = focused || open
  const onExpandedRef = useRef(onExpandedChange)
  onExpandedRef.current = onExpandedChange
  // Before the frame is painted, so the controls button folds in the frame
  // the caret first shows in: reported after it, the caret blinked where the
  // field stood and then jumped left with it (TJ, 2026-12-16).
  useLayoutEffect(() => {
    onExpandedRef.current?.(expanded)
  }, [expanded])

  // Click/tap away dismisses the dropdown or error but keeps the query. On the
  // map it does nothing else (record 0437), and that holds for the field alone,
  // with nothing under it: the press lets the keyboard go and is spent.
  useEffect(() => {
    if (!expanded) return
    function onDown(e: MouseEvent | TouchEvent) {
      // The lead stands in the pill but is no part of the search: pressing
      // it opens the controls card, which the list would hang over.
      const target = e.target as Node
      if (rootRef.current?.contains(target) && !leadRef.current?.contains(target)) return
      setPlaces(null)
      setError(null)
      setListsShut(true)
      setHighlight(-1)
      if (spendPress(e)) inputRef.current?.blur()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
    }
  }, [expanded])

  function choose(option: Option) {
    setQuery('')
    setPlaces(null)
    setError(null)
    setHighlight(-1)
    if (option.kind === 'list') lists?.onAdd(option.list.id)
    else onSelect(option.place)
    if (keepFocus) inputRef.current?.focus()
    else inputRef.current?.blur() // drops the mobile keyboard so the map is visible
  }

  async function submit() {
    const q = query.trim()
    if (!q || loading) return
    setError(null)

    const coords = parseCoordinates(q)
    if (coords) {
      choose({
        kind: 'place',
        place: { label: coordinateLabel(coords.lat, coords.lon), description: '', kind: 'coordinates', ...coords },
      })
      return
    }

    setLoading(true)
    setPlaces(null)
    // A search the box outlives is answered to nobody, so unmounting aborts it
    // (only one can be in flight: `loading` gates the submit above).
    const controller = new AbortController()
    searchRef.current = controller
    try {
      const found = await searchPlaces(q, controller.signal, SEARCH_LIMIT, view?.() ?? null)
      if (found.length === 0) setError('No places found.')
      else if (found.length === 1 && foundLists.length === 0) choose({ kind: 'place', place: found[0] })
      else {
        setPlaces(found)
        // The first place, since Enter asked for places; the lists above it
        // stay a press or an arrow away.
        setHighlight(foundLists.length)
      }
    } catch {
      setError('Search failed. Try again later.')
    } finally {
      setLoading(false)
    }
  }

  function clear() {
    setQuery('')
    setPlaces(null)
    setError(null)
    setHighlight(-1)
    inputRef.current?.focus()
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') {
      if (active >= 0) choose(options[active])
      else submit()
    } else if (e.key === 'ArrowDown' && listOpen) {
      e.preventDefault()
      setHighlight(Math.min(active + 1, options.length - 1))
    } else if (e.key === 'ArrowUp' && listOpen) {
      e.preventDefault()
      setHighlight(Math.max(active - 1, 0))
    } else if (e.key === 'Escape') {
      setPlaces(null)
      setError(null)
      setListsShut(true)
      setHighlight(-1)
    }
  }

  // The wrapper's box is exactly the field's (the dropdown below it is
  // absolute), so the results hang from the field's foot at its width.
  return (
    <div ref={rootRef} className={`relative h-full w-full ${RADIUS.pill}`}>
      {/* The pill takes the height, not the input inside it: the row has one
          (`MAP_ROWS`), and sizing the input instead grew the box by its own
          padding and overshot. */}
      <div className={MAP_PILL}>
        {lead ? (
          // `contents`, so the button and its rule stand in the pill's own
          // row; the box is only there to tell a press on them apart.
          // The magnifier after it says the right half is a search (TJ,
          // 2026-12-11).
          <>
            <div ref={leadRef} className="contents">
              {lead}
            </div>
            <IconSearch className={`flex-shrink-0 ${ICON_ACTION}`} />
          </>
        ) : (
          <IconSearch className={`flex-shrink-0 ${ICON_ACTION}`} />
        )}
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            // Typing invalidates any previous results: the lists follow the
            // words, and Enter searches the places again.
            setQuery(e.target.value)
            setPlaces(null)
            setError(null)
            setListsShut(false)
            setHighlight(-1)
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          // The WAI-ARIA combobox (#576), the attributes the model picker's
          // trigger wears: the field keeps the keyboard, the arrow keys move a
          // highlight through the list, and `aria-activedescendant` is what
          // tells a screen reader which row that highlight is on.
          role="combobox"
          aria-expanded={listOpen}
          aria-controls={listOpen ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? optionId(active) : undefined}
          // Says what the box is for and stops there. There is no `title`
          // spelling out that it takes a name or a coordinate pair: a search
          // box taking a name is the least surprising thing on the page, and a
          // hover tooltip is invisible on touch anyway.
          placeholder="Search for a destination"
          aria-label="Search for a place"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          // No width of its own: the input takes what the icon and the clear
          // button leave of the pill. `min-w-0` is what lets
          // it, a flex item's default `min-width:auto` being its content;
          // beside a lead it keeps its placeholder's room instead
          // (`MAP_PILL_ROOM`), so the lead's words give way first.
          className={`${SEARCH_TYPE.text} ${lead ? MAP_PILL_ROOM : 'min-w-0'} flex-1 bg-transparent placeholder-ink-soft focus:outline-none ${MAP_PILL_FIELD}`}
        />
        {loading ? (
          // A picture of the wait, named as one: a label on an element with
          // no role is read by nobody (#576).
          <div
            role="img"
            className={`h-4 w-4 flex-shrink-0 ${SPINNER}`}
            aria-label="Searching"
          />
        ) : query ? (
          <button
            onClick={clear}
            aria-label="Clear search"
            className={ICON_DISMISS.button}
          >
            <IconClose size={ICON_DISMISS.glyph} />
          </button>
        ) : null}
      </div>

      {/* A live region mounted for good, so a failed search is announced:
          one that arrives holding its text is not, by most screen readers
          (#576). It has no box of its own; the notice inside it is the
          absolute dropdown it always was. */}
      <div role="status">
        {error && (
          <div className={`${DROPDOWN} ${SEARCH_TYPE.error} ${STATUS.warn} px-2.5 py-2`}>
            {error}
          </div>
        )}
      </div>

      {listOpen && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Search results"
          // `DROPDOWN` (above) is the surface and the width. This is a list the
          // reader acts in, hanging over the card, the chips and the legend
          // below, on the card and the heavier shadow every menu wears, the
          // same separation the Layers menu takes against the same legend.
          // A result reads "Mount Baker, Whatcom County, Washington", and the
          // half that tells it from the other three Mount Bakers is the half
          // a narrow list clips (TJ, 2026-09-14), which is why a desk's pill
          // is the card's width (`MAP_ROWS`).
          className={`${DROPDOWN} ${SEARCH_LIST} divide-y divide-frame`}
        >
          {options.map((option, i) => (
            // The option is what a press picks, with no button inside it: an
            // option's children are presentational, so a button there was a
            // second, unnamed control in every row and a Tab stop the
            // combobox does not want, the field being where the keyboard
            // lives (#576).
            //
            // A tint rather than an opaque step, the way the table's rows
            // highlight — re-derived for the popover's lighter fill, which
            // slate-700/30 no longer registers against. slate-600/50 reads
            // 1.18:1 on it, where the old pair read 1.11:1 on slate-800, and
            // `SEARCH_TYPE.caption` below still clears AA on the result (5.89:1).
            // Measured 2026-09-14.
            <li
              key={option.kind === 'list' ? `list:${option.list.id}` : `${option.place.lat},${option.place.lon},${i}`}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              onClick={() => choose(option)}
              onPointerMove={(e) => pointerMoved(e) && setHighlight(i)}
              className={`${TAP.height} w-full cursor-pointer px-2.5 py-2 text-left transition-colors ${
                i === active ? 'bg-highlight' : ''
              }`}
            >
              {option.kind === 'list' ? (
                <>
                  {/* A list reads as its chip will (`Search by list`'s): the
                      glyph, the name and its count in the quieter ink, and
                      the region it stands under on the line beneath. */}
                  <span className={`${SEARCH_TYPE.text} flex items-center gap-1.5`}>
                    <IconList size="chip" className="flex-shrink-0" />
                    <span className="min-w-0 truncate">{option.list.name}</span>{' '}
                    <span className={SEARCH_TYPE.kind}>{option.list.peaks}</span>
                  </span>
                  <span className={`${SEARCH_TYPE.caption} block truncate`}>{option.list.region}</span>
                </>
              ) : (
                <>
                  <span className={`${SEARCH_TYPE.text} block truncate`}>
                    {option.place.label}
                    {/* The kind as the Type column spells it, in the caption
                        ink at the heading weight, rather than in capitals
                        (record 0222). */}
                    {option.place.kind && (
                      <span className={`${SEARCH_TYPE.kind} ml-2`}>{TYPE_COL.format!(option.place.kind)}</span>
                    )}
                  </span>
                  {option.place.description && (
                    <span className={`${SEARCH_TYPE.caption} block truncate`}>{option.place.description}</span>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
})

export default SearchBox
