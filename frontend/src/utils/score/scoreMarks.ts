/**
 * Where each factor turns fine, serious and dangerous, read off the loss
 * curves rather than typed again (record 0366), for the table the info popup
 * and the Scoring page both draw. A change to a curve moves the table with it.
 *
 * Fine is the last reading that costs nothing, serious the one that takes
 * `SERIOUS_LOSS` and dangerous the one that takes `DANGEROUS_LOSS`. The
 * temperature curve costs on both sides of its flat middle, so it reads as
 * two rows, cold and heat. The cloud is no curve: in it is serious and never
 * worse, so its row is words, with no dangerous mark.
 */
import { type Curve, DANGEROUS_LOSS, LOSS_CURVES, SERIOUS_LOSS } from './factors'

export interface ScoreMark {
  label: string
  fine: string
  serious: string
  dangerous: string
}

/** A curve's readings at fine, serious and dangerous, walking one side of its flat zero. */
function marks(points: Curve): [number, number, number] {
  const at = (loss: number) => {
    const point = points.find(([, y]) => y === loss)
    if (!point) throw new Error(`No reading takes ${loss} points`)
    return point[0]
  }
  return [at(0), at(SERIOUS_LOSS), at(DANGEROUS_LOSS)]
}

/** The temperature curve's cold side, from its first zero down, and its hot side, from its last zero up. */
function sides(points: Curve): { cold: Curve; heat: Curve } {
  const zeros = points.flatMap(([, y], i) => (y === 0 ? [i] : []))
  const first = zeros[0]
  const last = zeros[zeros.length - 1]
  return { cold: [...points.slice(0, first + 1)].reverse(), heat: points.slice(last) }
}

const degrees = (f: number) => `${f}°F`
const mph = (v: number) => `${v} mph`
const perHour = (v: number) => (v === 0 ? 'None' : `${v} in/hr`)

function row(label: string, curve: Curve, format: (v: number) => string): ScoreMark {
  const [fine, serious, dangerous] = marks(curve).map(format)
  return { label, fine, serious, dangerous }
}

/** The table's rows, in the order the popup lists them. */
export function scoreMarks(): ScoreMark[] {
  const { cold, heat } = sides(LOSS_CURVES.temperature)
  return [
    { label: 'Visibility', fine: 'Clear', serious: 'In cloud', dangerous: '' },
    row('Wind', LOSS_CURVES.wind, mph),
    row('Precipitation', LOSS_CURVES.precipitation, perHour),
    row('AQI', LOSS_CURVES.air, String),
    row('Cold', cold, degrees),
    row('Heat', heat, degrees),
  ]
}
