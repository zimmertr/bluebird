import { SUMMARY, TABLE } from '../styles'
import { type LabelledScale, colorOnScale } from '../utils/colors'
import type { PickBars } from '../utils/results/pickBars'

// Past this many bars the gaps between them would take more of a narrow card
// than the bars do.
const GAPPED_BARS = 96

/**
 * A Summary card's bars (record 0480), each in its value's colour, the hours
 * the card is about at full strength over an underline and the rest faded, and
 * the days under them. Hidden from a screen reader, which hears the number and
 * those hours beside it.
 */
export default function PickStrip({ bars, height, scale }: { bars: PickBars; height: (value: number) => number; scale: LabelledScale }) {
  const { groups, ends } = bars
  if (groups.length === 0) return null
  const gap = groups.reduce((n, g) => n + g.bars.length, 0) <= GAPPED_BARS ? 'gap-px' : ''
  return (
    <div aria-hidden="true" data-pick-strip="" className={SUMMARY.strip}>
      {groups.map(({ bars: day, label }, d) => (
        <div key={d} className={SUMMARY.stripDay} style={{ flexGrow: day.length }}>
          <div className={`flex min-h-0 flex-1 ${gap}`}>
            {day.map(({ value, lit }, h) => (
              <span key={h} className={`${SUMMARY.stripHour} ${lit ? '' : SUMMARY.stripFaded}`}>
                <span className={TABLE.stripBar} style={{ height: `${height(value)}%`, background: colorOnScale(value, scale) }} />
                <span className={lit ? TABLE.stripBest : TABLE.stripRest} />
              </span>
            ))}
          </div>
          <div className={`${SUMMARY.stripLabel} ${ends ? SUMMARY.stripEnds : SUMMARY.stripDayName}`}>
            {ends ? ends.map((end, i) => <span key={i}>{end}</span>) : (label ?? '\u00a0')}
          </div>
        </div>
      ))}
    </div>
  )
}
