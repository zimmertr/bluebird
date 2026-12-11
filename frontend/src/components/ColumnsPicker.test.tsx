import { useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import ColumnsPicker from './ColumnsPicker'
import type { SortBy } from '../types'
import { displayedColumns, headerGroups } from '../utils/tableColumns'
import { DRAG_THRESHOLD_PX } from '../utils/columnDrag'
import { placeAt, render } from '../testSupport/render'
import { MENU } from '../styles'

// The real column list, ranked by the total precipitation, so the ranked group
// is the four precipitation columns and everything else is free to hide.
const SORT_BY: SortBy = 'precip_total_in'
const COLUMNS = displayedColumns(false, SORT_BY)
const ALL = new Set(COLUMNS.map((c) => c.key as string))

function Picker(props: {
  open?: boolean
  onVisibilityChange?: (keys: Set<string>) => void
  onColumnMove?: (from: string, to: string) => void
  onReset?: () => void
  atDefault?: boolean
  sheet?: boolean
  onOpenChange?: (open: boolean) => void
  rankedBy?: SortBy | null
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button ref={triggerRef}>Columns</button>
      <ColumnsPicker
        open={props.open ?? true}
        onOpenChange={props.onOpenChange ?? (() => {})}
        columns={COLUMNS}
        rankedBy={props.rankedBy === undefined ? SORT_BY : props.rankedBy}
        visibleKeys={ALL}
        onVisibilityChange={props.onVisibilityChange ?? (() => {})}
        onColumnMove={props.onColumnMove}
        onReset={props.onReset ?? (() => {})}
        atDefault={props.atDefault ?? true}
        triggerRef={triggerRef}
        sheet={props.sheet}
      />
    </>
  )
}

const placeRows = () =>
  [...screen.getByRole('group', { name: 'Columns' }).children].forEach((row, i) =>
    placeAt(row, { left: 0, top: i * 24, width: 200, height: 24 }),
  )
const box = (label: string) => screen.getByRole('checkbox', { name: `${label} column` })
const grip = (label: string) =>
  screen.getByRole('button', { name: `Move the ${label} column. Use the arrow keys.` })

describe('visibility', () => {
  it('draws nothing while closed', () => {
    render(<Picker open={false} />)
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
  })

  // No visible heading (the maintainer, 2026-10-14): the list is named by the
  // button's word, the way the Models menu beside it has no heading either.
  it('lists every column in a group named Columns, under no heading', () => {
    render(<Picker />)
    const group = screen.getByRole('group', { name: 'Columns' })
    expect(within(group).getAllByRole('checkbox')).toHaveLength(COLUMNS.length)
    expect(screen.queryByText('Display columns')).toBeNull()
    expect(group.closest('[style]')!.children[0]).toBe(group)
  })

  it('holds the ranked group on screen', () => {
    render(<Picker />)
    const ranked = COLUMNS.filter((c) => (c.key as string).startsWith('precip_'))
    expect(ranked.length).toBeGreaterThan(0)
    for (const col of ranked) expect((box(col.label as string) as HTMLInputElement).disabled).toBe(true)
    expect((box('Name') as HTMLInputElement).disabled).toBe(false)
  })

  // The score ranks with the last metric picked still in `sortBy`, AQI by
  // default, whose columns were held on (TJ, 2026-12-11): under the score no
  // metric's box is.
  it('holds no metric on screen while the score ranks', () => {
    render(<Picker rankedBy={null} />)
    for (const col of COLUMNS.filter((c) => (c.key as string).startsWith('precip_'))) {
      expect((box(col.label as string) as HTMLInputElement).disabled).toBe(false)
    }
  })

  // Disabled says a box cannot be unticked and never why, so each ranked box
  // carries the reason as its description (#576).
  it('says why a ranked box is held', () => {
    render(<Picker />)
    const ranked = COLUMNS.filter((c) => (c.key as string).startsWith('precip_'))
    for (const col of ranked) {
      expect(
        screen.getByRole('checkbox', { name: `${col.label} column`, description: 'Shown while this metric ranks.' }),
      ).toBeTruthy()
    }
    expect(box('Name').getAttribute('aria-describedby')).toBeNull()
  })

  // The raised fill under the pointer on every row that can be unticked
  // (record 0201), and none on a held one, where a press does nothing.
  it('lights every row a press acts on, and no held one', () => {
    const lit = (label: string) => box(label).closest('label')!.className.split(' ').includes(MENU.hover)
    render(<Picker />)
    expect(lit('Name')).toBe(true)
    const ranked = COLUMNS.find((c) => (c.key as string).startsWith('precip_'))!
    expect(lit(ranked.label as string)).toBe(false)
  })

  it('hides a column when it is unticked', async () => {
    const onVisibilityChange = vi.fn()
    const { user } = render(<Picker onVisibilityChange={onVisibilityChange} />)
    await user.click(box('Type'))
    const next = onVisibilityChange.mock.lastCall?.[0] as Set<string>
    expect(next.has('type')).toBe(false)
    expect(next.size).toBe(ALL.size - 1)
  })

  // A press with Shift held reaches every row from the last pressed to this
  // one (record 0209), and the ranked rows it crosses stay on screen.
  it('unticks every row between the last press and a Shift-click, but a ranked one', () => {
    const onVisibilityChange = vi.fn()
    render(<Picker onVisibilityChange={onVisibilityChange} />)
    const first = COLUMNS[0].label as string
    const last = COLUMNS[COLUMNS.length - 1].label as string
    fireEvent.click(box(first))
    expect((onVisibilityChange.mock.lastCall?.[0] as Set<string>).size).toBe(ALL.size - 1)
    fireEvent.click(box(last), { shiftKey: true })
    const next = onVisibilityChange.mock.lastCall?.[0] as Set<string>
    const ranked = COLUMNS.filter((c) => (c.key as string).startsWith('precip_')).map((c) => c.key as string)
    expect([...next].sort()).toEqual([...ranked].sort())
  })

  it('reaches back to the last plain press, not the one before it', () => {
    const onVisibilityChange = vi.fn()
    render(<Picker onVisibilityChange={onVisibilityChange} />)
    const [a, b, c] = COLUMNS.filter((col) => !(col.key as string).startsWith('precip_')).slice(0, 3)
    fireEvent.click(box(a.label as string))
    fireEvent.click(box(b.label as string))
    fireEvent.click(box(c.label as string), { shiftKey: true })
    // The anchor is b, so the run is b to c; a is outside it, and the picker
    // reads every box off the one set it is handed, where a is still on.
    const next = onVisibilityChange.mock.lastCall?.[0] as Set<string>
    expect(next.has(a.key as string)).toBe(true)
    expect(next.has(b.key as string)).toBe(false)
    expect(next.has(c.key as string)).toBe(false)
    expect(next.size).toBe(ALL.size - 2)
  })
})

describe('Reset all', () => {
  // Always drawn and greyed at the default (record 0209), the way Clear
  // filters is, under the rows on a desk and last in the sheet.
  it('stands greyed under the rows at the default, and resets otherwise', () => {
    const onReset = vi.fn()
    const { rerender } = render(<Picker onReset={onReset} atDefault />)
    const reset = () => screen.getByRole('button', { name: 'Reset all' }) as HTMLButtonElement
    expect(reset().disabled).toBe(true)
    const group = screen.getByRole('group', { name: 'Columns' })
    expect(group.compareDocumentPosition(reset()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(group.closest('[style]')!.contains(reset())).toBe(true)
    rerender(<Picker onReset={onReset} atDefault={false} />)
    expect(reset().disabled).toBe(false)
    fireEvent.click(reset())
    expect(onReset).toHaveBeenCalledOnce()
  })

  it('is the last row of the phone sheet', () => {
    render(<Picker sheet atDefault={false} />)
    const sheet = screen.getByRole('dialog', { name: 'Columns' })
    const reset = screen.getByRole('button', { name: 'Reset all' })
    expect(sheet.contains(reset)).toBe(true)
    const boxes = within(sheet).getAllByRole('checkbox')
    expect(boxes[boxes.length - 1].compareDocumentPosition(reset) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('reordering', () => {
  it('draws no grip where the surface cannot reorder', () => {
    render(<Picker />)
    expect(screen.queryByRole('button', { name: /^Move the/ })).toBeNull()
  })

  it('moves a column one place per arrow key', async () => {
    const onColumnMove = vi.fn()
    const { user } = render(<Picker onColumnMove={onColumnMove} />)
    grip('Type').focus()
    await user.keyboard('{ArrowUp}')
    expect(onColumnMove).toHaveBeenLastCalledWith('type', COLUMNS[COLUMNS.findIndex((c) => c.key === 'type') - 1].key)
    await user.keyboard('{ArrowDown}')
    expect(onColumnMove).toHaveBeenLastCalledWith('type', COLUMNS[COLUMNS.findIndex((c) => c.key === 'type') + 1].key)
  })

  it('makes no move past either end of the list', async () => {
    const onColumnMove = vi.fn()
    const { user } = render(<Picker onColumnMove={onColumnMove} />)
    grip(COLUMNS[0].label as string).focus()
    await user.keyboard('{ArrowUp}')
    // The last row is a metric's heading, whose grip carries its columns.
    grip(headerGroups(COLUMNS).slice(-1)[0].label).focus()
    await user.keyboard('{ArrowDown}')
    expect(onColumnMove).not.toHaveBeenCalled()
  })

  it('moves a column to the row a drag is released over', () => {
    const onColumnMove = vi.fn()
    render(<Picker onColumnMove={onColumnMove} />)
    // One 24px row per row of the list, top to bottom: a column that stands
    // alone, a metric's heading, and each column under it.
    placeRows()
    const from = grip('Name')
    const target = COLUMNS[3]
    fireEvent.pointerDown(from, { clientX: 190, clientY: 12, pointerId: 1, pointerType: 'mouse' })
    fireEvent.pointerMove(from, { clientX: 190, clientY: 3 * 24 + 12, pointerType: 'mouse' })
    // The ghost follows the pointer while the row is carried.
    expect(screen.getAllByText('Name')).toHaveLength(2)
    fireEvent.pointerUp(from)
    expect(onColumnMove).toHaveBeenCalledWith('name', target.key)
    expect(screen.getAllByText('Name')).toHaveLength(1)
  })

  it('treats a press that barely moves as no drag at all', () => {
    const onColumnMove = vi.fn()
    render(<Picker onColumnMove={onColumnMove} />)
    placeRows()
    const from = grip('Name')
    fireEvent.pointerDown(from, { clientX: 190, clientY: 12, pointerId: 1, pointerType: 'mouse' })
    fireEvent.pointerMove(from, { clientX: 190, clientY: 12 + DRAG_THRESHOLD_PX - 1, pointerType: 'mouse' })
    fireEvent.pointerUp(from)
    expect(onColumnMove).not.toHaveBeenCalled()
  })
})

// A phone's Columns menu is a bottom sheet (#696; record 0136): the same
// group and the same grips, headed by the button's word, closed by Done.
describe('on a phone', () => {
  it('lists the same columns in a sheet headed Columns', () => {
    const onOpenChange = vi.fn()
    render(<Picker sheet onOpenChange={onOpenChange} />)
    const dialog = screen.getByRole('dialog', { name: 'Columns' })
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(COLUMNS.length)
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('draws nothing while closed', () => {
    render(<Picker sheet open={false} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
