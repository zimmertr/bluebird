import { useRef, useState, type RefObject } from 'react'
import { usePopover } from '../hooks/usePopover'
import { SCORE_NOUN } from '../metrics'
import { ICON_ACTION, ICON_FRAMED, INFO_BUTTON, METRIC_INFO_IN_LINE, SCORE_INFO_CARD, SCORE_RULE } from '../styles'
import Menu from './Menu'
import ScoreRule from './ScoreRule'
import { SCORE_INFO_LABEL } from '../utils/destinationCard'
import { IconClose, IconInfo } from './icons'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The (i) that opened it, which the card stands under and the keyboard goes back to. */
  triggerRef: RefObject<HTMLElement | null>
  /**
   * A phone (#696): the explanation is a bottom sheet headed by the score's
   * name, as Messages is, and a sheet of its own over the Controls sheet
   * too, so it reads the same from Metrics as from a marker card (record 0457).
   */
  sheet?: boolean
}

/**
 * What an (i) beside the Bluebird score opens (record 0366): the score's
 * name, its rule and the way to the Scoring page, on the one menu's card
 * under the (i) on a computer and in a bottom sheet on a phone. A button the
 * reader presses, never a tooltip, so a phone has it too. The card has its
 * own × (TJ, 2026-12-10), and Escape or a press outside closes it too, as
 * every menu's card does; the sheet closes the way every sheet does.
 */
export default function ScoreInfo({ open, onOpenChange, triggerRef, sheet = false }: Props) {
  // Closed to the popover's hook on a phone, whose sheet places and dismisses
  // itself, as `RemovedPicker` does.
  const { popoverRef, box, closing } = usePopover({
    open: open && !sheet,
    onOpenChange,
    triggerRef,
    onTurnOnly: true,
  })
  if (!open && !closing) return null
  if (sheet && !open) return null
  const close = () => {
    onOpenChange(false)
    triggerRef.current?.focus()
  }
  return (
    <Menu
      box={box}
      popoverRef={popoverRef}
      closing={closing}
      sheet={sheet ? { heading: SCORE_NOUN, onClose: () => onOpenChange(false), alone: true } : undefined}
    >
      {sheet ? (
        <div className={SCORE_INFO_CARD.sheet}>
          <ScoreRule tier="card" link />
        </div>
      ) : (
        // The marker card's head band, its name and × on it (record 0386).
        <div className={SCORE_INFO_CARD.card}>
          <div className={SCORE_INFO_CARD.head}>
            <p className={SCORE_RULE.card.heading}>{SCORE_NOUN}</p>
            <button type="button" aria-label="Close" onClick={close} className={ICON_FRAMED.button}>
              <IconClose size={ICON_FRAMED.glyph} />
            </button>
          </div>
          <div className={SCORE_INFO_CARD.body}>
            <ScoreRule tier="card" link />
          </div>
        </div>
      )}
    </Menu>
  )
}

/**
 * An (i) that opens the score's explanation by itself (record 0366): beside
 * the score's name in Metrics and the map legend's score key, where a reader
 * meets the score before any card. It holds its own open state; a card's (i)
 * is markup in a map popup, so `MapStage` holds that one's. `inLine` is the
 * score's row in the Metrics grid, where the (i) must not stand
 * taller than the label line beside it (`METRIC_INFO_IN_LINE`, record 0410).
 */
export function ScoreInfoButton({ sheet = false, inLine = false }: { sheet?: boolean; inLine?: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={SCORE_INFO_LABEL}
        onClick={() => setOpen((o) => !o)}
        className={`${INFO_BUTTON} ${ICON_ACTION} ${inLine ? METRIC_INFO_IN_LINE : ''}`}
      >
        <IconInfo />
      </button>
      <ScoreInfo open={open} onOpenChange={setOpen} triggerRef={ref} sheet={sheet} />
    </>
  )
}
