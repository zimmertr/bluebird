import { useLayoutEffect, useRef } from 'react'
import { MAP_CORNER } from '../styles'
import type { CornerSlots } from '../map/controls'

interface Props {
  /** Receives the corner's slots once it mounts, and null when it goes. */
  onSlots: (slots: CornerSlots | null) => void
}

/**
 * A desk's map corner (record 0174): a column in the map's bottom-right corner
 * of the compass, the 3D button (#799), the locate button and the zoom pair.
 * Empty slots, each handed to `MapView`, which stands the control in it
 * (`placeControl`), so every button keeps the library's states and its
 * permission prompt. A phone has no corner: its compass, 3D button and locate
 * button stand over its Analyze button (`PhoneFoot`). The credits and the
 * scale stand at the map's other corner at both widths (record 0445).
 *
 * Reported together, once, because the four mount and go together, so the map
 * moves its controls in and out of the corner in one pass. A popup keeps
 * clear of the column, as it does of the rows.
 */
export default function MapCorner({ onSlots }: Props) {
  const compass = useRef<HTMLDivElement>(null)
  const terrain = useRef<HTMLDivElement>(null)
  const locate = useRef<HTMLDivElement>(null)
  const zoom = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    onSlots({
      compass: compass.current!,
      terrain: terrain.current!,
      locate: locate.current!,
      zoom: zoom.current!,
    })
    return () => onSlots(null)
  }, [onSlots])

  return (
    <div data-map-overlay="" className={MAP_CORNER.stack}>
      <div ref={compass} className={MAP_CORNER.slot} />
      <div ref={terrain} className={MAP_CORNER.slot} />
      <div ref={locate} className={MAP_CORNER.slot} />
      <div ref={zoom} className={MAP_CORNER.slot} />
    </div>
  )
}
