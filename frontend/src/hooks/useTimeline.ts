import { type SetStateAction, useCallback, useEffect, useMemo, useState } from 'react'
import { RADAR_FRAME_COUNT, radarOffsetLabel, radarOffsets } from '../utils/radar'
import {
  type TimelineAxis,
  availableAxes,
  clampIndex,
  forecastStampLabel,
  frameHoldMs,
  initialIndex,
  nearestIndex,
  nextFrame,
  nextSpeed,
  type PlaybackSpeed,
  DEFAULT_SPEED,
  playerAvailable,
  repeatsAWeekday,
  resolveAxis,
} from '../utils/timeline'
import { writeViewPrefs } from '../utils/viewPrefs'

// The forecast axis before any report. Hoisted so the empty grid is one
// identity, which the memoized map and chart receive as `forecastTimes`:
// `?? []` hands a memoized child a new array on every render, which is enough
// to re-render it for a state change that has nothing to do with it (#337,
// finding 8).
const NO_TIMES: number[] = []

// Where Space already does something: a button or link it presses (the play
// button's own press would otherwise toggle twice), a box it ticks, a field it
// types into, a widget whose role gives it the key, and anything inside a modal,
// which owns the keyboard while it is open. A range input is the one input left
// out: Space does nothing to a slider, and the scrubber is one.
const SPACE_TAKEN =
  'button, a[href], select, textarea, input:not([type="range"]), [contenteditable]:not([contenteditable="false"]), ' +
  '[role="button"], [role="checkbox"], [role="switch"], [role="radio"], [role="tab"], [role="option"], ' +
  '[role^="menuitem"], [role="combobox"], [role="textbox"], [aria-modal="true"]'

function spaceIsTaken(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(SPACE_TAKEN) !== null
}

export interface TimelineInputs {
  /** The report's hourly grid, epoch ms, or undefined before a report. */
  times: number[] | undefined
  /** Moves once per committed report: the forecast playhead resets on it. */
  analysisSeq: number
  /** Whether the player is on the map (`useMapOverlays`). */
  playerShown: boolean
  /** Whether rain radar is on, which contributes the past axis. */
  showRadar: boolean
  /** The speed this browser last played at (`viewPrefs.ts`), or null for 1x. */
  storedSpeed?: PlaybackSpeed | null
}

/**
 * The map timeline (#121): the bar that plays radar's last 55 minutes of
 * observed rain or the analyzed window's own hourly grid.
 *
 * Every reducer behind it is in `utils/timeline.ts`; this hook holds the state
 * and the interval. Each axis keeps its own playhead, so scrubbing radar back
 * half an hour and then switching to the forecast does not land the forecast
 * half an hour in. Playback is marker presentation and nothing else: which rows
 * show, how they rank and what the table says stay where the analysis left
 * them.
 */
