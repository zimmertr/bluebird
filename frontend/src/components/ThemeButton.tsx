import { IconMoon, IconSun } from './icons'
import { ICON_FRAMED } from '../styles'
import type { Theme } from '../utils/viewPrefs'

/**
 * The theme switch (#706, #843; record 0422): the framed button in the top
 * right corner of a desk's controls card, where a map card's × stands, and at
 * the end of a phone's footer. A press swaps dark and light. Until one, the
 * app wears the device's own setting (`useTheme`).
 *
 * It wears the glyph of the theme on screen, a sun or a moon, and its name
 * says what the press does. No visible label and no tooltip, which a phone
 * could not show.
 */
export default function ThemeButton({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const light = theme === 'light'
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={light ? 'Switch to dark theme' : 'Switch to light theme'}
      className={ICON_FRAMED.button}
    >
      {light ? <IconSun /> : <IconMoon />}
    </button>
  )
}
