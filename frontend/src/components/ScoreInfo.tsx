import type { RefObject } from 'react'
import { usePopover } from '../hooks/usePopover'
import { SCORE_NOUN } from '../metrics'
import { PROSE } from '../styles'
import Menu from './Menu'
import ScoreRule from './ScoreRule'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The info button on the card's score heading, which the card stands under and the keyboard goes back to. */
  triggerRef: RefObject<HTMLElement | null>
  /** A phone (#696): the popup is a bottom sheet headed by the score's name, as Messages is. */
  sheet?: boolean
}

/**
 * What the info button on a card's score heading opens (record 0366): the
 * score's name, its rule and the way to the Scoring page, on the one menu's
 * card at a desk and in a bottom sheet on a phone. A button the reader
 * presses, never a tooltip, so a phone has it too. Escape or a press outside
 * closes it, as every menu's card does.
 */
export default function ScoreInfo({ open, onOpenChange, triggerRef, sheet = false }: Props) {
  // Closed to the popover's hook on a phone, whose sheet places and dismisses
  // itself, as `RemovedPicker` does.
  const { popoverRef, box, closing } = usePopover({ open: open && !sheet, onOpenChange, triggerRef })
  if (!open && !closing) return null
  if (sheet && !open) return null
  return (
    <Menu
      box={box}
      popoverRef={popoverRef}
      closing={closing}
      sheet={sheet ? { heading: SCORE_NOUN, onClose: () => onOpenChange(false) } : undefined}
    >
      <div className={`flex flex-col gap-2 ${sheet ? 'w-full px-2' : 'w-72 max-w-full p-3'}`}>
        {!sheet && <p className={PROSE.heading}>{SCORE_NOUN}</p>}
        <ScoreRule link />
      </div>
    </Menu>
  )
}
