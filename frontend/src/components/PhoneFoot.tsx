import { useEffect, useRef } from 'react'
import type { PanelMessages } from '../hooks/usePanelMessages'
import { MAP_FAB_SLOT } from '../styles'
import type { ActionWord } from '../utils/analysis/analyzeGate'
import AnalyzeSplit from './AnalyzeSplit'

interface PhoneFootProps {
  /** Where the button's bottom edge stands (`fabBottomPx`), which `MapStage` works out from the sheet's lift. */
  fabBottomPx: number
  /**
   * Receives the button's width when it is measured: the widest word's in the
   * phone's own face and the count beside it, which the opened credit line
   * stops short of (map.css).
   */
  onFabPx: (px: number) => void
  /** The panel's Analyze gate (`analyzeGateFor`), which the button shares. */
  analyzeEnabled: boolean
  /** What the button reads (#736, `actionWord`), the same word as the panel's. */
  word: ActionWord
  /** The panel's Analyze command itself, never a second path to it. */
  onAnalyze: () => void
  /** The panel's messages (`usePanelMessages`): the count half's mark and count, and the sheet's rows. */
  messages: PanelMessages
  /** A full-screen results sheet stands over the button (#837), which is out of reach until it comes down. */
  covered?: boolean
}

/**
 * The foot of a phone's map (#696): the Analyze split at the bottom right
 * (record 0135, record 0377), whose count opens the panel's messages as a
 * bottom sheet headed Messages.
 *
 * One thing moves the button and nothing else: the results sheet, whose top
 * edge it rides. No sheet moves the button or changes it: every phone sheet
 * opens over it, and its dim and its modality keep the button from a press
 * (record 0207).
 */
export default function PhoneFoot({
  fabBottomPx,
  onFabPx,
  analyzeEnabled,
  word,
  onAnalyze,
  messages,
  covered = false,
}: PhoneFootProps) {
  // The split's width is the widest word's and the count's, so it moves with
  // the face, the size, the zoom and the count half coming and going;
  // observed for those. The slot is the split's own width, and it is mounted
  // for as long as the foot is, so a ref is enough.
  const slotRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const slot = slotRef.current
    if (!slot) return
    const report = () => onFabPx(slot.getBoundingClientRect().width)
    report()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(report)
    observer.observe(slot)
    return () => observer.disconnect()
  }, [onFabPx])

  return (
    <div
      ref={slotRef}
      // A card keeps clear of the split, as it does of the rows and the
      // player (`map/mapPopups.ts` finds every `data-map-overlay`), so a card
      // a tap opens never hangs its foot behind the one Analyze a phone has.
      data-map-overlay=""
      className={MAP_FAB_SLOT}
      // A drag on the results sheet moves the button with it, as a
      // transform (`--sheet-shift`, #837); a full-screen sheet covers it,
      // and nothing under the sheet takes a press or the keyboard.
      style={{ bottom: fabBottomPx, transform: 'translateY(var(--sheet-shift, 0px))' }}
      inert={covered}
    >
      <AnalyzeSplit size="fab" analyzeEnabled={analyzeEnabled} word={word} onAnalyze={onAnalyze} messages={messages} />
    </div>
  )
}
