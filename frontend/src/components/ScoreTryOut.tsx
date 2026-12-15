import { useState } from 'react'
import { ACCENT, SEGMENT_DIVIDER, SEGMENT_FILL, SEGMENT_IDLE, SEGMENT_ITEM, SLIDER } from '../styles'
import { grouped } from '../utils/numbers'
import { SKY_CLEARANCE_FT } from '../utils/score/factors'
import type { ExampleSky, ScoreExample } from '../utils/score/scoreExamples'
import { HOUR_EXAMPLE, HourDiagram } from './ScoreDiagrams'

// The Scoring page's hour to try (the maintainer, 2026-12-10; record 0366):
// the hour diagram over a sky and a slider for each other factor, so a reader
// moves a reading and watches what it costs. It scores through
// `exampleScore`, the function the worked examples use, so the try-out and
// the table under it cannot disagree.

type SkyKind = ExampleSky['kind']

const SKIES: readonly { kind: SkyKind; label: string }[] = [
  { kind: 'clear', label: 'Clear' },
  { kind: 'under', label: 'Under cloud' },
  { kind: 'in-cloud', label: 'In cloud' },
  { kind: 'above', label: 'Above cloud' },
]

/** Where a deck under the try-out starts: halfway to where it costs nothing. */
const START_BASE_FT = SKY_CLEARANCE_FT / 2

/** A reading the try-out slides: its name, its range and how its value reads. */
interface Reading {
  name: string
  min: number
  max: number
  step: number
  text: (value: number) => string
}

const WIND: Reading = { name: 'Wind', min: 0, max: 60, step: 1, text: (v) => `${v} mph` }
const TEMPERATURE: Reading = { name: 'Temperature', min: -30, max: 110, step: 1, text: (v) => `${v}°F` }
const PRECIPITATION: Reading = { name: 'Precipitation', min: 0, max: 0.4, step: 0.01, text: (v) => `${v.toFixed(2)} in/hr` }
const AQI: Reading = { name: 'AQI', min: 0, max: 350, step: 5, text: (v) => String(v) }
const CLOUD_BASE: Reading = {
  name: 'Cloud base',
  min: 250,
  max: SKY_CLEARANCE_FT + 1000,
  step: 250,
  text: (v) => `${grouped(v)} ft up`,
}

/**
 * One reading as the Layers menu's opacity slider draws its level: the value
 * at the left and the name at the right of a well, the accent filling it up
 * to the value, the line drawn twice so it reads on the well and on the fill.
 */
function ReadingSlider({ reading, value, onChange }: { reading: Reading; value: number; onChange: (v: number) => void }) {
  const pct = ((value - reading.min) / (reading.max - reading.min)) * 100
  const line = (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-between px-2">
      <span className={SLIDER.value}>{reading.text(value)}</span>
      <span className={SLIDER.wordmark}>{reading.name}</span>
    </div>
  )
  return (
    <div className={`relative h-8 overflow-hidden ${SLIDER.well}`}>
      <div className={`absolute inset-0 ${SLIDER.idle}`}>{line}</div>
      <div className={`absolute inset-0 ${ACCENT.fill}`} style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}>
        {line}
      </div>
      <input
        type="range"
        aria-label={reading.name}
        aria-valuetext={reading.text(value)}
        min={reading.min}
        max={reading.max}
        step={reading.step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={SLIDER.overlay}
      />
    </div>
  )
}

export default function ScoreTryOut() {
  const [hour, setHour] = useState<ScoreExample>(HOUR_EXAMPLE)
  const [baseFt, setBaseFt] = useState(HOUR_EXAMPLE.sky.kind === 'under' ? HOUR_EXAMPLE.sky.overheadFt : START_BASE_FT)
  const set = (change: Partial<ScoreExample>) => setHour((h) => ({ ...h, ...change }))
  const pickSky = (kind: SkyKind) =>
    set({ sky: kind === 'under' ? { kind, overheadFt: baseFt } : { kind } })
  return (
    <div className="flex flex-col gap-3">
      <HourDiagram hour={hour} />
      <div className="grid gap-2 sm:grid-cols-2">
        <div className={`${SEGMENT_FILL} h-8 sm:col-span-2`} role="group" aria-label="Sky">
          {SKIES.map(({ kind, label }, i) => (
            <button
              key={kind}
              type="button"
              aria-pressed={hour.sky.kind === kind}
              onClick={() => pickSky(kind)}
              className={`${SEGMENT_ITEM} ${i > 0 ? SEGMENT_DIVIDER : ''} ${
                hour.sky.kind === kind ? ACCENT.fill : SEGMENT_IDLE
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {hour.sky.kind === 'under' && (
          <div className="sm:col-span-2">
            <ReadingSlider
              reading={CLOUD_BASE}
              value={baseFt}
              onChange={(v) => {
                setBaseFt(v)
                set({ sky: { kind: 'under', overheadFt: v } })
              }}
            />
          </div>
        )}
        <ReadingSlider reading={WIND} value={hour.windMph} onChange={(v) => set({ windMph: v })} />
        <ReadingSlider reading={TEMPERATURE} value={hour.tempF} onChange={(v) => set({ tempF: v })} />
        <ReadingSlider reading={PRECIPITATION} value={hour.precipInHr} onChange={(v) => set({ precipInHr: v })} />
        <ReadingSlider reading={AQI} value={hour.aqi} onChange={(v) => set({ aqi: v })} />
      </div>
    </div>
  )
}