export function useTimeline({ times, analysisSeq, playerShown, showRadar, storedSpeed = null }: TimelineInputs) {
  const [chosenAxis, setChosenAxis] = useState<TimelineAxis | null>(null)
  const [radarIndex, setRadarIndex] = useState(() => initialIndex('radar', RADAR_FRAME_COUNT))
  const [forecastIndex, setForecastIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  // Whether the reader has picked a forecast hour since the report landed:
  // scrubbed, stepped, pressed play or Space, or clicked the chart. Until then
  // the markers, the legend, the grid and the chart wear the window, as the
  // table does. The playhead stood at the window's first hour, often the dark
  // of midnight, so a peak the table scored 88 wore a midnight hour's yellow
  // on the map (TJ, 2026-12-11).
  const [hourChosen, setHourChosen] = useState(false)
  // How fast it plays (TJ, 2026-12-11), kept in this browser and in no link,
  // like the player's own switch (record 0285).
  const [speed, setSpeed] = useState<PlaybackSpeed>(storedSpeed ?? DEFAULT_SPEED)
  const cycleSpeed = useCallback(() => {
    setSpeed((s) => {
      const next = nextSpeed(s)
      writeViewPrefs({ playbackSpeed: next === DEFAULT_SPEED ? null : next })
      return next
    })
  }, [])

  // The report's own hourly grid, which is what the forecast axis plays.
  // Memoized for its IDENTITY rather than its cost: an empty fallback made
  // per render gave `movePlayheadTo` a new identity per render and re-rendered
  // the chart that holds it.
  const forecastTimes = useMemo(() => times ?? NO_TIMES, [times])
  const timelineAxes = availableAxes(playerShown, showRadar, forecastTimes.length)
  const timelineAxis = resolveAxis(timelineAxes, chosenAxis)
  // Whether the Layers row may be ticked: radar contributes a past axis and a
  // multi-hour report a forecast one, and over a report of a single hour with
  // no radar the row greys. Before any report it may be too, and the bar waits
  // for the hours (record 0441). The reader's own `showPlayer` survives a grey
  // row, so turning radar off and on again never turns the player back on.
  const playerOffered = forecastTimes.length === 0 || playerAvailable(showRadar, forecastTimes.length)
  const frameCount = timelineAxis === 'radar' ? RADAR_FRAME_COUNT : forecastTimes.length
  const frameIndex = clampIndex(timelineAxis === 'radar' ? radarIndex : forecastIndex, frameCount)
  const setFrameIndex = timelineAxis === 'radar' ? setRadarIndex : setForecastIndex

  // A new report is a new grid, so the forecast playhead goes back to its
  // start. Keyed on the analysis rather than on the times array, which is a
  // new reference on every live knob change and would otherwise reset the
  // playhead under a reader who only re-sorted.
  useEffect(() => {
    setForecastIndex(initialIndex('forecast', 0))
    setHourChosen(false)
  }, [analysisSeq])

  // Playback stops when the bar goes away, so switching an overlay off cannot
  // leave an interval running against an axis that no longer exists.
  useEffect(() => {
    if (timelineAxis === null) setPlaying(false)
  }, [timelineAxis])

  // Space plays and pauses while the bar is on the map, as it does in every
  // media player, so a reader watching the markers need not find the button
  // again (#750). Window rather than document, so a document handler that took
  // the key first (the tour's Space is its next step) has already said so.
  useEffect(() => {
    if (timelineAxis === null) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== ' ' || e.repeat || e.defaultPrevented) return
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (spaceIsTaken(e.target)) return
      e.preventDefault()
      if (timelineAxis === 'forecast') setHourChosen(true)
      setPlaying((p) => !p)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [timelineAxis])

  useEffect(() => {
    if (!playing || timelineAxis === null || frameCount < 2) return
    const id = setTimeout(
      () => setFrameIndex((i) => nextFrame(clampIndex(i, frameCount), frameCount)),
      frameHoldMs(frameIndex, frameCount, speed),
    )
    return () => clearTimeout(id)
  }, [playing, timelineAxis, frameCount, frameIndex, setFrameIndex, speed])

  // The hour the markers are colored for, or null to color them by the window
  // aggregate the ranking used.
  const playbackIndex = timelineAxis === 'forecast' && hourChosen ? clampIndex(forecastIndex, frameCount) : null

  // The bar's own controls, which pick an hour when the bar is on the
  // forecast. Radar's playhead picks none: it has no hour of the report.
  const chooseFrame = useCallback(
    (next: SetStateAction<number>) => {
      if (timelineAxis === 'forecast') setHourChosen(true)
      setFrameIndex(next)
    },
    [timelineAxis, setFrameIndex],
  )
  const choosePlaying = useCallback(
    (next: SetStateAction<boolean>) => {
      if (timelineAxis === 'forecast') setHourChosen(true)
      setPlaying(next)
    },
    [timelineAxis],
  )

  // What the transport reads out, composed by whichever axis owns the
  // vocabulary: relative minutes for radar, a weekday and hour for the
  // forecast, or the date where the window holds that weekday twice. The bar
  // itself formats nothing.
  const readoutDated = useMemo(() => repeatsAWeekday(forecastTimes), [forecastTimes])
  const timelineReadout =
    timelineAxis === 'radar'
      ? radarOffsetLabel(radarOffsets()[frameIndex] ?? 0)
      : forecastStampLabel(forecastTimes[frameIndex] ?? forecastTimes[0] ?? Date.now(), readoutDated)

  // Clicking the chart moves the map's playhead to that hour, and takes the
  // transport to the forecast axis if it was showing radar: the reader just
  // pointed at a forecast hour, so leaving the bar on the past would answer a
  // question they did not ask.
  const movePlayheadTo = useCallback(
    (ms: number) => {
      const nearest = nearestIndex(forecastTimes, ms)
      if (nearest === null) return
      setForecastIndex(nearest)
      setChosenAxis('forecast')
      setHourChosen(true)
    },
    [forecastTimes],
  )

  return {
    forecastTimes,
    timelineAxes,
    timelineAxis,
    setChosenAxis,
    playerOffered,
    radarIndex,
    frameIndex,
    frameCount,
    setFrameIndex: chooseFrame,
    playing,
    setPlaying: choosePlaying,
    speed,
    cycleSpeed,
    playbackIndex,
    timelineReadout,
    readoutDated,
    movePlayheadTo,
  }
}

export type Timeline = ReturnType<typeof useTimeline>
