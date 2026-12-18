import {
  ACCENT,
  FIGURES,
  LAYER,
  RADIUS,
  SCRUBBER,
  SLIDER,
  SURFACE_FLOATING,
  TEXT,
  TRANSPORT_AXIS_SWITCH,
  TRANSPORT_PLAY,
  TRANSPORT_READOUT,
  TRANSPORT_READOUT_DATED,
  TRANSPORT_SPEED,
  TYPE_DESK,
} from '../styles'
import { IconPlay } from './icons'
import SwapButton from './SwapButton'
import { transportBottomPx } from '../utils/results/resultsSheet'
import { speedLabel, type PlaybackSpeed, type TimelineAxis } from '../utils/timeline'

interface Props {
  // Which axis the bar is playing, and the ones it could offer. The switch only
  // appears when there are two, since a one-option control is a label.
  axis: TimelineAxis
  axes: TimelineAxis[]
  onAxisChange: (axis: TimelineAxis) => void
  // The playhead as a plain index into the axis's frames, which is what lets a
  // 12-frame radar loop and a 384-hour forecast grid share one control.
  index: number
  frameCount: number
  onIndexChange: (index: number) => void
  playing: boolean
  onPlayingChange: (playing: boolean) => void
  // How fast it plays, and the press that steps to the next speed
  // (`useTimeline.cycleSpeed`, TJ 2026-12-11).
  speed: PlaybackSpeed
  onSpeedChange: () => void
  // What the playhead currently reads as, already composed by the axis that
  // owns the vocabulary: relative minutes for radar, a weekday and hour for the
  // forecast. The bar formats nothing itself.
  readout: string
  // Whether the forecast's readout states a date, which is wider than a
  // weekday. Said on either axis, so a swap does not move the slider.
  readoutDated: boolean
  // What the forecast axis is called: the ranked metric's noun ("Wind"),
  // composed by metrics.ts and passed in, so this file never spells a metric
  // name of its own. It used to say "Forecast", which only said which axis it
  // was not — the metric name says what the colors under the playhead mean
  // (#245 review).
  forecastLabel: string
  // How far something covers the map's bottom edge: the phone results sheet's
  // height, or 0 wherever the results are docked below the map (#249). The bar
  // keeps its gap from whatever it is standing on.
  liftPx: number
  // Whether it stands at a desk, on the scale's line rather than over it, with
  // the hour beside the slider rather than inside it.
  desk: boolean
}

/**
 * The floating timeline over the map: play/pause, a scrubber, and a readout.
 *
 * Wiring only. Every decision it looks like it is making — which axis is
 * available, where a new axis starts, how long a frame is held, what a position
 * reads as — is `utils/timeline.ts`'s, where the node test project checks every
 * case without a page, and the component's own suite only has to show that
 * each control reports. The same split `ForecastCalendar` makes for the same
 * reason.
 *
 * Bottom-centre rather than in a corner: the corners are spoken for (the rows
 * top left, the scale and the (i) at the foot, and a desk's map
 * buttons bottom right), and a control that changes what the whole map shows
 * belongs where the eye already is rather than off to one side.
 *
 * It sits at `LAYER.base` with the rest of the map's chrome, under the rows
 * and the cards that hang from their chips (`LAYER.mapControls`).
 */
