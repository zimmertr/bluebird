import {
  ACCENT,
  FIGURES,
  LAYER,
  RADIUS,
  SCRUBBER,
  SLIDER,
  SEGMENT_DIVIDER,
  SEGMENT_FLUID,
  SEGMENT_IDLE,
  SURFACE_FLOATING,
  TEXT,
  TRANSPORT_AXIS_ITEM,
  TRANSPORT_PLAY,
  TRANSPORT_SPEED,
} from '../styles'
import { IconPlay } from './icons'
import { transportBottomPx } from '../utils/results/resultsSheet'
import { SCRUBBER_THUMB_PX, markPlacement, speedLabel, type PlaybackSpeed, type ScaleMark, type TimelineAxis } from '../utils/timeline'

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
  // Up to three marks under the track, each at the position along it that its
  // own frame has (#687): the radar's two ends, or the forecast's day starts.
  scale: ScaleMark[]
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
  // Whether it stands at a desk, on the scale's line rather than over it.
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
  scale,
  forecastLabel,
  liftPx,
  desk,
}: Props) {
  // Radar names itself: it is a product, not a metric.
  const axisLabel = (a: TimelineAxis) => (a === 'radar' ? 'Radar' : forecastLabel)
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
      // It keeps its full width because the scale bar steps over it on the
      // screens where the two would meet (see map.css). Reserving room for the
      // scale here was the alternative and a bad trade: this box is CENTRED, so
      // every pixel left on one side costs two, and clearing a 95px scale on a
      // phone would have taken most of the bar.
      className={`${SURFACE_FLOATING} ${LAYER.base} absolute left-1/2 -translate-x-1/2 flex w-[min(23rem,calc(100%-4rem))] items-center gap-2.5 px-3 py-2`}
      // The offset is a style rather than a class because it is derived, not
      // chosen: it is the room MapLibre's scale bar and attribution need on a
      // phone, and the map's own inset at a desk, measured from whatever the bar is standing on — the map's own bottom
      // edge where the results are docked, the top of the sheet where they
      // cover it (#249). A drag on a phone's sheet moves it with the Analyze
      // button it stands on, as a transform (`--sheet-shift`, #837).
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

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className={`relative ${SLIDER.track}`}>
          {/* The filled portion, drawn behind the input rather than by it: a
              range input's own track is a pseudo-element and cannot carry a
              second box on top. `pointer-events-none` keeps it from swallowing
              the drag that belongs to the input above it. */}
          <div
            className={`${ACCENT.mark} pointer-events-none absolute inset-y-0 left-0 ${RADIUS.pill}`}
            style={{ width: `${frameCount > 1 ? (index / (frameCount - 1)) * 100 : 100}%` }}
          />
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
            className={`${SCRUBBER} absolute inset-0`}
          />
        </div>
        {/* One grid cell that every mark shares, so the row is one line tall
            and each mark's margin resolves against the track's width. The
            position is a style for the fill's reason: it is derived from the
            frame, not chosen. */}
        <div className={`${TEXT.micro} grid ${FIGURES}`}>
          {scale.map((mark, i) => (
            <span
              key={`${mark.label}-${i}`}
              className="col-start-1 row-start-1 w-max"
              style={markPlacement(mark.at, SCRUBBER_THUMB_PX)}
            >
              {mark.label}
            </span>
          ))}
        </div>
      </div>

      <div className="flex-shrink-0 text-right">
        {axes.length > 1 ? (
          // Two axes exist, so which one is playing is a choice rather than a
          // caption, and the label becomes the control.
          <div className={SEGMENT_FLUID}>
            {axes.map((option, i) => (
              <button
                key={option}
                onClick={() => onAxisChange(option)}
                aria-pressed={axis === option}
                className={`${TRANSPORT_AXIS_ITEM} ${i > 0 ? SEGMENT_DIVIDER : ''} ${
                  axis === option ? ACCENT.fill : SEGMENT_IDLE
                }`}
              >
                {axisLabel(option)}
              </button>
            ))}
          </div>
        ) : (
          <div className={TEXT.overline}>{axisLabel(axis)}</div>
        )}
        <div className={`${TEXT.control} whitespace-nowrap ${FIGURES}`}>{readout}</div>
      </div>
    </div>
  )
}
