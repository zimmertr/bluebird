import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { wireCreditCard } from './creditCard'

// The library's markup and its toggle, as maplibre-gl draws a compact
// attribution: the class is what says it is folded out.
const SHOWN = 'maplibregl-compact-show'

function credits() {
  const card = document.createElement('details')
  const button = card.appendChild(document.createElement('summary'))
  const link = card.appendChild(document.createElement('a'))
  link.href = 'https://example.test/'
  button.tabIndex = 0
  button.addEventListener('click', () => card.classList.toggle(SHOWN))
  const map = document.createElement('div')
  document.body.append(card, map)
  wireCreditCard(card, button)
  return { card, button, link, map, open: () => card.classList.contains(SHOWN) }
}

afterEach(() => document.body.replaceChildren())

describe('the opened credits', () => {
  // The card stands over the (i), so the pointer that opened it is still on
  // the (i) to fold it (TJ, 2026-12-16), and nothing is left listening for a
  // press elsewhere once it has.
  it('fold on a second press of the (i), leaving the next press elsewhere alone', () => {
    const { button, map, open } = credits()
    fireEvent.click(button)
    expect(open()).toBe(true)
    fireEvent.click(button)
    expect(open()).toBe(false)
    const unhooked = vi.spyOn(document, 'removeEventListener')
    fireEvent.pointerDown(map)
    expect(unhooked).not.toHaveBeenCalled()
    unhooked.mockRestore()
  })

  it('fold at a press anywhere else, and stay for one on the card', () => {
    const { button, link, map, open } = credits()
    fireEvent.click(button)
    expect(open()).toBe(true)
    fireEvent.pointerDown(link)
    expect(open()).toBe(true)
    fireEvent.pointerDown(map)
    expect(open()).toBe(false)
    // And open again from the (i).
    fireEvent.click(button)
    expect(open()).toBe(true)
  })

  it('take the keyboard from the (i), and hand it back on Escape', () => {
    const { card, button, open } = credits()
    fireEvent.click(button)
    expect(document.activeElement).toBe(card)
    fireEvent.keyDown(card, { key: 'Escape' })
    expect(open()).toBe(false)
    expect(document.activeElement).toBe(button)
  })

  it('leave Escape alone while folded', () => {
    const { card, button } = credits()
    button.focus()
    let heard = 0
    document.addEventListener('keydown', () => heard++, { once: true })
    fireEvent.keyDown(card, { key: 'Escape' })
    expect(heard).toBe(1)
    expect(document.activeElement).toBe(button)
  })
})
