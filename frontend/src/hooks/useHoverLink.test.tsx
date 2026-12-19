import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useHoverLink } from './useHoverLink'
import type { MapViewHandle } from '../components/MapView'

// The map and the table point at one place (record 0434).
function table() {
  const wrap = document.createElement('div')
  wrap.setAttribute('data-results-table', '')
  wrap.innerHTML =
    '<table><tbody><tr data-key="47.5,-121.5"><td><span>Mount Si</span></td></tr><tr data-key="46.85,-121.76"><td>Rainier</td></tr></tbody></table>'
  document.body.append(wrap)
  return wrap
}

// jsdom's events carry no pointer type of their own, so it is laid on.
function over(el: Element, pointerType = 'mouse') {
  const event = new MouseEvent('pointerover', { bubbles: true })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  el.dispatchEvent(event)
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('useHoverLink', () => {
  it('rings the marker of the row under the pointer, and none once it leaves the rows', () => {
    const wrap = table()
    const hotRow = vi.fn()
    renderHook(() => useHoverLink({ current: { hotRow } as unknown as MapViewHandle }))
    over(wrap.querySelector('span')!)
    expect(hotRow).toHaveBeenLastCalledWith('47.5,-121.5')
    // Across the same row is the same place.
    over(wrap.querySelector('td')!)
    expect(hotRow).toHaveBeenCalledTimes(1)
    over(document.body)
    expect(hotRow).toHaveBeenLastCalledWith(null)
    over(wrap.querySelectorAll('td')[1], 'touch')
    expect(hotRow).toHaveBeenCalledTimes(2)
  })

  // Whatever a view draws for a place: the summary's names and picks, and the
  // chips under the chart.
  it.each(['data-results-summary', 'data-chart-legend'])('links the places in %s both ways', (view) => {
    const wrap = document.createElement('div')
    wrap.setAttribute(view, '')
    wrap.innerHTML = '<p data-key="47.5,-121.5"><button>Mount Si</button></p>'
    document.body.append(wrap)
    const hotRow = vi.fn()
    const { result } = renderHook(() => useHoverLink({ current: { hotRow } as unknown as MapViewHandle }))
    over(wrap.querySelector('button')!)
    expect(hotRow).toHaveBeenLastCalledWith('47.5,-121.5')
    result.current('47.5,-121.5')
    expect(wrap.querySelector('[data-hot]')).not.toBeNull()
    result.current(null)
    expect(wrap.querySelector('[data-hot]')).toBeNull()
  })

  it('lights the row of the marker under the pointer, and clears it as the pointer leaves', () => {
    const wrap = table()
    const { result } = renderHook(() => useHoverLink({ current: null }))
    const lit = () => [...wrap.querySelectorAll<HTMLElement>('tr')].map((r) => 'hot' in r.dataset)
    result.current('46.85,-121.76')
    expect(lit()).toEqual([false, true])
    result.current('47.5,-121.5')
    expect(lit()).toEqual([true, false])
    result.current(null)
    expect(lit()).toEqual([false, false])
  })
})
