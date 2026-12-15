import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import ThemeButton from './ThemeButton'
import { IconMoon, IconSun } from './icons'
import { render } from '../testSupport/render'
import { mediaList } from '../testSupport/mediaList'
import { useTheme } from '../hooks/useTheme'
import { THEME_KEY } from '../utils/viewPrefs'
import { ICON_FRAMED } from '../styles'

// The button wired to the hook the way App wires it, so a press is followed
// through the name, the glyph, the root's attribute and the stored key.
function Harness() {
  const { theme, toggle } = useTheme()
  return <ThemeButton theme={theme} onToggle={toggle} />
}

describe('ThemeButton (record 0422)', () => {
  beforeEach(() => {
    mediaList(false)
  })
  afterEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
    vi.unstubAllGlobals()
  })

  // Each glyph is compared with its icon drawn on its own, so a redrawn one
  // still passes and a swapped pair does not.
  it.each([
    ['light', 'Switch to dark theme', IconSun],
    ['dark', 'Switch to light theme', IconMoon],
  ] as const)('wears the glyph of the %s theme and is named for the press', (theme, name, Icon) => {
    const drawn = render(<Icon />).container.firstElementChild!
    render(<ThemeButton theme={theme} onToggle={() => {}} />)
    const button = screen.getByRole('button', { name })
    expect(button.firstElementChild!.isEqualNode(drawn)).toBe(true)
    expect(button.className).toBe(ICON_FRAMED.button)
    // It opens nothing, and a phone could not show a tooltip.
    for (const name of ['aria-haspopup', 'aria-expanded', 'title']) expect(button.hasAttribute(name)).toBe(false)
  })

  it('swaps the theme on each press, and a remount keeps it', async () => {
    const { user, unmount } = render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
    unmount()

    const again = render(<Harness />)
    await again.user.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeTruthy()
  })
})
