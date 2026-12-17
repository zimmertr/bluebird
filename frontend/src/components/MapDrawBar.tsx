import { useRef } from 'react'
import { BUTTON_ACCENT, BUTTON_SECONDARY, CONTROL_SIZE, DISABLED, DRAW_BAR, DRAW_BAR_NAME, STATUS } from '../styles'
import { AREA_NAME_MAX } from '../utils/drawGeometry'
import { grouped } from '../utils/numbers'
import { useTakeOrphanedFocus } from '../hooks/useFocusHandoff'
import DrawReadout from './DrawReadout'

interface Props {
  drawPointCount: number
  /** The name typed for the area, its setter, and the number it shows until it has one (record 0384). */
  draftName: string
  onDraftNameChange: (name: string) => void
  areaNumber: number
  /** The size of the ring once it closes, or null before. */
  draftAreaKm2: number | null
  /** The gate's reading of that size, handed down so the bar and the gate cannot disagree, and the cap it reads against. */
  areaTooLarge: boolean
  maxAreaKm2: number
  /** Keeps the ring and leaves draw mode. */
  onDone: () => void
  /** Leaves the mode with the areas as they were. */
  onCancel: () => void
}

/**
 * The draw bar (#687): the area's name field, the ring's point count and
 * size, Done and Cancel, on the map while a ring is drawn, at both widths
 * (TJ, 2026-12-16; record 0455).
 *
 * It hangs under the chip row as wide as it (`MapRows`), so every chip stays
 * in reach and the commands that end a drawing stand by the map it is drawn
 * on. A phone's Controls sheet shuts while a ring is drawn, because it
 * covers that map; a desk's card stays open, its Area part holding the kinds.
 * `MapStage` leaves the forecast player out while the bar is up, and a
 * desk's legend card steps aside for it: neither is any use while points are
 * being placed.
 */
export default function MapDrawBar({
  drawPointCount,
  draftName,
  onDraftNameChange,
  areaNumber,
  draftAreaKm2,
  areaTooLarge,
  maxAreaKm2,
  onDone,
  onCancel,
}: Props) {
  // Area greys under the press that starts a ring, and a phone's sheet shuts
  // over it, so Cancel takes the keyboard either left behind (#576).
  const cancelRef = useRef<HTMLButtonElement>(null)
  useTakeOrphanedFocus(cancelRef, true)
  return (
    <div
      // A popup keeps clear of the bar, as it does of the player.
      data-map-overlay=""
      className={DRAW_BAR}
    >
      {/* The area's name, a line over the rest (record 0384). */}
      <input
        type="text"
        aria-label="Area name"
        placeholder={`Area ${areaNumber}`}
        value={draftName}
        maxLength={AREA_NAME_MAX}
        onChange={(e) => onDraftNameChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && drawPointCount >= 3) {
            e.preventDefault()
            onDone()
          }
        }}
        className={DRAW_BAR_NAME}
      />
      {/* The count, then the ring's size once it closes; past the cap the
          size says so, and says it alone. */}
      <div className={`${CONTROL_SIZE} flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2`}>
        {!areaTooLarge && <DrawReadout drawPointCount={drawPointCount} />}
        {draftAreaKm2 !== null && (
          <p className={areaTooLarge ? STATUS.error : undefined}>
            ~{grouped(Math.round(draftAreaKm2))} km²
            {areaTooLarge && ` (max ${grouped(maxAreaKm2)} km²)`}
          </p>
        )}
      </div>
      {/* Disabled until the ring is a polygon. */}
      <button onClick={onDone} disabled={drawPointCount < 3} className={`${BUTTON_ACCENT} ${DISABLED} flex-shrink-0`}>
        Done
      </button>
      <button ref={cancelRef} onClick={onCancel} className={`${BUTTON_SECONDARY} flex-shrink-0`}>
        Cancel
      </button>
    </div>
  )
}
