import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { useRef } from 'react'
import { render } from '../testSupport/render'
import { FIT_FLOOR, useFitZoom } from './useFitZoom'

// jsdom lays nothing out, so the card's height is a number that shrinks with
// its zoom, as the browser's does.
let natural = 900
let room = 720

function Card() {
  const ref = useRef<HTMLDivElement>(null)
  useFitZoom(ref)
  return <div ref={ref} data-testid="card" />
}

const zoomOf = (el: HTMLElement) => Number(el.style.getPropertyValue('--fit'))

function measured() {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return natural * (zoomOf(this) || 1)
  })
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => room)
}

afterEach(() => vi.restoreAllMocks())

describe('useFitZoom', () => {
  it('draws the card whole where it fits', () => {
    natural = 600
    room = 720
    measured()
    const { getByTestId } = render(<Card />)
    expect(zoomOf(getByTestId('card'))).toBe(1)
  })

  it('shrinks it to the largest size that stands whole, and again on a resize', () => {
    natural = 900
    room = 720
    measured()
    const { getByTestId } = render(<Card />)
    expect(zoomOf(getByTestId('card'))).toBe(0.8)
    room = 810
    fireEvent(window, new Event('resize'))
    expect(zoomOf(getByTestId('card'))).toBe(0.9)
  })

  it('stops at the floor, where the card scrolls', () => {
    natural = 2000
    room = 400
    measured()
    const { getByTestId } = render(<Card />)
    expect(zoomOf(getByTestId('card'))).toBe(FIT_FLOOR)
  })
})
