import { useId, useRef, useState } from 'react'
import { SortBy } from '../types'
import { ColDef, headerGroups, rankedGroup, stepTarget, subHeaderCol, type HeaderGroup } from '../utils/tableColumns'
import { usePopover } from '../hooks/usePopover'
import { useShiftRange } from '../hooks/useShiftRange'
import { shiftHeld } from '../utils/rangeSelect'
import Menu from './Menu'
import BottomSheet from './BottomSheet'
import { CHOICE_INPUT, CHOICE_ROW, CONTROL_SIZE, DISABLED, DRAG, FOCUS_RING, LINK_ACTION, MENU, SR_ONLY } from '../styles'
import { IconGrip } from './icons'
import {
  GHOST_MAX_PX,
  dragBegins,
  dropEdge,
  ghostLeft,
  keyAtPosition,
  travel,
  type ColumnSpan,
} from '../utils/columnDrag'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  columns: ColDef[]
  /** The metric that ranks, whose columns cannot be hidden, or null while the Bluebird score ranks (`rankedGroup`). */
  rankedBy: SortBy | null
  visibleKeys: Set<string>
  onVisibilityChange: (keys: Set<string>) => void
  // Move one column to where another sits. The picker names the two columns
  // and nothing else: the key list is `useTableView`'s, and `moveColumn` owns the move.
  onColumnMove?: (fromKey: string, toKey: string) => void
  /** Reset all: every box back to its default (`useTableView.resetColumns`). */
  onReset: () => void
  /** Whether the boxes already show the default, which greys Reset all (record 0209). */
  atDefault: boolean
  /** The Columns button, which the menu stands 4px under at its rows' width (record 0201). */
  triggerRef: React.RefObject<HTMLButtonElement | null>
  /** A phone (#696): the menu is a bottom sheet rather than a card under its button. */
  sheet?: boolean
}

