import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import ReportAnnouncement from './ReportAnnouncement'
import { render } from '../testSupport/render'
import { DEFAULT_FAMILY_KEY, resultsHeading } from '../metrics'
import appSource from '../App.tsx?raw'
import sheetSource from './ResultsSheet.tsx?raw'

type Props = ComponentProps<typeof ReportAnnouncement>

function props(over: Partial<Props> = {}): Props {
  return {
    analysisSeq: 0,
    sortBy: DEFAULT_FAMILY_KEY.temp,
    sortDesc: false,
    byScore: false,
    over: 'window',
    rowCount: null,
    pendingCount: 0,
    ...over,
  }
}

describe('ReportAnnouncement', () => {
  // A committed report says the bar's own title to a screen reader, once: a
  // live knob that retitles the bar afterwards announces nothing (#576).
  it('announces the bar title when a report commits, and not on a live change', () => {
    const { rerender } = render(<ReportAnnouncement {...props()} />)
    const region = screen.getByRole('status')
    expect(region.textContent).toBe('')
    rerender(<ReportAnnouncement {...props({ analysisSeq: 1, rowCount: '5 of 5' })} />)
    const said = resultsHeading(DEFAULT_FAMILY_KEY.temp, false, 'window', '5 of 5', 0)
    expect(region.textContent).toBe(said)
    rerender(<ReportAnnouncement {...props({ analysisSeq: 1, rowCount: '5 of 5', sortDesc: true })} />)
    expect(region.textContent).toBe(said)
    rerender(<ReportAnnouncement {...props({ analysisSeq: 2, rowCount: '4 of 5', sortDesc: true })} />)
    expect(region.textContent).toBe(resultsHeading(DEFAULT_FAMILY_KEY.temp, true, 'window', '4 of 5', 0))
  })

  // The region is on the page before the first report and outside the results'
  // chunk, which arrives with something to list: a region that arrives holding
  // its text is not announced (#1117).
  it('is mounted by the app from the start, outside the results chunk', () => {
    expect(appSource).toContain("import ReportAnnouncement from './components/ReportAnnouncement'")
    // The element stands ahead of the one condition the results wait behind.
    const element = appSource.indexOf('<ReportAnnouncement')
    expect(element).toBeGreaterThan(-1)
    expect(element).toBeLessThan(appSource.indexOf('{resultsLoaded && ('))
    expect(sheetSource).not.toContain('role="status"')
  })
})
