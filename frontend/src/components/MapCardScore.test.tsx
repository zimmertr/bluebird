import { describe, expect, it } from 'vitest'
import MapCardScore from './MapCardScore'
import { render } from '../testSupport/render'
import { cardText } from '../testSupport/shownText'
import { CARD_TEXT } from '../styles'
import { SCORE_SCALE, colorOnScale, scoreBadgeInk } from '../utils/colors'
import { INK_COLOR, LABEL_COLOR } from '../utils/popup/popupChrome'

// The body of a ranked card's score (records 0361, 0366 and 0398): the badge
// and the best window, the hours, and the bar the score and its lost points
// share, with a row for each factor that took any.

const LOSSES = [
  { label: 'Visibility', points: 0 },
  { label: 'Temperature', points: 44 },
  { label: 'Wind', points: 49 },
]
const hour = (score: number, best = false) => ({ score, best })
const DAYS = [
  [hour(10), hour(20), hour(30)],
  [hour(50, true), hour(42, true), hour(15)],
]

function draw(over: Partial<Parameters<typeof MapCardScore>[0]> = {}) {
  const { container } = render(<MapCardScore score={7} when={null} days={[]} losses={LOSSES} {...over} />)
  const segments = () => [...container.querySelectorAll<HTMLElement>(`[class="${CARD_TEXT.segment}"]`)]
  return { container, segments }
}
/** A colour the way jsdom writes it back, so the two read alike. */
const painted = (value: string) => {
  const probe = document.createElement('i')
  probe.style.background = value
  return probe.style.background
}

describe('MapCardScore', () => {
  it('puts the score in a badge in its own colour, beside the best window', () => {
    const { container } = draw({ score: 46, when: 'Sun, 10 AM to 12 PM' })
    const badge = container.querySelector<HTMLElement>(`span[class="${CARD_TEXT.badge}"]`)!
    expect(badge.textContent).toBe('46')
    expect(badge.style.background).toBe(painted(colorOnScale(46, SCORE_SCALE)))
    expect(badge.style.color).toBe(painted(scoreBadgeInk(46)))
    // A key and its value, stepped as every line's are.
    const [key, value] = badge.nextElementSibling!.children as unknown as HTMLElement[]
    expect([key.textContent, key.className, key.style.color]).toEqual(['Best window', `${CARD_TEXT.small} ${CARD_TEXT.bold}`, INK_COLOR])
    expect([value.textContent, value.className, value.style.color]).toEqual(['Sun, 10 AM to 12 PM', 'truncate', LABEL_COLOR])
  })

  it('names no window where the score has no stretch', () => {
    expect(draw({ score: 46 }).container.textContent).not.toContain('Best window')
  })

  // A screen reader hears the best window named, so the strip is a picture.
  it('draws a bar per daylight hour, grouped by day, and underlines the best stretch', () => {
    const { container } = draw({ days: [...DAYS, []], losses: [] })
    const strip = container.children[1] as HTMLElement
    expect(strip.getAttribute('aria-hidden')).toBe('true')
    const days = [...strip.children] as HTMLElement[]
    expect(days.map((day) => day.children.length)).toEqual([3, 3])
    const bars = days.flatMap((day) => [...day.children])
    expect((bars[0].firstElementChild as HTMLElement).style.height).toBe('max(2px, 10%)')
    expect(bars.map((bar) => (bar.lastElementChild as HTMLElement).style.background === INK_COLOR)).toEqual([
      false, false, false, true, true, false,
    ])
  })

  it('draws no strip with no lit hour', () => {
    expect(draw({ days: [[]], losses: [] }).container.children).toHaveLength(2)
  })

  it('lists each factor that took points, largest first, with what it took', () => {
    const { container } = draw()
    const rows = container.querySelector<HTMLElement>('.grid')!
    expect([...rows.children].map((el) => el.textContent)).toEqual(['', 'Wind', '-49', '', 'Temperature', '-44'])
    expect(cardText(container)).not.toContain('Visibility')
  })

  // One bar a hundred wide: the score, then each loss, largest first.
  it('shares one bar between the score and its losses', () => {
    expect(draw().segments().map((s) => s.style.flexGrow)).toEqual(['7', '49', '44'])
  })

  // The score's number stands in its segment only where the digits fit.
  it('writes the score in its segment where it fits', () => {
    expect(draw({ score: 46 }).segments()[0].textContent).toBe('46')
    expect(draw({ score: 3 }).segments()[0].textContent).toBe('')
  })

  // A line from each segment into its row's number: four hairlines each,
  // turning past the points where the segment stands over the names. The bar,
  // the swatches and the lines are a picture of what the rows say.
  it('joins each loss to its row with four hairlines, and hides the picture from a screen reader', () => {
    const { container } = draw()
    const lines = container.querySelector<HTMLElement>('.pointer-events-none')!
    expect([...lines.children].map((line) => line.children.length)).toEqual([4, 4])
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(4)
    expect(lines.getAttribute('aria-hidden')).toBe('true')
  })

  // A perfect window is the bar alone: nothing took a point.
  it('draws the bar alone where nothing was lost, and gives a zero score no segment', () => {
    const perfect = draw({ score: 100, losses: [{ label: 'Wind', points: 0 }] })
    expect(perfect.segments().map((s) => s.style.flexGrow)).toEqual(['100'])
    expect(perfect.container.querySelector('.grid')).toBeNull()
    expect(draw({ score: 0, losses: [{ label: 'Wind', points: 100 }] }).segments().map((s) => s.style.flexGrow)).toEqual(['100'])
  })
})
