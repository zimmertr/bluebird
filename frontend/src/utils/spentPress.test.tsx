import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { spendPress } from './spentPress'

function page() {
  const box = document.createElement('div')
  box.className = 'maplibregl-canvas-container'
  const canvas = box.appendChild(document.createElement('canvas'))
  const button = document.createElement('button')
  document.body.append(box, button)
  const onMap = vi.fn()
  const onButton = vi.fn()
  box.addEventListener('click', onMap)
  button.addEventListener('click', onButton)
  const press = (at: Element) => {
    const down = new Event('pointerdown', { bubbles: true })
    at.dispatchEvent(down)
    return down
  }
  return { canvas, button, onMap, onButton, press }
}

afterEach(() => document.body.replaceChildren())

describe('spendPress', () => {
  it('keeps the click of that press from the map, and hands it the next', () => {
    const { canvas, onMap, press } = page()
    expect(spendPress(press(canvas))).toBe(true)
    fireEvent.click(canvas)
    expect(onMap).not.toHaveBeenCalled()
    press(canvas)
    fireEvent.click(canvas)
    expect(onMap).toHaveBeenCalledOnce()
  })

  it('leaves a press on a button alone', () => {
    const { button, canvas, onMap, onButton, press } = page()
    expect(spendPress(press(button))).toBe(false)
    fireEvent.click(button)
    expect(onButton).toHaveBeenCalledOnce()
    press(canvas)
    fireEvent.click(canvas)
    expect(onMap).toHaveBeenCalledOnce()
  })

  // A drag ends in no click, so the tap after it is a tap of its own.
  it('lets go at the next press when the first turned into a drag', () => {
    const { canvas, onMap, press } = page()
    spendPress(press(canvas))
    press(canvas)
    fireEvent.click(canvas)
    expect(onMap).toHaveBeenCalledOnce()
  })

  // A touch is heard as a pointer, a touch and a mouse press, and the search
  // box listens to the last two, so one tap can spend itself twice.
  it('counts one tap spent twice as one', () => {
    const { canvas, onMap, press } = page()
    const down = press(canvas)
    spendPress(down)
    spendPress(down)
    fireEvent.click(canvas)
    expect(onMap).not.toHaveBeenCalled()
    press(canvas)
    fireEvent.click(canvas)
    expect(onMap).toHaveBeenCalledOnce()
  })
})
