import { useDialog } from '../hooks/useDialog'
import { BUTTON_PRIMARY, DIALOG_FOOT, LAYER, LINK, PROSE, SURFACE_CARD } from '../styles'
import { AVALANCHE_ORG, AVALANCHE_ORG_HREF } from '../utils/avalanche'

const AVALANCHE_LINK = (
  <a href={AVALANCHE_ORG_HREF} target="_blank" rel="noopener noreferrer" className={LINK}>
    {AVALANCHE_ORG}
  </a>
)

/**
 * The two paragraphs, in the maintainer's words (TJ, 2026-12-18), which the
 * Terms page repeats under Safety: a notice agreed to once a month needs a
 * place a link can reach. A change to either is a change to what the reader
 * agreed to, so `AVALANCHE_TERMS` in `utils/viewPrefs.ts` moves with it.
 */
export function AvalancheTerms({ className }: { className: string }) {
  return (
    <>
      <p className={className}>
        Do not use Bluebird Forecast to determine whether or not it is safe to move through avalanche
        terrain. This data is obtained from {AVALANCHE_LINK}. The data can be late, inaccurate, or
        missing. And each forecast covers an entire zone, not a specific slope.
      </p>
      <p className={className}>
        Before every trip, read the full forecast from your local avalanche center at {AVALANCHE_LINK}.
      </p>
    </>
  )
}

/**
 * What stands in front of the Avalanche danger layer (#1062): no rating is
 * drawn, listed or put on a card until the reader agrees. Every way out but
 * the one button declines, Escape, Enter on the card and a press beside it
 * included, so nothing is agreed to by accident.
 */
export default function AvalancheNotice({ onAgree, onDecline }: { onAgree: () => void; onDecline: () => void }) {
  const panelRef = useDialog(onDecline)
  return (
    <div
      className={`fixed inset-0 ${LAYER.modal} flex items-center justify-center bg-scrim/60 backdrop-blur-sm p-2 sm:p-4`}
      // The desk's Layers card under it shuts on any press it hears outside
      // itself, and the reader is answering the row they ticked in it.
      onPointerDown={(e) => e.nativeEvent.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) onDecline()
      }}
    >
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="avalanche-title"
        aria-describedby="avalanche-terms"
        tabIndex={-1}
        className={`${SURFACE_CARD} w-full max-w-md max-h-full overflow-y-auto focus:outline-none`}
      >
        <div className="px-4 py-3 space-y-2.5">
          <h2 id="avalanche-title" className={PROSE.title}>Avalanche danger is not safety advice</h2>
          <div id="avalanche-terms" className="space-y-2.5">
            <AvalancheTerms className={PROSE.body} />
          </div>
        </div>
        <div className={DIALOG_FOOT.bar}>
          <button type="button" onClick={onDecline} className={DIALOG_FOOT.secondary}>
            Cancel
          </button>
          <button type="button" onClick={onAgree} className={BUTTON_PRIMARY}>
            I agree
          </button>
        </div>
      </div>
    </div>
  )
}
