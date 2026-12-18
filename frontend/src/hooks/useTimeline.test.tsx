import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { type TimelineInputs, useTimeline } from './useTimeline'
import { FRAME_MS } from '../utils/timeline'
import { readViewPrefs } from '../utils/viewPrefs'

const HOUR = 3_600_000
// Hoisted: the hook keys its memo on the array's identity, the way App hands
// it `response.times`.
const TIMES = [0, HOUR, 2 * HOUR, 3 * HOUR]
const REPORT: TimelineInputs = { times: TIMES, analysisSeq: 1, playerShown: true, showRadar: false }
const EMPTY: TimelineInputs = { times: undefined, analysisSeq: 0, playerShown: true, showRadar: false }

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function render(initial: TimelineInputs) {
  return renderHook((inputs: TimelineInputs) => useTimeline(inputs), { initialProps: initial })
}

describe('useTimeline', () => {
  it('offers no axis before a report or with the player off', () => {
    expect(render(EMPTY).result.current.timelineAxis).toBeNull()
    expect(render({ ...REPORT, playerShown: false }).result.current.timelineAxis).toBeNull()
    expect(render(REPORT).result.current.timelineAxis).toBe('forecast')
  })

  // Before a report the row may be ticked and no bar is drawn (record 0441);
  // over a report of one hour, with no radar, there is nothing to play.
  it('can be switched on before a report, and not over a single hour', () => {
    const offered = (inputs: TimelineInputs) => render(inputs).result.current.playerOffered
    expect(offered(EMPTY)).toBe(true)
    expect(offered(REPORT)).toBe(true)
    expect(offered({ ...REPORT, times: [0] })).toBe(false)
    expect(offered({ ...REPORT, times: [0], showRadar: true })).toBe(true)
  })

  // `Wed 2 PM` is two hours of a window over a week long (record 0463). Radar
  // keeps its minutes, and the bar keeps the date's width under them.
  it('reads the date where the window reaches a weekday twice', () => {
    const noon = Date.parse('2026-12-23T12:00:00')
    const days = (count: number) => Array.from({ length: count }, (_, i) => noon + i * 24 * HOUR)
    const week = render({ ...REPORT, times: days(7) }).result.current
    expect(week.readoutDated).toBe(false)
    expect(week.timelineReadout).toMatch(/Wed/)
    const { result } = render({ ...REPORT, times: days(8), showRadar: true })
    expect(result.current.readoutDated).toBe(true)
    expect(result.current.timelineReadout).toMatch(/Dec 23/)
    act(() => result.current.setChosenAxis('radar'))
    expect(result.current.timelineReadout).not.toMatch(/Dec/)
    expect(result.current.readoutDated).toBe(true)
  })

  // The markers wear the window, as the table does, until the reader picks an
  // hour (TJ, 2026-12-11): the playhead's first hour was often midnight.
  it('picks no hour for the markers until the reader does, and none again on a new report', () => {
    const { result, rerender } = render(REPORT)
    expect(result.current.frameIndex).toBe(0)
    expect(result.current.playbackIndex).toBeNull()
    act(() => result.current.setFrameIndex(2))
    expect(result.current.playbackIndex).toBe(2)
    rerender({ ...REPORT, analysisSeq: 2 })
    expect(result.current.playbackIndex).toBeNull()
    act(() => result.current.movePlayheadTo(HOUR))
    expect(result.current.playbackIndex).toBe(1)
    rerender({ ...REPORT, analysisSeq: 3 })
    act(() => result.current.setPlaying(true))
    expect(result.current.playbackIndex).toBe(0)
  })

  it('picks no hour of the report from radar\'s playhead', () => {
    const { result } = render({ ...REPORT, showRadar: true })
    act(() => result.current.setChosenAxis('radar'))
    act(() => result.current.setFrameIndex(3))
    act(() => result.current.setChosenAxis('forecast'))
    expect(result.current.playbackIndex).toBeNull()
  })

  // The speed button (TJ, 2026-12-11): it steps from where this browser left
  // it, keeps the new speed, and plays at it.
  it('plays at the speed the button steps to, and keeps it in this browser', () => {
    localStorage.clear()
    const { result } = render({ ...REPORT, storedSpeed: 2 })
    expect(result.current.speed).toBe(2)
    act(() => result.current.cycleSpeed())
    expect(result.current.speed).toBe(4)
    expect(readViewPrefs().playbackSpeed).toBe(4)
    act(() => result.current.setPlaying(true))
    act(() => void vi.advanceTimersByTime(FRAME_MS / 4))
    expect(result.current.frameIndex).toBe(1)
    act(() => result.current.cycleSpeed())
    act(() => result.current.cycleSpeed())
    act(() => result.current.cycleSpeed())
    expect(result.current.speed).toBe(1)
    expect(readViewPrefs().playbackSpeed).toBeNull()
  })

  it('advances while playing, and stops when the bar goes away', () => {
    const { result, rerender } = render(REPORT)
    act(() => result.current.setPlaying(true))
    act(() => void vi.advanceTimersByTime(FRAME_MS))
    expect(result.current.frameIndex).toBe(1)
    expect(result.current.playbackIndex).toBe(1)
    rerender({ ...REPORT, playerShown: false })
    expect(result.current.playing).toBe(false)
    expect(result.current.playbackIndex).toBeNull()
  })

  // A live knob hands a new times array for the same report; only a new
  // report moves the playhead back to its start.
  it('resets the playhead on a new report, not on a new times array', () => {
    const { result, rerender } = render(REPORT)
    act(() => result.current.setFrameIndex(2))
    rerender({ ...REPORT, times: [...TIMES] })
    expect(result.current.frameIndex).toBe(2)
    rerender({ ...REPORT, times: [...TIMES], analysisSeq: 2 })
    expect(result.current.frameIndex).toBe(0)
  })

  it('seeks to the nearest hour, and takes the bar off radar to do it', () => {
    const { result } = render({ ...REPORT, showRadar: true })
    act(() => result.current.setChosenAxis('radar'))
    expect(result.current.timelineAxis).toBe('radar')
    act(() => result.current.movePlayheadTo(2 * HOUR + 1_000))
    expect(result.current.timelineAxis).toBe('forecast')
    expect(result.current.frameIndex).toBe(2)
  })

  // The grid and the seek reach the memoized map and chart, so a render that
  // changes neither must hand them the same references.
  it('keeps the grid and the seek stable across a render that changes nothing', () => {
    for (const inputs of [EMPTY, REPORT]) {
      const { result, rerender } = render(inputs)
      const before = result.current
      rerender({ ...inputs })
      expect(result.current.forecastTimes).toBe(before.forecastTimes)
      expect(result.current.movePlayheadTo).toBe(before.movePlayheadTo)
    }
  })

  describe('the Space key', () => {
    afterEach(() => document.body.replaceChildren())

    // Dispatched from the element that would have focus, so it bubbles to the
    // window the way a real keystroke does.
    function press(target: Element = document.body, init: KeyboardEventInit = {}) {
      const e = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true, ...init })
      act(() => void target.dispatchEvent(e))
      return e
    }

    function place(html: string): Element {
      document.body.innerHTML = html
      return document.body.querySelector('[data-at]') ?? document.body.firstElementChild!
    }

    it('plays and pauses while the bar is on the map, and keeps the page from scrolling', () => {
      const { result } = render(REPORT)
      expect(press().defaultPrevented).toBe(true)
      expect(result.current.playing).toBe(true)
      press()
      expect(result.current.playing).toBe(false)
    })

    it('does nothing with no bar on the map', () => {
      for (const inputs of [EMPTY, { ...REPORT, playerShown: false }]) {
        const { result, unmount } = render(inputs)
        expect(press().defaultPrevented).toBe(false)
        expect(result.current.playing).toBe(false)
        unmount()
      }
    })

    it('works from the scrubber, which Space does nothing to', () => {
      const { result } = render(REPORT)
      press(place('<input type="range">'))
      expect(result.current.playing).toBe(true)
    })

    // The play button's own press would toggle a second time, a field would
    // lose its space, and a modal owns the keyboard while it is open.
    it.each([
      ['a button', '<button>Play</button>'],
      ['a text field', '<input type="text">'],
      ['a checkbox', '<input type="checkbox">'],
      ['a select', '<select></select>'],
      ['a textarea', '<textarea></textarea>'],
      ['an editable region', '<div contenteditable="true"></div>'],
      ['a widget with a role', '<div role="switch" tabindex="0"></div>'],
      ['the inside of a modal', '<div aria-modal="true"><p data-at>Prose</p></div>'],
    ])('leaves Space to %s', (_, html) => {
      const { result } = render(REPORT)
      expect(press(place(html)).defaultPrevented).toBe(false)
      expect(result.current.playing).toBe(false)
    })

    it('ignores a held key, a chord, and a key another handler took', () => {
      const { result } = render(REPORT)
      press(document.body, { repeat: true })
      press(document.body, { shiftKey: true })
      press(document.body, { metaKey: true })
      const take = (e: Event) => e.preventDefault()
      document.addEventListener('keydown', take)
      press()
      document.removeEventListener('keydown', take)
      expect(result.current.playing).toBe(false)
    })
  })
})
