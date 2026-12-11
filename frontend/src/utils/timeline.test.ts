import { describe, expect, it } from 'vitest'
import {
  FRAME_MS,
  LAST_FRAME_DWELL_MS,
  availableAxes,
  clampIndex,
  forecastDayLabel,
  endMarks,
  forecastDateLabel,
  forecastScaleMarks,
  markPlacement,
  forecastStampLabel,
  frameHoldMs,
  DEFAULT_SPEED,
  PLAYBACK_SPEEDS,
  isPlaybackSpeed,
  nextSpeed,
  speedLabel,
  initialIndex,
  nearestIndex,
  nextFrame,
  playerAvailable,
  resolveAxis,
} from './timeline'

describe('availableAxes', () => {
  it('offers nothing when neither radar nor a multi-hour report exists', () => {
    expect(availableAxes(true, false, 0)).toEqual([])
  })

  it('offers radar on its own with no analysis at all', () => {
    expect(availableAxes(true, true, 0)).toEqual(['radar'])
  })

  it('refuses a forecast axis over a single instant', () => {
    // A Current analysis, or a day narrowed to one hour, has no span to play.
    expect(availableAxes(true, false, 1)).toEqual([])
    expect(availableAxes(true, false, 2)).toEqual(['forecast'])
  })

  it('offers both when both exist', () => {
    expect(availableAxes(true, true, 24)).toEqual(['radar', 'forecast'])
  })

  // The Layers popover's own switch, off by default on a phone. It answers
  // before anything else: with the player off there is no bar, no playhead, and
  // the markers keep the aggregate colour they rank by — which is exactly the
  // state `resolveAxis` reads as "nothing spans time".
  it('offers nothing at all while the player is switched off', () => {
    expect(availableAxes(false, true, 24)).toEqual([])
    expect(availableAxes(false, true, 0)).toEqual([])
    expect(availableAxes(false, false, 24)).toEqual([])
    expect(resolveAxis(availableAxes(false, true, 24), 'forecast')).toBeNull()
  })
})

// Whether the player EXISTS, which is a different question from whether it is
// shown: the Layers row is absent while this is false, because a checkbox that
// switches on an empty bar is one the reader has to try to learn it is empty.
// The row's presence and the switch's value are independent. Nothing here
// reads the switch, so a reader who turned the player off keeps that decision
// while the row is away, and a radar toggle cannot hand it back on.
describe('playerAvailable', () => {
  it('is false with neither radar nor a multi-hour report', () => {
    expect(playerAvailable(false, 0)).toBe(false)
    // A Current window is one instant, so it contributes no axis.
    expect(playerAvailable(false, 1)).toBe(false)
  })

  it('is true on radar alone, before any analysis', () => {
    expect(playerAvailable(true, 0)).toBe(true)
  })

  it('is true on a report covering more than one hour', () => {
    expect(playerAvailable(false, 2)).toBe(true)
  })

  // One predicate, two consumers: the row and the axis list. If they could
  // disagree, the popover would offer a player the bar refuses to draw.
  it('is what leaves the axis list empty', () => {
    for (const [radar, stamps] of [[false, 0], [false, 1], [true, 0], [false, 24]] as const) {
      expect(availableAxes(true, radar, stamps).length > 0).toBe(playerAvailable(radar, stamps))
    }
  })
})

describe('resolveAxis', () => {
  it('hides the bar when nothing spans time', () => {
    expect(resolveAxis([], null)).toBeNull()
    expect(resolveAxis([], 'radar')).toBeNull()
  })

  it('prefers the forecast once an analysis lands', () => {
    // Not a tie-break: the forecast is the question the analysis was run to
    // ask, and radar is context the reader switched on.
    expect(resolveAxis(['radar', 'forecast'], null)).toBe('forecast')
  })

  it('keeps the reader’s choice while it still exists', () => {
    expect(resolveAxis(['radar', 'forecast'], 'radar')).toBe('radar')
  })

  it('moves off an axis that has stopped existing', () => {
    expect(resolveAxis(['forecast'], 'radar')).toBe('forecast')
    expect(resolveAxis(['radar'], 'forecast')).toBe('radar')
  })
})

describe('the playhead', () => {
  it('wraps at the end of the loop', () => {
    expect(nextFrame(0, 12)).toBe(1)
    expect(nextFrame(11, 12)).toBe(0)
  })

  it('stays put on a one-frame axis rather than dividing by it', () => {
    expect(nextFrame(0, 1)).toBe(0)
    expect(nextFrame(0, 0)).toBe(0)
  })

  it('dwells on the last frame so the loop has a beginning', () => {
    expect(frameHoldMs(0, 12)).toBe(FRAME_MS)
    expect(frameHoldMs(10, 12)).toBe(FRAME_MS)
    expect(frameHoldMs(11, 12)).toBe(FRAME_MS + LAST_FRAME_DWELL_MS)
    // A speed scales every frame but the last one's beat (TJ, 2026-12-11).
    expect(frameHoldMs(0, 12, 4)).toBe(FRAME_MS / 4)
    expect(frameHoldMs(0, 12, 0.5)).toBe(FRAME_MS * 2)
    expect(frameHoldMs(11, 12, 2)).toBe(FRAME_MS / 2 + LAST_FRAME_DWELL_MS)
  })

  it('holds an index inside an axis that changed length under it', () => {
    expect(clampIndex(30, 12)).toBe(11)
    expect(clampIndex(-1, 12)).toBe(0)
    expect(clampIndex(3, 0)).toBe(0)
  })
})

