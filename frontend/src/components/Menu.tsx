import { Fragment, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import type { PopoverBox } from '../utils/listbox'
import { matchesSearch, nextActiveIndex, optionDomId, pointerMoved } from '../utils/listbox'
import { usePopover } from '../hooks/usePopover'
import { MENU, MENU_BROWSE, MENU_CHEVRON, MENU_TRIGGER, SR_ONLY } from '../styles'
import BottomSheet from './BottomSheet'
import { IconChevron, IconFold, IconInfo, IconStar } from './icons'

/**
 * One menu for every control that opens one at a desk (#714; record 0201):
 * the card, the trigger and the list that stands in for a native select.
 *
 * The maintainer found the app's menus behaving five ways, a chart dropdown
 * drawn over its own field, a model list joined to its field, the results
 * bar's lists the width of the whole group and three hovers, and asked for
 * one "Button menu" that they all share. This is it, on top of `usePopover`,
 * which places the card and closes it. The Layers chip's card is the look
 * every menu takes, and the linter's `style-one-menu` check fails a desk
 * menu drawn any other way.
 */

interface Props {
  /** Where the card goes, from `usePopover`; null for a sheet, which places itself. */
  box: PopoverBox | null
  popoverRef: React.RefObject<HTMLDivElement | null>
  /** Whether the card is on its way out (`usePopover`'s `closing`), for the exit `MOTION.menu` draws. */
  closing: boolean
  /**
   * On a phone, the bottom sheet this menu is instead of a card (record
   * 0136), headed by the word of the label its field stands beside, and
   * closed by the sheet's own ways out. A caller with a sheet hands its
   * popover hook a closed menu, so `box` is null.
   */
  sheet?: { heading: string; onClose: () => void; tourAnchor?: string }
  children: ReactNode
}

/**
 * The card every menu stands on: the Layers menu's surface, the stacking
 * order, the fixed box `usePopover` measured, and the portal out to the body.
 *
 * Portalled rather than rendered in place, and the whole reason the box is
 * fixed: the control panel is an `overflow-y-auto` column, so a menu opened
 * from a control near the bottom of it would be clipped at the scroll
 * boundary. A card with no width of its own is its rows' width
 * (`max-content`), which `usePopover` measures to decide which edge of the
 * trigger it lines up with.
 *
 * It owns those decisions so that no component makes them again: the
 * linter's `style-own-menu` check fails a second `position: 'fixed'` or a
 * second copy of the card anywhere under `components/`.
 *
 * On a phone every field menu, the model list, the calendar, the chart's
 * metric and the aggregates, stands in a bottom sheet instead (`sheet`), as
 * every phone menu does (records 0136 and 0252). The choice is made here
 * rather than at each caller so that the rows are written once, inside the
 * one menu, for both.
 */
export default function Menu({ box, popoverRef, closing, sheet, children }: Props) {
  // The rows as one block of the sheet, so its rules fall around the menu
  // rather than between the menu's own parts, which keep their dividers. Set
  // off the screen's bottom edge by the sheet's side inset, where a row of a
  // list sheet ends on it: the calendar's well would stand cut off there.
  if (sheet) {
    return (
      <BottomSheet heading={sheet.heading} onClose={sheet.onClose} tourAnchor={sheet.tourAnchor}>
        <div className="flex flex-col pb-4">{children}</div>
      </BottomSheet>
    )
  }
  if (!box) return null
  return createPortal(
    <div
      ref={popoverRef}
      // Which way the card came in from (`MOTION.menu`): down under its
      // trigger, or up where it had to open above it.
      data-side={box.placement}
      // And whether it is going: the same fade and slide, back towards the
      // trigger, with presses passing through to what is under it.
      data-state={closing ? 'closing' : 'open'}
      style={{
        position: 'fixed',
        ...box.align,
        ...box.offset,
        width: box.width ?? 'max-content',
        minWidth: box.minWidth,
        maxWidth: box.maxWidth,
        maxHeight: box.maxHeight,
      }}
      className={MENU.card}
    >
      {children}
    </div>,
    document.body,
  )
}

interface MenuButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-expanded' | 'type'> {
  /** Which of the three trigger shapes (record 0201): a map pill, a panel field, a results-bar button. */
  shape: keyof typeof MENU_TRIGGER
  /** Whether its menu is out: the chevron points up and the trigger lights. */
  open: boolean
  /**
   * Whether it carries the chevron. A phone's chip and bar button do not,
   * because their sheet rises from below (record 0174).
   */
  chevron?: boolean
  /** The chevron's place where a field's is not the middle of its box: the calendar's first line. */
  chevronClassName?: string
  ref?: Ref<HTMLButtonElement>
}

