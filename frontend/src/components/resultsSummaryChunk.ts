import { lazy } from 'react'

// The Summary's `lazy()` and its fetch, the chart's way (`timeSeriesChartChunk.ts`
// says why): once the module has loaded, the lazy is handed it as a settled
// thenable and the Summary is drawn in the render that turns the results to
// it. A promise suspended that render behind an empty pane, which React holds
// for 300 ms, so a phone's Summary card emptied the sheet and then filled it
// (#800). `loadResultsSummary` is the fetch, for the tour's `start`.
//
// Lazy for the chart's reason too: the first screen has no report to put into
// words, and the sentences were 3 KB of a download already near its budget
// (`.github/lighthouserc.js`, #956).
type SummaryModule = typeof import('./ResultsSummary')
let summaryModule: SummaryModule | null = null
const keep = (loaded: SummaryModule) => (summaryModule = loaded)
export function loadResultsSummary(): Promise<SummaryModule> {
  return import('./ResultsSummary').then(keep)
}
export const ResultsSummary = lazy(() => {
  const loaded = summaryModule
  if (loaded === null) return import('./ResultsSummary').then(keep)
  return { then: (done: (m: SummaryModule) => void) => done(loaded) } as unknown as Promise<SummaryModule>
})
