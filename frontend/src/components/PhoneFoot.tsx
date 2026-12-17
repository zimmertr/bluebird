import { MAP_SLOT } from '../styles'

interface PhoneFootProps {
  /** Where the lowest map button's bottom edge stands (`mapButtonsBottomPx`), which `MapStage` works out from the sheet's lift. */
  mapButtonsPx: number
  /** Whether the map has room for them (`mapButtonsFit`). */
  mapButtonsShown: boolean
  /** Receives the compass's slot, the top of the column, which shows while the map is turned or tilted. */
  onCompassSlot: (slot: HTMLDivElement | null) => void
  /** Receives the 3D button's slot (#799). */
  onTerrainSlot: (slot: HTMLDivElement | null) => void
  /** Receives the locate button's slot, the lowest. */
  onLocateSlot: (slot: HTMLDivElement | null) => void
  /** A full-screen results sheet stands over the foot (#837), which is out of reach until it comes down. */
  covered?: boolean
}

/**
 * The map's own buttons at the bottom right of a phone's map (record 0433),
 * in slots the map stands them in (`placeControl`), so each keeps the
 * library's states and the locate button its permission prompt. The column
 * `MapCorner` is at a desk, riding the results sheet here, with its foot on
 * the line of the scale and the (i) at the map's other end (record 0448).
 *
 * One thing moves it and nothing else: the results sheet, with the player
 * between the two while that is up. No sheet that opens moves it, since every
 * phone sheet opens over it (record 0207).
 */
export default function PhoneFoot({
  mapButtonsPx,
  mapButtonsShown,
  onCompassSlot,
  onTerrainSlot,
  onLocateSlot,
  covered = false,
}: PhoneFootProps) {
  return (
    <div
      // A card keeps clear of the column, as it does of the rows and the
      // player (`map/mapPopups.ts` finds every `data-map-overlay`).
      data-map-overlay={mapButtonsShown ? '' : undefined}
      className={mapButtonsShown ? MAP_SLOT.stack : `${MAP_SLOT.stack} ${MAP_SLOT.away}`}
      // A drag on the results sheet moves the foot with it, as a transform
      // (`--sheet-shift`, #837); a full-screen sheet covers it, and nothing
      // under the sheet takes a press or the keyboard.
      style={{ bottom: mapButtonsPx, transform: 'translateY(var(--sheet-shift, 0px))' }}
      inert={covered || !mapButtonsShown}
    >
      <div ref={onCompassSlot} className={MAP_SLOT.slot} />
      <div ref={onTerrainSlot} className={MAP_SLOT.slot} />
      <div ref={onLocateSlot} className={MAP_SLOT.slot} />
    </div>
  )
}