/**
 * A control that opens a menu or a sheet, in one of the three shapes, with
 * the chevron and every state a trigger has (`MENU_TRIGGER`, `MENU_CHEVRON`,
 * record 0251). The shape is the one thing a call site picks; whatever it adds
 * in `className` is layout and width, never a colour or a state, which the
 * linter's `style-trigger-no-look` fails. Every button with `aria-expanded` in
 * the app is one of these but Analyze's count half (record 0377) and a section's heading in a
 * desk's controls card, which opens its section in place and no menu
 * (`style-menu-trigger`).
 */
export function MenuButton({ shape, open, chevron = true, chevronClassName, className, children, ref, ...rest }: MenuButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={open}
      {...rest}
      className={`${MENU_TRIGGER[shape]}${className ? ` ${className}` : ''}`}
    >
      {children}
      {chevron && <IconChevron up={open} className={chevronClassName ?? MENU_CHEVRON[shape]} />}
    </button>
  )
}

interface MenuOption<V extends string> {
  value: V
  label: string
  /** A glyph before the label, which the `header` trigger wears for the current value (#843). */
  icon?: ReactNode
}

interface MenuSelectProps<V extends string> {
  /** What the choice is called, which a native select carried as its accessible name. */
  label: string
  value: V
  options: readonly MenuOption<V>[]
  onChange: (value: V) => void
  /** The field's width and insets, from the role its call site already wore. */
  className: string
  /**
   * A field of its own, the left segment of a group that wears the field's
   * look (#499), or a header's round button that wears the current value's
   * glyph in place of its words (#843), which a screen reader still hears.
   */
  shape?: 'field' | 'segment' | 'header'
  /** Out of play, as a Metrics row the window cannot answer is (#803): the field takes no press. */
  disabled?: boolean
  /** A phone: the list opens in a bottom sheet headed by `label`, as the model list does (record 0252). */
  sheet?: boolean
}

/**
 * A choice of one value from a short list, as the one menu rather than a
 * native select (record 0201): the chart's metric and the Metrics table's
 * aggregates. A native select opens the platform's own list, which no
 * stylesheet reaches, so at a desk it was the one menu that looked and
 * behaved like nothing else in the app. A phone kept the native select until
 * 2026-10-30, whose field was then a second control drawn to look like this
 * one and lit its edge where this did not; it opens the one menu's sheet now,
 * as the model list does (record 0252).
 *
 * The WAI-ARIA listbox pattern, as the model list wears it: the field is a
 * button that opens a `listbox`, the list takes the keyboard when it opens
 * and moves a highlight with `aria-activedescendant`, the arrow keys and Home
 * and End walk it, Enter or Space picks, and Escape, Tab or a press outside
 * closes it with the keyboard back on the field. A pick closes it too, the
 * way a select does. The field is named by the select's old name and the
 * value it shows, so a screen reader hears both.
 */