export default function TimelineTransport({
  axis,
  axes,
  onAxisChange,
  index,
  frameCount,
  onIndexChange,
  playing,
  onPlayingChange,
  speed,
  onSpeedChange,
  readout,
  readoutDated,
  forecastLabel,
  liftPx,
  desk,
}: Props) {
  // Radar names itself: it is a product, not a metric.
  const axisLabel = (a: TimelineAxis) => (a === 'radar' ? 'Radar' : forecastLabel)
  const other = axes.find((a) => a !== axis)
  const pct = frameCount > 1 ? (index / (frameCount - 1)) * 100 : 100
  const slider = (className: string) => (
    <input
      type="range"
      min={0}
      max={Math.max(0, frameCount - 1)}
      step={1}
      value={index}
      onChange={(e) => onIndexChange(Number(e.target.value))}
      aria-label={`${axisLabel(axis)} time`}
      // The value a screen reader announces is the readout, not the
      // frame number: "8 of 12" says nothing a listener can act on and
      // "-15 min" is the whole answer.
      aria-valuetext={readout}
      className={className}
    />
  )
  const hour = (
    <div className={`${SLIDER.value} ${FIGURES} pointer-events-none absolute inset-0 flex items-center justify-center whitespace-nowrap`}>
      {readout}
    </div>
  )
  return (
    <div
      // A popup keeps clear of the bar (`resultsLayer.ts` finds every
      // `data-map-overlay`). Where the results are docked below the map the
      // bar stands inside the part of it a card can be seen in, and a card
      // hung over it lost its last rows to it.
      data-map-overlay=""
      // On a phone it sits directly above the attribution control, which is a
      // licence term and cannot be covered. A desk's stands in the corner, well
      // clear of the bar, so the bar stands on its line (#1079).
      //
      // One line at every width (record 0463), out to the map's inset on a
      // phone, so the slider keeps what room there is. `TYPE_DESK` holds its
      // words at the size the map's other controls keep on a phone.
      className={`${SURFACE_FLOATING} ${LAYER.base} ${TYPE_DESK} absolute left-1/2 -translate-x-1/2 flex w-[min(30rem,calc(100%-1.5rem))] items-center gap-2 px-2.5 py-[3px]`}
      // The offset is a style rather than a class because it is derived, not
      // chosen: it is the room MapLibre's scale bar and attribution need on a
      // phone, and the map's own inset at a desk, measured from whatever the
      // bar is standing on: the map's own bottom edge where the results are
      // docked, the top of the sheet where they cover it (#249). A drag on a
      // phone's sheet moves it with the map's foot, as a transform
      // (`--sheet-shift`, #837).
      style={{ bottom: transportBottomPx(liftPx, desk), transform: 'translateY(var(--sheet-shift, 0px))' }}
    >
      <button
        onClick={() => onPlayingChange(!playing)}
        aria-label={playing ? 'Pause the timeline' : 'Play the timeline'}
        // The key itself is useTimeline's, which listens on the window so it
        // works wherever focus is; this only tells assistive technology.
        aria-keyshortcuts="Space"
        className={`${ACCENT.fill} ${ACCENT.fillHover} ${TRANSPORT_PLAY} ${RADIUS.control} transition-colors`}
      >
        <IconPlay playing={playing} />
      </button>
      <button type="button" onClick={onSpeedChange} aria-label={`Playback speed ${speedLabel(speed)}`} className={TRANSPORT_SPEED}>
        {speedLabel(speed)}
      </button>

      {desk ? (
        <div className={`relative min-w-0 flex-1 ${SLIDER.track}`}>
          {/* The filled portion, drawn behind the input rather than by it: a
              range input's own track is a pseudo-element and cannot carry a
              second box on top. `pointer-events-none` keeps it from swallowing
              the drag that belongs to the input above it. */}
          <div
            className={`${ACCENT.mark} pointer-events-none absolute inset-y-0 left-0 ${RADIUS.pill}`}
            style={{ width: `${pct}%` }}
          />
          {slider(`${SCRUBBER} absolute inset-0`)}
        </div>
      ) : (
        // A phone writes the hour inside the slider, as the Layers menu's
        // sliders write their levels: the line twice, on the well and in the
        // fill's ink, the top copy clipped to the fill. Beside it the hour
        // left 23px of slider on a 360px phone (record 0463).
        <div className={`relative min-w-0 flex-1 overflow-hidden h-7 touch:h-8 ${SLIDER.well}`}>
          <div aria-hidden="true" className={`absolute inset-0 ${TEXT.control}`}>
            {hour}
          </div>
          <div
            aria-hidden="true"
            className={`absolute inset-0 ${ACCENT.fill}`}
            style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}
          >
            {hour}
          </div>
          {slider(SLIDER.overlay)}
        </div>
      )}

      {other ? (
        // Two axes exist, so the one playing is a choice: its name is the
        // button that swaps it, as the legend's grid style is.
        <SwapButton
          words={axes.map(axisLabel)}
          shown={axisLabel(axis)}
          label={`Switch to ${axisLabel(other)}`}
          onClick={() => onAxisChange(other)}
          className={TRANSPORT_AXIS_SWITCH}
        />
      ) : (
        <div className={`${TEXT.overline} flex-shrink-0 whitespace-nowrap`}>{axisLabel(axis)}</div>
      )}
      {desk && <div className={readoutDated ? TRANSPORT_READOUT_DATED : TRANSPORT_READOUT}>{readout}</div>}
    </div>
  )
}
