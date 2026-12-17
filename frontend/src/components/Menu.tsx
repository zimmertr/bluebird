import { useContext, useId, useRef, useState, type ButtonHTMLAttributes, type ComponentProps, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import type { PopoverBox } from '../utils/listbox'
import { nextActiveIndex, optionDomId, pointerMoved } from '../utils/listbox'
import { usePopover } from '../hooks/usePopover'
import { MENU, MENU_CHEVRON, MENU_TRIGGER, SR_ONLY } from '../styles'
import BottomSheet from './BottomSheet'
import BrowseList, { type BrowseRows } from './BrowseList'
import SheetPage, { SheetPagesContext } from './SheetPage'
import { IconChevron } from './icons'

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
  sheet?: {
    heading: string
    onClose: () => void
    tourAnchor?: string
    /**
     * A sheet of its own even inside the Controls sheet, for a menu that also
     * opens where no sheet stands, so it is one sheet wherever it opens: the
     * score's explanation, from Metrics and from a marker card (TJ,
     * 2026-12-16; record 0457).
     */
    alone?: boolean
  }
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
 * On a phone every field menu stands in a bottom sheet instead (`sheet`), as
 * every phone menu does (records 0136 and 0252), and one opened from inside
 * the Controls sheet, the model list or an aggregate, is a page of that sheet
 * rather than a second one over it (`SheetPage`, record 0450). The choice is made here
 * rather than at each caller so that the rows are written once, inside the
 * one menu, for both.
 */
export default function Menu({ box, popoverRef, closing, sheet, children }: Props) {
  const pages = useContext(SheetPagesContext)
  if (sheet && pages && !sheet.alone) {
    return (
      <SheetPage pages={pages} heading={sheet.heading} onBack={sheet.onClose}>
        {children}
      </SheetPage>
    )
  }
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
   * because their sheet rises from below (record 0174). Inside a phone's
   * Controls sheet it points right, at the page a press opens (record 0450).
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
  const pages = useContext(SheetPagesContext)
  const place = chevronClassName ?? MENU_CHEVRON[shape]
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={open}
      {...rest}
      className={`${MENU_TRIGGER[shape]}${className ? ` ${className}` : ''}`}
    >
      {children}
      {chevron && <IconChevron up={!pages && open} className={pages ? `${place} -rotate-90` : place} />}
    </button>
  )
}

interface MenuOption<V extends string> {
  value: V
  label: string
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
   * A field of its own, or the left segment of a group that wears the field's
   * look (#499).
   */
  shape?: 'field' | 'segment'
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
        <span id={valueId} className="block min-w-0 truncate">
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
                className={`${MENU.option} ${i === active ? MENU.active : ''} ${
                  option.value === value ? MENU.current : ''
                }`}
              >
                {option.label}
              </div>
            ))}
          </div>
        </Menu>
      )}
    </>
  )
}

interface MenuBrowseProps extends BrowseRows {
  /** What the trigger shows: a glyph and a word. `label` names it, and holds that word (WCAG 2.5.3). */
  face: ReactNode
  /** Each list ticked while it is added; a tick adds it and an untick takes it away, so the menu stays open over several (record 0458). */
  ticked: ComponentProps<typeof BrowseList>['ticked']
  /** An element whose width the card takes: its descriptions wrap, so its rows have no width of their own. */
  widthRef: React.RefObject<HTMLElement | null>
  /** A phone: the lists open as a page of the Controls sheet headed `Lists`, as the model list does (record 0450). */
  sheet?: boolean
}

/**
 * The ready-made lists (`BrowseList`, record 0281) as the one menu: what the
 * Destinations section's List button opens at a desk. `MenuSelect` is a short
 * list a reader scans; this is one they search and browse. The keyboard goes
 * into the search box. A tick adds a list and the card stays, so several go
 * in at once; Escape, a press outside or the button shut it. A phone opens the
 * same list as a page of its Controls sheet (record 0451), the same rows
 * ticked the same way (TJ, 2026-12-16; record 0458).
 */
export function MenuBrowse({ label, face, ticked, widthRef, sheet = false, ...rows }: MenuBrowseProps) {
  const [open, setOpen] = useState(false)
  // A new list for each opening, so it forgets the last one's search and groups.
  const [openings, setOpenings] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  // Closed to the hook on a phone, whose page places and dismisses itself.
  const { popoverRef, box, closing } = usePopover({
    open: open && !sheet,
    onOpenChange: setOpen,
    triggerRef,
    initialFocusRef: inputRef,
    widthRef,
  })
  function openMenu() {
    setOpenings((n) => n + 1)
    setOpen(true)
  }
  return (
    <>
      <MenuButton
        ref={triggerRef}
        shape="tile"
        chevron={false}
        open={open}
        aria-haspopup="dialog"
        aria-label={label}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault()
            openMenu()
          }
        }}
      >
        {face}
      </MenuButton>
      {sheet && open && (
        <Menu box={null} popoverRef={popoverRef} closing={false} sheet={{ heading: 'Lists', onClose: () => setOpen(false) }}>
          <BrowseList key={openings} {...rows} label={label} ticked={ticked} framed />
        </Menu>
      )}
      {box && (
        <Menu box={box} popoverRef={popoverRef} closing={closing}>
          <BrowseList key={openings} {...rows} label={label} inputRef={inputRef} ticked={ticked} />
        </Menu>
      )}
    </>
  )
}
