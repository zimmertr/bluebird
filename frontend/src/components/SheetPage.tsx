import { createContext, useContext, useEffect, useId, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDialog } from '../hooks/useDialog'
import { BOTTOM_SHEET, CONTROLS_SHEET, SHEET_PAGE } from '../styles'
import { IconFold } from './icons'

/** What the Controls sheet lends a page opened from inside it (`BottomSheet`'s `kept`). */
export interface SheetPages {
  /** The box over the sheet's tabs and panel, under its grip, or null until it mounts. */
  slot: HTMLElement | null
  /** Whether the sheet is up. One that goes down takes its page with it. */
  open: boolean
  /** The sheet's own Done. */
  onDone: () => void
  /** A press on the page's title row, which drags the sheet as its own does. */
  onGripDown: (e: PointerEvent) => void
}

/** Inside a phone's Controls sheet, its pages; null everywhere else. */
export const SheetPagesContext = createContext<SheetPages | null>(null)

interface Props {
  pages: SheetPages
  /** The word of the label the field stands beside, as a menu's sheet is headed. */
  heading: string
  /** Back to the tab the page was opened from. */
  onBack: () => void
  children: ReactNode
}

/**
 * A menu opened from inside a phone's Controls sheet, as a page that takes
 * the sheet over (record 0450): its title where the tabs stand, behind an
 * arrow that goes back to them, and the menu under it. The menu rose as a
 * second sheet over the first until then, from a field that looked like a
 * dropdown (TJ, 2026-12-15).
 *
 * A dialog of its own over the sheet's: it takes the keyboard, keeps Tab, and
 * Escape goes back one step rather than shutting the sheet (`useDialog`).
 */
export default function SheetPage({ pages, heading, onBack, children }: Props) {
  const { slot, open, onDone, onGripDown } = pages
  const headingId = useId()
  const panelRef = useDialog(onBack)
  useEffect(() => {
    if (!open) onBack()
    // The sheet going down is the one thing that closes it from here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  if (!slot) return null
  return createPortal(
    <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={headingId} tabIndex={-1} className={SHEET_PAGE.page}>
      <div
        className={`${CONTROLS_SHEET.head} ${SHEET_PAGE.band}`}
        onPointerDown={(e) => {
          if (!(e.target as Element).closest('button')) onGripDown(e)
        }}
      >
        <h2 id={headingId}>
          <button type="button" onClick={onBack} className={SHEET_PAGE.back}>
            <IconFold open={false} className="rotate-180" />
            {heading}
          </button>
        </h2>
        <button type="button" onClick={onDone} className={BOTTOM_SHEET.done}>
          Done
        </button>
      </div>
      <div className={BOTTOM_SHEET.body}>
        <div className="flex flex-col pb-4">{children}</div>
      </div>
    </div>,
    slot,
  )
}