export function MenuSelect<V extends string>({
  label,
  value,
  options,
  onChange,
  className,
  disabled = false,
  shape = 'field',
  sheet = false,
}: MenuSelectProps<V>) {
  const [open, setOpen] = useState(false)
  const selectedIndex = Math.max(
    options.findIndex((o) => o.value === value),
    0,
  )
  const [active, setActive] = useState(selectedIndex)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  // Closed to the hook on a phone, whose sheet places and dismisses itself.
  const { popoverRef, box, closing } = usePopover({
    open: open && !sheet,
    onOpenChange: setOpen,
    triggerRef,
    initialFocusRef: listRef,
  })
  const listId = useId()
  const nameId = useId()
  const valueId = useId()
  const glyphOnly = shape === 'header'
  const current = options[selectedIndex]

  function openList() {
    setActive(selectedIndex)
    setOpen(true)
  }

  function pick(at: number) {
    const option = options[at]
    setOpen(false)
    if (option && option.value !== value) onChange(option.value)
  }

  function onListKeyDown(e: React.KeyboardEvent) {
    const moved = nextActiveIndex(active, e.key, options.length)
    if (moved !== null) {
      e.preventDefault()
      setActive(moved)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      pick(active)
    }
  }

  return (
    <>
      <MenuButton
        ref={triggerRef}
        shape={shape}
        open={open}
        chevron={!glyphOnly}
        aria-haspopup={sheet ? 'dialog' : 'listbox'}
        aria-labelledby={`${nameId} ${valueId}`}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault()
            openList()
          }
        }}
        // Centred, as the model picker centres its label: every field in the
        // panel's control column reads the same way. It was `text-left` until
        // 2026-11-03, which the aggregate's and the chart's fields never showed,
        // each being sized to its longest label, and the Search by list menu,
        // then a `MenuSelect` at the column's width, did (the maintainer).
        className={`${className} text-center`}
      >
        <span id={nameId} className={SR_ONLY}>
          {label}
        </span>
        {glyphOnly && current?.icon}
        <span id={valueId} className={glyphOnly ? SR_ONLY : 'block min-w-0 truncate'}>
          {current?.label ?? value}
        </span>
      </MenuButton>
      {(box || (sheet && open)) && (
        <Menu
          box={box}
          popoverRef={popoverRef}
          closing={closing}
          sheet={sheet ? { heading: label, onClose: () => setOpen(false) } : undefined}
        >
          <div
            ref={listRef}
            role="listbox"
            aria-label={label}
            aria-activedescendant={options[active] ? optionDomId(listId, options[active].value) : undefined}
            tabIndex={-1}
            onKeyDown={onListKeyDown}
            className={`${sheet ? MENU.sheetList : MENU.list} focus:outline-none`}
          >
            {options.map((option, i) => (
              <div
                key={option.value}
                id={optionDomId(listId, option.value)}
                role="option"
                aria-selected={option.value === value}
                onPointerMove={(e) => pointerMoved(e) && setActive(i)}
                onClick={() => pick(i)}
                className={`${MENU.option} ${option.icon ? MENU.glyphRow : ''} ${i === active ? MENU.active : ''} ${
                  option.value === value ? MENU.current : ''
                }`}
              >
                {option.icon}
                {option.label}
              </div>
            ))}
          </div>
        </Menu>
      )}
    </>
  )
}

/** One row of a `MenuBrowse`: a thing to pick, with what a reader needs to choose it. */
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

/** A heading of a `MenuBrowse`, in the menu's order. */
export interface BrowseGroup {
  name: string
  /** Words a search also finds the group's rows by, which the heading does not say. */
  words: readonly string[]
  /** The group whose heading this one opens under (#892). A group with none stands at the top. */
  parent?: string
}

interface MenuBrowseProps {
  /** What the choice is called: the field's accessible name (unless `labelledBy` gives one), the dialog's, and a phone sheet's heading. */
  label: string
  /** What the field reads while `value` names nothing. Unless it is the label, it joins the field's accessible name after the label, as a pick does, because a name must hold the words a control shows (WCAG 2.5.3; record 0288). */
  placeholder: string
  /**
   * The id of a visible heading that names the field (record 0288). When
   * given, the field is named by that heading and then the words it shows,
   * and `label` names only the dialog and a phone sheet's heading, so a
   * screen reader hears nothing the screen does not show.
   */
  labelledBy?: string
  /** The picked row's id, `other`'s value, or anything else for neither. */
  value: string
  items: readonly BrowseItem[]
  groups: readonly BrowseGroup[]
  /** The one row that is no item, last and under a rule: `Custom coordinates`. */
  other: { value: string; label: string }
  onChange: (value: string) => void
  /** The starred rows' ids, in the order the Starred group shows them. */
  starred: readonly string[]
  onToggleStar: (id: string) => void
  /** The field's width and insets, from the role its call site already wore. */
  className: string
  /** An element whose width the card takes: its descriptions wrap, so its rows have no width of their own. */
  widthRef: React.RefObject<HTMLElement | null>
  /** A phone: the menu opens in a bottom sheet headed by `label` (record 0252). */
  sheet?: boolean
  /**
   * What the trigger shows in place of a field holding the pick: the
   * Destinations section's `Search by list` (record 0355), a tile that adds a
   * list rather than a field that holds one. It names the trigger, which
   * wears the `tile` shape and no chevron.
   */
  face?: ReactNode
}

// The words on the menu itself, approved on 2026-11-05 (#848).
const SEARCH_PLACEHOLDER = 'Search lists'
const STARRED_HEADING = 'Starred'
const NOTHING_FOUND = 'Nothing found.'

