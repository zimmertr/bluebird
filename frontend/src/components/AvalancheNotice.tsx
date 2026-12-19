import { useDialog } from '../hooks/useDialog'
import { BUTTON_PRIMARY, DIALOG_FOOT, LAYER, PROSE, SURFACE_CARD } from '../styles'
import AvalancheTerms from './AvalancheTerms'

/**
 * What stands in front of the Avalanche danger layer (#1062): no rating is
 * drawn, listed or put on a card until the reader agrees. Every way out but
 * the one button declines, Escape, Enter on the card and a press beside it
 * included, so nothing is agreed to by accident. A chunk of its own, fetched
 * when it is first asked for, because most readers never ask.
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