export default function ColumnsPicker({
  open,
  onOpenChange,
  columns,
  rankedBy,
  visibleKeys,
  onVisibilityChange,
  onColumnMove,
  onReset,
  atDefault,
  triggerRef,
  sheet = false,
}: Props) {
  // Closed to the popover's hook on a phone, whose sheet places and dismisses
  // itself: a press inside the sheet would read as a press outside the card.
  const { popoverRef, box, closing } = usePopover({ open: open && !sheet, onOpenChange, triggerRef })
  const rankedNoteId = useId()
  // A press with Shift held reaches every row from the last pressed one to
  // this one (record 0209); the rows' order is the list's, which a drag moves.
  const press = useShiftRange(open)
  const order = columns.map((c) => c.key as string)

  const ranked = rankedGroup(rankedBy)

  // The row elements, so a drag can ask which one the pointer is over. A ref
  // rather than state: it is read during a pointer move and never rendered.
  const rowsRef = useRef(new Map<string, HTMLElement>())
  // What a drag is carrying and where it would put it, drawn as a ghost under
  // the pointer and a line in the gap. The move itself lands on release, the
  // same as the table's: reordering on every frame moves the list under the
  // reader's hand while they are still choosing.
  const [carry, setCarry] = useState<{
    key: string
    label: string
    x: number
    y: number
  } | null>(null)
  const [insert, setInsert] = useState<{ y: number; left: number; width: number } | null>(
    null,
  )

  // A press on a grip. It is not a drag until it has travelled far enough (a
  // mouse) or been held long enough (a finger) — `columnDrag.ts` owns which
  // question each pointer is asked, and the answer is what keeps a tap on the
  // grip from stealing the row's own click.
  function beginDrag(e: React.PointerEvent, key: string, label: string) {
    if (!onColumnMove) return
    e.preventDefault()
    const grip = e.currentTarget as HTMLElement
    grip.setPointerCapture(e.pointerId)
    const startedAt = performance.now()
    const startX = e.clientX
    const startY = e.clientY
    let landing: string | null = null
    let live = false

    const spans = (): ColumnSpan[] =>
      [...rowsRef.current.entries()].map(([rowKey, el]) => {
        const rect = el.getBoundingClientRect()
        return { key: rowKey, start: rect.top, end: rect.bottom }
      })

    const move = (ev: PointerEvent) => {
      if (!live) {
        const far = travel(ev.clientX - startX, ev.clientY - startY)
        if (!dragBegins(ev.pointerType, far, performance.now() - startedAt)) return
        live = true
      }
      const here = spans()
      landing = keyAtPosition(here, ev.clientY)
      setCarry({ key, label, x: ev.clientX, y: ev.clientY })

      const edge = dropEdge(here, key, ev.clientY)
      const row = edge && rowsRef.current.get(edge.key)
      if (row) {
        const rect = row.getBoundingClientRect()
        setInsert({
          y: edge.after ? rect.bottom : rect.top,
          left: rect.left,
          width: rect.width,
        })
      }
    }

    const end = () => {
      grip.removeEventListener('pointermove', move)
      grip.removeEventListener('pointerup', end)
      grip.removeEventListener('pointercancel', end)
      if (live && landing && landing !== key) onColumnMove(key, landing)
      setCarry(null)
      setInsert(null)
    }

    grip.addEventListener('pointermove', move)
    grip.addEventListener('pointerup', end)
    grip.addEventListener('pointercancel', end)
  }

  // The rows a drag measures and lands on: a column that stands alone, and a
  // metric's heading, which carries its columns (PR 1048, task 8). The
  // columns under a heading are not among them; they move with it.
  const unitRef = (key: string) => (el: HTMLElement | null) => {
    if (el) rowsRef.current.set(key, el)
    else rowsRef.current.delete(key)
  }

  // The grip: a drag moves the column or the metric, and the arrow keys move
  // it one place at a time, which is the whole keyboard path for reordering
  // on either surface. It is a button so it can be reached at all.
  const grip = (key: string, label: string, carried: boolean) =>
    onColumnMove && (
      <button
        type="button"
        onPointerDown={(e) => beginDrag(e, key, label)}
        onClick={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          const delta = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : null
          if (delta === null) return
          // At either end there is nowhere to go and the key keeps its
          // default, so the list can still scroll.
          const to = stepTarget(order, key, delta)
          if (to === null) return
          e.preventDefault()
          onColumnMove(key, to)
        }}
        aria-label={`Move the ${label} column. Use the arrow keys.`}
        className={`${DRAG.grip} ${carried ? DRAG.gripActive : ''} px-1`}
      >
        <IconGrip />
      </button>
    )

  // One column's box. `text` is what the row shows: the label, or under a
  // metric's heading the aggregate alone.
  const checkRow = (col: ColDef, text: string, unit: boolean) => {
    const isRanked = ranked.has(col.key)
    const isCarried = unit && carry?.key === col.key
    return (
      <label
        key={col.key}
        ref={unit ? unitRef(col.key) : undefined}
        // The raised fill under the pointer on a desk's rows, but not on the
        // ranked column's, which cannot be unticked.
        className={`${CHOICE_ROW} ${sheet ? 'px-1' : MENU.row} ${!sheet && !isRanked ? MENU.hover : ''} ${
          isCarried ? DRAG.carried : ''
        } ${unit ? '' : 'pl-6'}`}
      >
        <input
          type="checkbox"
          checked={visibleKeys.has(col.key)}
          disabled={isRanked}
          // Disabled says it cannot be unticked and never why (#576).
          aria-describedby={isRanked ? rankedNoteId : undefined}
          onChange={(e) => {
            const next = new Set(visibleKeys)
            // A ranked column's box is disabled, so no press lands on it, and
            // a Shift range that crosses one leaves it as it is: shown.
            for (const key of press(order, col.key, shiftHeld(e))) {
              if (ranked.has(key)) continue
              if (e.target.checked) next.add(key)
              else next.delete(key)
            }
            onVisibilityChange(next)
          }}
          className={CHOICE_INPUT}
          aria-label={`${col.label} column`}
        />
        <span className="flex-1">{text}</span>
        {unit && grip(col.key, col.label, isCarried)}
      </label>
    )
  }

  // A metric's heading over its columns' boxes, as the table's header stands
  // over its columns.
  const groupRows = (group: HeaderGroup) => {
    const key = group.cols[0].key as string
    const isCarried = carry?.key === key
    return [
      <div
        key={`group-${key}`}
        ref={unitRef(key)}
        className={`flex items-center ${sheet ? 'px-1' : MENU.row} ${isCarried ? DRAG.carried : ''}`}
      >
        <span className={`flex-1 ${MENU.heading}`}>{group.label}</span>
        {grip(key, group.label, isCarried)}
      </div>,
      ...group.cols.map((col) => checkRow(col, subHeaderCol(col, group).label, false)),
    ]
  }

  const rows = headerGroups(columns).flatMap((group) =>
    group.cols.length === 1 ? [checkRow(group.cols[0], group.cols[0].label, true)] : groupRows(group),
  )

  const outside = (
    <>
      {/* The one reason every ranked box points at. */}
      <span id={rankedNoteId} className={SR_ONLY}>
        Shown while this metric ranks.
      </span>

      {carry && (
        <>
          <div
            className={DRAG.ghost}
            style={{
              left: ghostLeft(carry.x, window.innerWidth),
              top: carry.y - 10,
              maxWidth: GHOST_MAX_PX,
            }}
          >
            {carry.label}
          </div>
          {insert && (
            <div
              className={DRAG.insert}
              style={{ left: insert.left, top: insert.y - 1, width: insert.width, height: 2 }}
            />
          )}
        </>
      )}
    </>
  )

  // Always drawn and greyed at the default (record 0209), the way Clear
  // filters is: a control that comes and goes has to be found again.
  const resetAll = (
    <button
      type="button"
      onClick={onReset}
      disabled={atDefault}
      className={`${CONTROL_SIZE} ${LINK_ACTION} ${FOCUS_RING} ${DISABLED} cursor-pointer`}
    >
      Reset all
    </button>
  )

  // A phone's sheet holds the rows bare, so each is a row of the sheet with
  // the rule between them, and Reset all is its last row; the dialog's own
  // name, the button's word, is what the group's name says on a desk.
  if (sheet) {
    return open ? (
      <BottomSheet heading="Columns" onClose={() => onOpenChange(false)} outside={outside}>
        {rows}
        <div className="flex items-center px-2">{resetAll}</div>
      </BottomSheet>
    ) : null
  }

  if (!box) return null

  return (
    // No heading (the maintainer, 2026-10-14): under a button called Columns
    // it said the button's word again, and the Models menu beside it has
    // none. The list keeps that word as its accessible name.
    <Menu box={box} popoverRef={popoverRef} closing={closing}>
      <div role="group" aria-label="Columns" className={MENU.list}>
        {rows}
      </div>
      <div className={MENU.foot}>{resetAll}</div>
      {outside}
    </Menu>
  )
}
