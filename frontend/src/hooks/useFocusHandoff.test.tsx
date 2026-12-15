import { useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { takeOrphanedFocus, useTakeOrphanedFocus } from './useFocusHandoff'

// The replacement takes the keyboard where it stands (#696): a phone's
// Controls sheet takes it for its Done button as the sheet starts sliding up
// from below the screen, and a focus that scrolled carried the app's column
// 465px up and back down with the slide.
describe('takeOrphanedFocus', () => {
  it('takes an orphaned focus without scrolling', () => {
    const pressed = document.body.appendChild(document.createElement('button'))
    pressed.focus()
    pressed.remove()
    const replacement = document.body.appendChild(document.createElement('button'))
    const focus = vi.spyOn(replacement, 'focus')
    takeOrphanedFocus(replacement)
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(document.activeElement).toBe(replacement)
    replacement.remove()
  })

  it('leaves a focus a reader still holds alone', () => {
    const held = document.body.appendChild(document.createElement('button'))
    held.focus()
    const other = document.body.appendChild(document.createElement('button'))
    takeOrphanedFocus(other)
    expect(document.activeElement).toBe(held)
    held.remove()
    other.remove()
  })

  // Analyze, disabled under the press while its run is up, takes the keyboard
  // back as the run ends; another control does not take it from Analyze then.
  it('hands the keyboard back to the control that lost it once it can hold it again', () => {
    const analyze = document.body.appendChild(document.createElement('button'))
    analyze.focus()
    analyze.disabled = true
    analyze.blur()
    analyze.disabled = false
    const other = document.body.appendChild(document.createElement('button'))
    takeOrphanedFocus(other)
    expect(document.activeElement).toBe(document.body)
    takeOrphanedFocus(analyze)
    expect(document.activeElement).toBe(analyze)
    analyze.remove()
    other.remove()
  })
})

// A control takes an orphaned focus when it mounts in the place of the one
// that went, or turns into that place. A popover's trigger takes it on the
// turn alone (PR 1048): the legend's score (i) mounted shut as a report landed
// and took the keyboard from the controls button.
describe('useTakeOrphanedFocus', () => {
  function Probe({ when, onTurnOnly }: { when: boolean; onTurnOnly?: boolean }) {
    const ref = useRef<HTMLButtonElement>(null)
    useTakeOrphanedFocus(ref, when, onTurnOnly)
    return <button ref={ref}>probe</button>
  }
  const orphan = () => {
    const pressed = document.body.appendChild(document.createElement('button'))
    pressed.focus()
    pressed.remove()
  }

  it('takes an orphaned focus at mount', () => {
    orphan()
    const { getByText } = render(<Probe when />)
    expect(document.activeElement).toBe(getByText('probe'))
  })

  it('takes it on the turn alone for a popover trigger', () => {
    orphan()
    const { rerender, getByText } = render(<Probe when onTurnOnly />)
    expect(document.activeElement).toBe(document.body)
    rerender(<Probe when={false} onTurnOnly />)
    rerender(<Probe when onTurnOnly />)
    expect(document.activeElement).toBe(getByText('probe'))
  })
})
