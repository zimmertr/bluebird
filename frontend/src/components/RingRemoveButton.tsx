import { BUTTON_ACCENT } from '../styles'

/**
 * The one popup on the map that is not a card: a pressed ring handle's way
 * off the ring. The panel's own `BUTTON_ACCENT` (#786, record 0215), so its
 * fill, label, corners, size and hover are the app's button's in both themes.
 */
export default function RingRemoveButton({ onRemove }: { onRemove: () => void }) {
  return (
    <button type="button" data-rm="" className={BUTTON_ACCENT} onClick={onRemove}>
      ✕ Remove point
    </button>
  )
}
