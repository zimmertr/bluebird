import type { PanelMessages } from '../hooks/usePanelMessages'
import { MAP_FAB_SLOT, MAP_SLOT } from '../styles'
import type { ActionWord } from '../utils/analysis/analyzeGate'
import AnalyzeSplit from './AnalyzeSplit'

interface PhoneFootProps {
  /** Where the button's bottom edge stands (`fabBottomPx`), which `MapStage` works out from the sheet's lift. */
  fabBottomPx: number
  /** Where the lowest map button's bottom edge stands (`mapButtonsBottomPx`). */
  mapButtonsPx: number
  /** Whether the map has room for them (`mapButtonsFit`). */
  mapButtonsShown: boolean
  /** Receives the compass's slot, the top of the column, which shows while the map is turned or tilted. */
  onCompassSlot: (slot: HTMLDivElement | null) => void
  /** Receives the 3D button's slot (#799). */
  onTerrainSlot: (slot: HTMLDivElement | null) => void
  /** Receives the locate button's slot, the lowest. */
  onLocateSlot: (slot: HTMLDivElement | null) => void
  /** The panel's Analyze gate (`analyzeGateFor`), which the button shares. */
  analyzeEnabled: boolean
  /** What the button reads (#736, `actionWord`), the same word as the panel's. */
  word: ActionWord
  /** The panel's Analyze command itself, never a second path to it. */
  onAnalyze: () => void
  /** The panel's messages (`usePanelMessages`): the count half's mark and count, and the sheet's rows. */
  messages: PanelMessages
  /** A full-screen results sheet stands over the foot (#837), which is out of reach until it comes down. */
  covered?: boolean
}

/**
 * The foot of a phone's map (#696): the Analyze split at the bottom right
 * (record 0135, record 0377), whose count opens the panel's messages as a
 * bottom sheet headed Messages, and over it the map's own buttons (record
 * 0433), in slots the map stands them in (`placeControl`), so each keeps the
 * library's states and the locate button its permission prompt.
 *
 * One thing moves the foot and nothing else: the results sheet, whose top
 * edge Analyze rides, with the player between it and the map's buttons while
 * that is up. No sheet moves the button or changes it: every phone sheet
 * opens over it, and its dim and its modality keep the button from a press
 * (record 0207).
 */
export default function PhoneFoot({
  fabBottomPx,
  mapButtonsPx,
  mapButtonsShown,
  onCompassSlot,
  onTerrainSlot,
  onLocateSlot,
  analyzeEnabled,
  word,
  onAnalyze,
  messages,
  covered = false,
}: PhoneFootProps) {
  // A drag on the results sheet moves the foot with it, as a transform
  // (`--sheet-shift`, #837); a full-screen sheet covers it, and nothing under
  // the sheet takes a press or the keyboard.
  const ride = 'translateY(var(--sheet-shift, 0px))'
  return (
    <>
      <div
        data-map-overlay={mapButtonsShown ? '' : undefined}
        className={mapButtonsShown ? MAP_SLOT.stack : `${MAP_SLOT.stack} ${MAP_SLOT.away}`}
        style={{ bottom: mapButtonsPx, transform: ride }}
        inert={covered || !mapButtonsShown}
      >
        <div ref={onCompassSlot} className={MAP_SLOT.slot} />
        <div ref={onTerrainSlot} className={MAP_SLOT.slot} />
        <div ref={onLocateSlot} className={MAP_SLOT.slot} />
      </div>
      <div
        // A card keeps clear of the split, as it does of the rows and the
        // player (`map/mapPopups.ts` finds every `data-map-overlay`), so a card
        // a tap opens never hangs its foot behind the one Analyze a phone has.
        data-map-overlay=""
        className={MAP_FAB_SLOT}
        style={{ bottom: fabBottomPx, transform: ride }}
        inert={covered}
      >
        <AnalyzeSplit size="fab" analyzeEnabled={analyzeEnabled} word={word} onAnalyze={onAnalyze} messages={messages} />
      </div>
    </>
  )
}