// Every row a press picks or opens wears `data-browse-item`, and the arrow
// keys walk them in the order the card shows them.
const BROWSE_ITEMS = '[data-browse-item]'

/**
 * A choice of one row from dozens, as the one menu (#848, record 0281): the
 * Search by list menu's. `MenuSelect` is a short list a reader scans; this
 * is one they search and browse. A search box on top, the starred rows under
 * `Starred` once there are any, then each group as a heading that opens in
 * place, and `other` last under a rule. A group can stand
 * inside another (#892): a continent opens to its countries and a country to
 * its regions, each level set in by `MENU_BROWSE.nest`, with its own rows
 * after the groups it holds. Any number of groups stand open at once, so a
 * reader can hold North and South America side by side: a heading's press
 * opens or shuts it alone, and shutting one shuts the groups inside it too,
 * so it opens again one level deep. A heading's
 * count is every row under it, and a group with no row under it is not shown.
 *
 * Every row ends in its count. A row's star keeps it under Starred, and its
 * info button opens its description under it, one at a time. While something
 * is typed, the matches stand in for all of that, under their groups'
 * headings, each with its description under it and no info button: a reader
 * who is searching is comparing.
 *
 * Buttons in groups rather than a listbox, because a listbox holds options
 * and nothing else, and each row here carries two controls beside the pick.
 * So the keyboard goes into the search box, Tab walks every control, and the
 * arrow keys walk the rows a press picks or opens, Home and End their ends.
 * The picked row is `aria-current`. The card closes on a pick and never on a
 * star or an info press.
 *
 * It opens on the picked row's group and the groups above it, or on the only
 * top group when there is one (a lone heading over rows the reader would
 * otherwise open every time), else with every group shut. A phone gets the same rows in a sheet, where the keyboard stays down
 * until the reader taps the search box, so the list is not covered as it
 * opens.
 */
