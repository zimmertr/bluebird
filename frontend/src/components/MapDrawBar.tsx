import { BUTTON_ACCENT, BUTTON_SECONDARY, CONTROL_SIZE, DISABLED, DRAW_BAR, DRAW_BAR_NAME, MAP_ROWS } from '../styles'
import { AREA_NAME_MAX } from '../utils/drawGeometry'
import DrawReadout from './DrawReadout'

interface Props {
  drawPointCount: number
  /** The name typed for the area, its setter, and the number it shows until it has one (record 0384). */
  draftName: string
  onDraftNameChange: (name: string) => void
  areaNumber: number
  /** Keeps the ring and leaves draw mode: the panel's Done. */
  onDone: () => void
  /** Leaves the mode with the areas as they were: the panel's Cancel. */
  onCancel: () => void
}

/**
 * The draw bar on a phone (#687): the panel's own name field, readout, Done
 * and Cancel, on the map while a ring is drawn.
 *
 * Search by area closes the drawer on a phone, because the drawer covers the
 * map the ring is drawn on, and that left the map with the vertices and no way
 * to finish but reopening Controls. Done and Cancel here are the panel's two
 * presses, wired to the same two callbacks, so the bar adds no behaviour of
 * its own.
 *
 * It stands under the phone's chip row (#696; record 0135), so every chip stays
 * in reach while a ring is drawn and the map's foot keeps the panel's notices.
 * `MapStage` leaves the forecast player out while the bar is up: playback is
 * no use while points are being placed.
 */
export default function MapDrawBar({ drawPointCount, draftName, onDraftNameChange, areaNumber, onDone, onCancel }: Props) {
  return (
    <div
      // A popup keeps clear of the bar, as it does of the player.
      data-map-overlay=""
      className={`${DRAW_BAR} ${MAP_ROWS.drawBar}`}
    >
      {/* The area's name, a line over the rest, as it stands over Done and
          Cancel in the panel (record 0384). */}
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
      <div className={`${CONTROL_SIZE} min-w-0 flex-1`}>
        <DrawReadout drawPointCount={drawPointCount} />
      </div>
      {/* Disabled until the ring is a polygon, as the panel's Done is. */}
      <button onClick={onDone} disabled={drawPointCount < 3} className={`${BUTTON_ACCENT} ${DISABLED} flex-shrink-0`}>
        Done
      </button>
      <button onClick={onCancel} className={`${BUTTON_SECONDARY} flex-shrink-0`}>
        Cancel
      </button>
    </div>
  )
}
