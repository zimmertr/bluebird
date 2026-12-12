import { describe, expect, it } from 'vitest'
import { WHEN_ARM_LABEL, controlsSummary, forecastSummary, modelWords } from './controlsSummary'
import { forecastModel } from '../testSupport/fixtures'
import calendarSource from '../components/ForecastCalendar.tsx?raw'
import metricsTableSource from '../components/MetricsTable.tsx?raw'

const MODELS = [forecastModel(), forecastModel({ id: 'ukmo_seamless', label: 'UK Met Office' })]
// A fixed clock in the year of every window below, so none carries its year.
const NOW = new Date(2026, 11, 9, 10, 27)

// The controls chip and the collapsed Forecast heading (PR 1048), in the
// words the maintainer approved on 2026-12-09.
describe('controlsSummary', () => {
  it('says Current and the model for the current hour', () => {
    expect(controlsSummary({ kind: 'now' }, MODELS, 'gfs_seamless', 0, NOW)).toEqual({ window: 'Current', model: 'NOAA GFS', more: '' })
  })

  it('says the chosen days, the month once when both ends share it', () => {
    const days = { kind: 'days' as const, startDate: '2026-12-09', endDate: '2026-12-13' }
    expect(controlsSummary(days, MODELS, 'ukmo_seamless', 0, NOW)).toEqual({ window: 'Dec 9–13', model: 'UK Met Office', more: '' })
    const across = { kind: 'days' as const, startDate: '2026-12-30', endDate: '2027-01-02' }
    expect(controlsSummary(across, MODELS, 'gfs_seamless', 0, new Date(2026, 11, 29)).window).toBe('Dec 30 2026–Jan 2 2027')
    const one = { kind: 'days' as const, startDate: '2026-12-12', endDate: '2026-12-12' }
    expect(controlsSummary(one, MODELS, 'gfs_seamless', 0, NOW).window).toBe('Dec 12')
  })

  it('says one chosen hour with its clock', () => {
    const hour = { kind: 'days' as const, startDate: '2026-12-12', endDate: '2026-12-12', hours: { start: '09:00', end: '09:00' } }
    expect(controlsSummary(hour, MODELS, 'gfs_seamless', 0, NOW).window).toBe(
      `Dec 12, ${new Date(2026, 11, 12, 9).toLocaleTimeString([], { hour: 'numeric' })}`,
    )
  })

  // The Dates arm before a day is picked has no window, and says its arm.
  it('says Dates until a day is picked', () => {
    const none = { kind: 'days' as const, startDate: null, endDate: null }
    expect(controlsSummary(none, MODELS, 'gfs_seamless', 0, NOW).window).toBe('Dates')
  })

  // A link can name a model this deployment stopped publishing, and the
  // panel's own sentences fall back to the id for it; so does this.
  it('falls back to the id for a model the deployment does not publish', () => {
    expect(controlsSummary({ kind: 'now' }, MODELS, 'gone_model', 0, NOW).model).toBe('gone_model')
  })

  // The same words as the bar, with the bar's dot (TJ, 2026-12-11).
  it('joins the two with the dot for the collapsed Forecast heading', () => {
    expect(forecastSummary({ window: 'Dec 9–13', model: 'NOAA GFS', more: '' })).toBe('Dec 9–13 · NOAA GFS')
    expect(forecastSummary({ window: 'Dec 9–13', model: 'NOAA GFS', more: '+1' })).toBe('Dec 9–13 · NOAA GFS +1')
  })

  // One spelling of each arm's word: the calendar's segment reads it rather
  // than typing it again, so a rename reaches the summary too.
  it("is the word the calendar's segment draws", () => {
    expect(WHEN_ARM_LABEL).toEqual({ now: 'Current', days: 'Dates' })
    expect(calendarSource).toContain('label: WHEN_ARM_LABEL.now')
    expect(calendarSource).toContain('label: WHEN_ARM_LABEL.days')
    expect(calendarSource).not.toMatch(/label: '(Current|Dates)'/)
  })
})

// The collapsed Metrics heading says what the results bar's title opens with,
// through the one function that spells it.
describe('the Metrics summary', () => {
  it('is the ranking title the results bar reads', () => {
    expect(metricsTableSource).toContain('summary={rankingTitle(sortBy, sortDesc, pointSample, byScore)}')
  })

  // The models compared beside the ranking one follow its name, as the
  // model picker's closed field says them (TJ, 2026-12-11).
  it('counts the compared models after the model', () => {
    const summary = controlsSummary({ kind: 'now' }, MODELS, 'gfs_seamless', 1, NOW)
    // The count is a part of its own, so the bar can cut a long name and keep it.
    expect(summary).toMatchObject({ model: 'NOAA GFS', more: '+1' })
    expect(modelWords(summary)).toBe('NOAA GFS +1')
    expect(forecastSummary(controlsSummary({ kind: 'now' }, MODELS, 'gfs_seamless', 2, NOW))).toBe('Current · NOAA GFS +2')
    expect(controlsSummary({ kind: 'now' }, MODELS, 'gfs_seamless', 0, NOW).model).toBe('NOAA GFS')
  })
})