describe('initialIndex', () => {
  it('opens radar on the present and the forecast on the window’s start', () => {
    // Opposite ends, same intent: the frame that answers "and now?" is the last
    // one on radar and the first one on a window the reader chose.
    expect(initialIndex('radar', 12)).toBe(11)
    expect(initialIndex('forecast', 72)).toBe(0)
  })

  it('survives an empty axis', () => {
    expect(initialIndex('radar', 0)).toBe(0)
  })
})

describe('nearestIndex', () => {
  const HOURS = [0, 3_600_000, 7_200_000]
  it('finds the stamp nearest an interpolated instant', () => {
    expect(nearestIndex(HOURS, 3_000_000)).toBe(1)
    expect(nearestIndex(HOURS, 99_000_000)).toBe(2)
  })
  it('keeps the earlier stamp on a tie, and answers null on an empty grid', () => {
    expect(nearestIndex(HOURS, 1_800_000)).toBe(0)
    expect(nearestIndex([], 5)).toBeNull()
  })
})

describe('forecast labels', () => {
  const noon = Date.parse('2026-08-08T12:00:00')

  it('states a scrub position as a weekday and an hour', () => {
    const label = forecastStampLabel(noon)
    expect(label).toMatch(/Sat/)
    expect(label).toMatch(/12/)
  })

  it('labels a scale mark with the day alone, since the readout carries the hour', () => {
    expect(forecastDayLabel(noon)).toMatch(/^Sat$/)
  })

  // Local constructors, so each case is a window that starts on a local
  // midnight in whatever zone the suite runs in.
  const hours = (startMs: number, n: number) => Array.from({ length: n }, (_, i) => startMs + i * 3_600_000)
  const wed = new Date(2026, 9, 14, 0).getTime()

  it('marks a one-day window once, at its start', () => {
    expect(forecastScaleMarks(hours(wed, 24))).toEqual([{ label: forecastDayLabel(wed), at: 0 }])
  })

  // The bug this replaced: index floor((n-1)/2) of a 48-hour window is 11 PM on
  // the first day, so the three marks read Wed, Wed, Thu.
  it('marks a two-day window on its two midnights, at their true positions', () => {
    const marks = forecastScaleMarks(hours(wed, 48))
    expect(marks).toEqual([
      { label: forecastDayLabel(wed), at: 0 },
      { label: forecastDayLabel(wed + 24 * 3_600_000), at: 24 / 47 },
    ])
    expect(new Set(marks.map((m) => m.label)).size).toBe(2)
  })

  it('keeps three of sixteen midnights, by date since they are a week apart', () => {
    const times = hours(wed, 16 * 24)
    const day = (d: number) => wed + d * 24 * 3_600_000
    expect(forecastScaleMarks(times)).toEqual([
      { label: forecastDateLabel(day(0)), at: 0 },
      { label: forecastDateLabel(day(7)), at: (7 * 24) / 383 },
      { label: forecastDateLabel(day(15)), at: (15 * 24) / 383 },
    ])
  })

  it('marks a window that starts mid-day where the next day begins', () => {
    const start = wed + 14 * 3_600_000
    expect(forecastScaleMarks(hours(start, 24))).toEqual([
      { label: forecastDayLabel(start + 10 * 3_600_000), at: 10 / 23 },
    ])
  })

  it('labels a window inside one day at its start rather than leaving the scale empty', () => {
    const start = wed + 9 * 3_600_000
    expect(forecastScaleMarks(hours(start, 6))).toEqual([{ label: forecastDayLabel(start), at: 0 }])
  })

  it('marks nothing on an empty grid', () => {
    expect(forecastScaleMarks([])).toEqual([])
  })
})

describe('scale mark placement', () => {
  it('puts the radar ends at the two ends of the track', () => {
    expect(endMarks(['-60 min', 'Now'])).toEqual([
      { label: '-60 min', at: 0 },
      { label: 'Now', at: 1 },
    ])
  })

  it('aligns an end mark to the track edge and centres the rest over the thumb', () => {
    expect(markPlacement(0, 14)).toEqual({ marginLeft: '0px', transform: 'none' })
    expect(markPlacement(1, 14)).toEqual({ marginLeft: '100%', transform: 'translateX(-100%)' })
    expect(markPlacement(0.5, 14)).toEqual({
      marginLeft: 'calc(7px + (100% - 14px) * 0.5)',
      transform: 'translateX(-50%)',
    })
  })
})

describe('playback speed', () => {
  // The button steps 1x, 2x, 4x, 8x, 0.5x and back, as approved (TJ, 2026-12-11).
  it('steps through every speed from 1x and wraps', () => {
    expect(DEFAULT_SPEED).toBe(1)
    const seen = [DEFAULT_SPEED]
    for (let i = 0; i < PLAYBACK_SPEEDS.length; i++) seen.push(nextSpeed(seen[seen.length - 1]))
    expect(seen).toEqual([1, 2, 4, 8, 0.5, 1])
    expect(PLAYBACK_SPEEDS.map(speedLabel)).toEqual(['1×', '2×', '4×', '8×', '0.5×'])
  })

  it('takes only a speed it offers', () => {
    expect([0.5, 1, 2, 4, 8].every(isPlaybackSpeed)).toBe(true)
    expect([0, 3, 16, '2', null, undefined].some(isPlaybackSpeed)).toBe(false)
  })
})