export function MenuBrowse({
  label,
  placeholder,
  labelledBy,
  value,
  items,
  groups,
  other,
  onChange,
  starred,
  onToggleStar,
  className,
  widthRef,
  sheet = false,
  face,
}: MenuBrowseProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  // Every open group by name. A group inside a shut one stays out of it.
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const [described, setDescribed] = useState<string | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  // Closed to the hook on a phone, whose sheet places and dismisses itself.
  const { popoverRef, box, closing } = usePopover({
    open: open && !sheet,
    onOpenChange: setOpen,
    triggerRef,
    initialFocusRef: inputRef,
    widthRef,
  })
  const baseId = useId()
  const nameId = useId()
  const valueId = useId()

  const picked = items.find((item) => item.id === value)
  const rowsOf = (name: string) => items.filter((item) => item.group === name)
  // Every row under a heading, its own and those of the groups inside it.
  const rowsUnder = (name: string): number =>
    rowsOf(name).length +
    groups.filter((group) => group.parent === name).reduce((sum, group) => sum + rowsUnder(group.name), 0)
  const kidsOf = (name: string | undefined) =>
    groups.filter((group) => group.parent === name && rowsUnder(group.name) > 0)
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
  const fieldText = picked ? picked.name : value === other.value ? other.label : placeholder
  const showsPlaceholder = !picked && value !== other.value

  function openMenu() {
    setQuery('')
    setDescribed(null)
    const top = kidsOf(undefined)
    setOpened(
      new Set(
        picked ? lineage(picked.group).map((group) => group.name) : top.length === 1 ? [top[0].name] : [],
      ),
    )
    setOpen(true)
  }

  function pick(next: string) {
    setOpen(false)
    if (next !== value) onChange(next)
  }

  // The arrow keys walk the rows a press picks or opens; Up from the first
  // goes back to the search box, where Down came from.
  function onBodyKeyDown(e: React.KeyboardEvent) {
    const rows = [...(bodyRef.current?.querySelectorAll<HTMLElement>(BROWSE_ITEMS) ?? [])]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    if (e.key === 'ArrowUp' && at === 0) {
      e.preventDefault()
      inputRef.current?.focus()
      return
    }
    const moved = nextActiveIndex(at, e.key, rows.length)
    if (moved === null) return
    e.preventDefault()
    rows[moved].focus()
  }

  // The spaces between a name, its count and the count's hidden noun are text
  // nodes of their own, for a screen reader alone: they draw nothing between
  // flex items or at a line's end, and a row's name is computed from its text
  // nodes, which without them reads `The Bulger List100peaks`.
  const row = (item: BrowseItem, searching: boolean) => {
    const isStarred = starred.includes(item.id)
    const isDescribed = searching || described === item.id
    const descriptionId = `${baseId}-about-${item.id}`
    return (
      <Fragment key={item.id}>
        <div className={MENU_BROWSE.row}>
          <button
            type="button"
            aria-pressed={isStarred}
            aria-label={`Star ${item.name}`}
            onClick={() => onToggleStar(item.id)}
            className={`${MENU_BROWSE.mark} ${isStarred ? MENU_BROWSE.markOn : MENU_BROWSE.markOff}`}
          >
            <IconStar filled={isStarred} />
          </button>
          <button
            type="button"
            data-browse-item=""
            aria-current={item.id === value ? 'true' : undefined}
            onClick={() => pick(item.id)}
            className={`${MENU_BROWSE.pick} ${item.id === value ? MENU.current : ''}`}
          >
            <span className="min-w-0 flex-1 truncate">{item.name}</span>{' '}
            <span className={MENU_BROWSE.count}>
              {item.count}{' '}
              <span className={SR_ONLY}>{item.count === 1 ? 'peak' : 'peaks'}</span>
            </span>
          </button>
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
          <p id={descriptionId} className={MENU_BROWSE.description}>
            {item.description}
          </p>
        )}
      </Fragment>
    )
  }

  const searching = query.trim() !== ''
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

  // One heading and, while it is open, the groups it holds and then its own rows.
  function branch(group: BrowseGroup): React.ReactNode {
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
          className={MENU_BROWSE.region}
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
            {rowsOf(group.name).map((item) => row(item, false))}
          </div>
        )}
      </Fragment>
    )
  }

  return (
    <>
      <MenuButton
        ref={triggerRef}
        shape={face === undefined ? 'field' : 'tile'}
        chevron={face === undefined}
        open={open}
        aria-haspopup="dialog"
        aria-labelledby={
          face !== undefined
            ? undefined
            : labelledBy !== undefined
              ? `${labelledBy} ${valueId}`
              : showsPlaceholder && placeholder === label
                ? nameId
                : `${nameId} ${valueId}`
        }
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault()
            openMenu()
          }
        }}
        className={face === undefined ? `${className} text-center` : className}
      >
        {face ?? (
          <>
            <span id={nameId} className={SR_ONLY}>
              {label}
            </span>
            <span id={valueId} className="block min-w-0 truncate">
              {fieldText}
            </span>
          </>
        )}
      </MenuButton>
      {(box || (sheet && open)) && (
        <Menu
          box={box}
          popoverRef={popoverRef}
          closing={closing}
          sheet={sheet ? { heading: label, onClose: () => setOpen(false) } : undefined}
        >
          <div className={MENU_BROWSE.top}>
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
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
              className={MENU_BROWSE.input}
            />
          </div>
          <div ref={bodyRef} role="group" aria-label={label} onKeyDown={onBodyKeyDown} className={sheet ? MENU.sheetList : MENU.list}>
            {searching ? (
              found.length === 0 ? (
                <p role="status" className={MENU_BROWSE.empty}>
                  {NOTHING_FOUND}
                </p>
              ) : (
                found.map(({ group, rows }) => (
                  <div key={group.name} role="group" aria-labelledby={`${baseId}-found-${group.name}`}>
                    <div id={`${baseId}-found-${group.name}`} className={MENU_BROWSE.heading}>
                      {group.name}
                    </div>
                    {rows.map((item) => row(item, true))}
                  </div>
                ))
              )
            ) : (
              <>
                {starredRows.length > 0 && (
                  <>
                    <div role="group" aria-labelledby={`${baseId}-starred`}>
                      <div id={`${baseId}-starred`} className={MENU_BROWSE.heading}>
                        {STARRED_HEADING}
                      </div>
                      {starredRows.map((item) => row(item, false))}
                    </div>
                    <div aria-hidden="true" className={MENU.divider} />
                  </>
                )}
                {kidsOf(undefined).map(branch)}
                <div aria-hidden="true" className={MENU.divider} />
                <button
                  type="button"
                  data-browse-item=""
                  aria-current={value === other.value ? 'true' : undefined}
                  onClick={() => pick(other.value)}
                  className={`${MENU_BROWSE.other} ${value === other.value ? MENU.current : ''}`}
                >
                  {other.label}
                </button>
              </>
            )}
          </div>
        </Menu>
      )}
    </>
  )
}
