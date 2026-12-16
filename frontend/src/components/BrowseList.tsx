import { Fragment, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { matchesSearch, nextActiveIndex } from '../utils/listbox'
import { shiftHeld } from '../utils/rangeSelect'
import { useShiftRange } from '../hooks/useShiftRange'
import { BROWSE_IN_PLACE, CHOICE_INPUT, DESTINATION_PART, MENU, MENU_BROWSE, SR_ONLY, TEXT } from '../styles'
import { IconFold, IconInfo, IconSearch, IconStar } from './icons'

/** One row of a `BrowseList`: a thing to pick, with what a reader needs to choose it. */
export interface BrowseItem {
  id: string
  name: string
  /** A sentence or two saying what it is. */
  description: string
  /** The name of the group it stands under. */
  group: string
  /** How many things it holds, at the end of its row. */
  count: number
}

/** A heading of a `BrowseList`, in the list's order. */
export interface BrowseGroup {
  name: string
  /** Words a search also finds the group's rows by, which the heading does not say. */
  words: readonly string[]
  /** The group whose heading this one opens under (#892). A group with none stands at the top. */
  parent?: string
}

/** What a `BrowseList` draws, however its rows are pressed. */
export interface BrowseRows {
  /** What the choice is called, which names the rows as a group. */
  label: string
  items: readonly BrowseItem[]
  groups: readonly BrowseGroup[]
  /** The starred rows' ids, in the order the Starred group shows them. */
  starred: readonly string[]
  onToggleStar: (id: string) => void
}

interface Props extends BrowseRows {
  /** In a menu: a press on a row picks it. */
  onPick?: (id: string) => void
  /**
   * In place, in a phone's Destinations tab (record 0449): each row is a
   * checkbox, ticked while its id is in `ids`, and `onChange` sets every id a
   * press reaches, which Shift makes a range (record 0209). The rows then
   * stand in a field's box under the search, which sticks to the tab's top.
   */
  ticked?: { ids: readonly string[]; onChange: (ids: string[], on: boolean) => void }
  /** In place, the name over the list. A menu's is its trigger's. */
  heading?: string
  /** The search box, which a desk's menu hands the keyboard as it opens. */
  inputRef?: Ref<HTMLInputElement>
}

// The words on the list itself, approved on 2026-11-05 (#848).
const SEARCH_PLACEHOLDER = 'Search lists'
const STARRED_HEADING = 'Starred'
const NOTHING_FOUND = 'Nothing found.'

// Every row a press picks or opens wears `data-browse-item`, and the arrow
// keys walk them in the order the list shows them.
const BROWSE_ITEMS = '[data-browse-item]'

/**
 * Dozens of rows a reader searches and browses (#848, record 0281): the
 * ready-made lists, in the menu a desk's List button opens (`MenuBrowse`) and
 * in place in a phone's Destinations tab (record 0449). A search box on top,
 * the starred rows under `Starred` once there are any, then each group as a
 * heading that opens in place. A group can stand inside another (#892): a
 * continent opens to its countries and a country to its regions, each level
 * set in by `MENU_BROWSE.nest`, with its own rows after the groups it holds.
 * Any number of groups stand open at once, so a reader can hold North and
 * South America side by side: a heading's press opens or shuts it alone, and
 * shutting one shuts the groups inside it too, so it opens again one level
 * deep. A heading's count is every row under it, and a group with no row under
 * it is not shown.
 *
 * Every row ends in its count. A row's star keeps it under Starred, and its
 * info button opens its description under it, one at a time. While something
 * is typed, the matches stand in for all of that, under their groups'
 * headings, each with its description under it and no info button: a reader
 * who is searching is comparing.
 *
 * Buttons in groups rather than a listbox, because a listbox holds options
 * and nothing else, and each row here carries two controls beside the pick.
 * So Tab walks every control, and the arrow keys walk the rows a press picks
 * or opens, Home and End their ends.
 *
 * It starts with every group shut, or the only top group open when there is
 * one: a lone heading over rows the reader would otherwise open every time.
 */
export default function BrowseList({ label, items, groups, starred, onToggleStar, onPick, ticked, heading, inputRef }: Props) {
  const rowsOf = (name: string) => items.filter((item) => item.group === name)
  // Every row under a heading, its own and those of the groups inside it.
  const rowsUnder = (name: string): number =>
    rowsOf(name).length +
    groups.filter((group) => group.parent === name).reduce((sum, group) => sum + rowsUnder(group.name), 0)
  const kidsOf = (name: string | undefined) =>
    groups.filter((group) => group.parent === name && rowsUnder(group.name) > 0)
  const top = kidsOf(undefined)

  const [query, setQuery] = useState('')
  // Every open group by name. A group inside a shut one stays out of it.
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(top.length === 1 ? [top[0].name] : []))
  const [described, setDescribed] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const baseId = useId()
  const inPlace = ticked !== undefined
  const searching = query.trim() !== ''

  // A group and the groups above it, outermost first.
  const lineage = (name: string): BrowseGroup[] => {
    const group = groups.find((each) => each.name === name)
    if (!group) return []
    return group.parent === undefined ? [group] : [...lineage(group.parent), group]
  }
  // A group and every group inside it, at any depth.
  const nested = (name: string): string[] => [
    name,
    ...groups.filter((group) => group.parent === name).flatMap((group) => nested(group.name)),
  ]
  function toggle(name: string) {
    setOpened((now) => {
      const next = new Set(now)
      if (now.has(name)) for (const each of nested(name)) next.delete(each)
      else next.add(name)
      return next
    })
  }

  // A search reads a row's name, its group's and every group's above it, so
  // `Europe` finds the Munros (#892).
  const found = searching
    ? groups
        .map((group) => {
          const above = lineage(group.name)
            .map((each) => `${each.name} ${each.words.join(' ')}`)
            .join(' ')
          return { group, rows: rowsOf(group.name).filter((item) => matchesSearch(`${item.name} ${above}`, query)) }
        })
        .filter(({ rows }) => rows.length > 0)
    : []
  const starredRows = starred.flatMap((id) => items.find((item) => item.id === id) ?? [])

  // The rows on screen, in order, which is what a Shift press reaches across.
  const openRows = (name: string | undefined): BrowseItem[] =>
    kidsOf(name)
      .filter((group) => opened.has(group.name))
      .flatMap((group) => [...openRows(group.name), ...rowsOf(group.name)])
  const press = useShiftRange(true)
  const onTick = (id: string) => (e: ChangeEvent<HTMLInputElement>) => {
    const shown = searching ? found.flatMap(({ rows }) => rows) : [...starredRows, ...openRows(undefined)]
    ticked?.onChange(press(shown.map((item) => item.id), id, shiftHeld(e)), e.target.checked)
  }

  // Ticking a list adds a row to what stands over this one in the tab, which
  // would push the row out from under the finger that ticked it, and a reader
  // often ticks several. So the tab scrolls by whatever this list moved.
  const stoodAt = useRef<number | null>(null)
  const tickedIds = ticked?.ids
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || tickedIds === undefined) return
    const now = root.offsetTop
    const scroller = root.closest<HTMLElement>('[role="tabpanel"]')
    if (stoodAt.current !== null && scroller) scroller.scrollTop += now - stoodAt.current
    stoodAt.current = now
  }, [tickedIds])

  // The arrow keys walk the rows a press picks or opens; Up from the first
  // goes back to the search box, where Down came from.
  function onBodyKeyDown(e: KeyboardEvent) {
    const rows = [...(bodyRef.current?.querySelectorAll<HTMLElement>(BROWSE_ITEMS) ?? [])]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    if (e.key === 'ArrowUp' && at === 0) {
      e.preventDefault()
      topRef.current?.querySelector('input')?.focus()
      return
    }
    const moved = nextActiveIndex(at, e.key, rows.length)
    if (moved === null) return
    e.preventDefault()
    rows[moved].focus()
  }

  const regionClass = inPlace ? BROWSE_IN_PLACE.region : MENU_BROWSE.region
  const headingClass = inPlace ? BROWSE_IN_PLACE.heading : MENU_BROWSE.heading

  // The spaces between a name, its count and the count's hidden noun are text
  // nodes of their own, for a screen reader alone: they draw nothing between
  // flex items or at a line's end, and a row's name is computed from its text
  // nodes, which without them reads `The Bulger List100peaks`.
  const row = (item: BrowseItem) => {
    const isStarred = starred.includes(item.id)
    const isDescribed = searching || described === item.id
    const descriptionId = `${baseId}-about-${item.id}`
    const words = (
      <>
        <span className="min-w-0 flex-1 truncate">{item.name}</span>{' '}
        <span className={MENU_BROWSE.count}>
          {item.count}{' '}
          <span className={SR_ONLY}>{item.count === 1 ? 'peak' : 'peaks'}</span>
        </span>
      </>
    )
    return (
      <Fragment key={item.id}>
        <div className={inPlace ? BROWSE_IN_PLACE.row : MENU_BROWSE.row}>
          <button
            type="button"
            aria-pressed={isStarred}
            aria-label={`Star ${item.name}`}
            onClick={() => onToggleStar(item.id)}
            className={`${MENU_BROWSE.mark} ${isStarred ? MENU_BROWSE.markOn : MENU_BROWSE.markOff}`}
          >
            <IconStar filled={isStarred} />
          </button>
          {ticked ? (
            <label className={BROWSE_IN_PLACE.tick}>
              <input
                type="checkbox"
                data-browse-item=""
                checked={ticked.ids.includes(item.id)}
                onChange={onTick(item.id)}
                className={CHOICE_INPUT}
              />
              {words}
            </label>
          ) : (
            <button type="button" data-browse-item="" onClick={() => onPick?.(item.id)} className={MENU_BROWSE.pick}>
              {words}
            </button>
          )}
          {!searching && (
            <button
              type="button"
              aria-expanded={isDescribed}
              aria-controls={isDescribed ? descriptionId : undefined}
              aria-label={`About ${item.name}`}
              onClick={() => setDescribed(isDescribed ? null : item.id)}
              className={`${MENU_BROWSE.mark} ${isDescribed ? MENU_BROWSE.markOn : MENU_BROWSE.markOff}`}
            >
              <IconInfo />
            </button>
          )}
        </div>
        {isDescribed && (
          <p id={descriptionId} className={inPlace ? BROWSE_IN_PLACE.description : MENU_BROWSE.description}>
            {item.description}
          </p>
        )}
      </Fragment>
    )
  }

  // One heading and, while it is open, the groups it holds and then its own rows.
  function branch(group: BrowseGroup): ReactNode {
    const isOpen = opened.has(group.name)
    const rowsId = `${baseId}-group-${group.name}`
    const total = rowsUnder(group.name)
    return (
      <Fragment key={group.name}>
        <button
          type="button"
          data-browse-item=""
          aria-expanded={isOpen}
          aria-controls={isOpen ? rowsId : undefined}
          onClick={() => toggle(group.name)}
          className={regionClass}
        >
          <IconFold open={isOpen} className={MENU_BROWSE.fold} />
          <span className="min-w-0 flex-1 truncate">{group.name}</span>{' '}
          <span className={MENU_BROWSE.count}>
            {total} <span className={SR_ONLY}>{total === 1 ? 'list' : 'lists'}</span>
          </span>
        </button>
        {isOpen && (
          <div id={rowsId} role="group" aria-label={group.name} className={MENU_BROWSE.nest}>
            {kidsOf(group.name).map(branch)}
            {rowsOf(group.name).map(row)}
          </div>
        )}
      </Fragment>
    )
  }

  const shown = searching ? (
    found.length === 0 ? (
      <p role="status" className={MENU_BROWSE.empty}>
        {NOTHING_FOUND}
      </p>
    ) : (
      found.map(({ group, rows }) => (
        <div key={group.name} role="group" aria-labelledby={`${baseId}-found-${group.name}`}>
          <div id={`${baseId}-found-${group.name}`} className={headingClass}>
            {group.name}
          </div>
          {rows.map(row)}
        </div>
      ))
    )
  ) : (
    <>
      {starredRows.length > 0 && (
        <>
          <div role="group" aria-labelledby={`${baseId}-starred`}>
            <div id={`${baseId}-starred`} className={headingClass}>
              {STARRED_HEADING}
            </div>
            {starredRows.map(row)}
          </div>
          {!inPlace && <div aria-hidden="true" className={MENU.divider} />}
        </>
      )}
      {top.map(branch)}
    </>
  )

  const search = (
    <input
      ref={inputRef}
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      // In the tab, the matches want the room under the search box, half of
      // which a phone's keyboard takes.
      onFocus={inPlace ? () => rootRef.current?.scrollIntoView?.({ block: 'start' }) : undefined}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowDown') return
        e.preventDefault()
        bodyRef.current?.querySelector<HTMLElement>(BROWSE_ITEMS)?.focus()
      }}
      placeholder={SEARCH_PLACEHOLDER}
      aria-label={SEARCH_PLACEHOLDER}
      autoComplete="off"
      // A state's or a club's name is no misspelling to underline.
      spellCheck={false}
      className={inPlace ? BROWSE_IN_PLACE.input : MENU_BROWSE.input}
    />
  )

  if (!inPlace) {
    return (
      <>
        <div ref={topRef} className={MENU_BROWSE.top}>
          {search}
        </div>
        <div ref={bodyRef} role="group" aria-label={label} onKeyDown={onBodyKeyDown} className={MENU.list}>
          {shown}
        </div>
      </>
    )
  }
  return (
    // At least the tab's height once it is searched or something is added, so
    // a search that leaves two rows keeps its box where it was, and the tab
    // has the room to scroll by what an added list pushed this one down.
    <div
      ref={rootRef}
      className={searching || ticked.ids.length > 0 ? `${BROWSE_IN_PLACE.root} ${BROWSE_IN_PLACE.tall}` : BROWSE_IN_PLACE.root}
    >
      <div className={DESTINATION_PART.head}>
        <h3 className={TEXT.subheading}>{heading}</h3>
      </div>
      <div className={BROWSE_IN_PLACE.box}>
        <div ref={topRef} className={BROWSE_IN_PLACE.top}>
          <IconSearch className={BROWSE_IN_PLACE.glyph} />
          {search}
        </div>
        <div ref={bodyRef} role="group" aria-label={label} onKeyDown={onBodyKeyDown} className={BROWSE_IN_PLACE.rows}>
          {shown}
        </div>
      </div>
    </div>
  )
}
