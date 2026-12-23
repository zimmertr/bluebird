import { lazy } from 'react'

// Lazy, because `recharts` is the one large library the first screen does not
// need: the map mounts before any chart exists, and a reader who never opens
// the chart never downloads it. No fallback: the panel is empty for the length
// of the fetch either way, and a word there would be a new string for a wait
// measured in a hundred milliseconds off an already warm connection.
//
// Once the module has loaded, the lazy is handed it as a settled thenable,
// which React's lazy reads in the render that mounts the pane. A promise,
// even a settled `import()`, suspends that render, and React holds a
// boundary's reveal 300 ms behind the empty fallback it showed, so a chart
// whose chunk the tutorial had already fetched stood empty for 340 ms on the
// Chart card (#786). `loadTimeSeriesChart` is the fetch, for a caller that
// knows the chart is coming.
//
// A module of its own, apart from the pane that draws the chart: the tutorial
// starts this fetch from the first screen, and an import of `ResultsPanels`
// there would carry the whole results view into the first download (#1117).
type ChartModule = typeof import('./TimeSeriesChart')
let chartModule: ChartModule | null = null
const keep = (loaded: ChartModule) => (chartModule = loaded)
export function loadTimeSeriesChart(): Promise<ChartModule> {
  return import('./TimeSeriesChart').then(keep)
}
export const TimeSeriesChart = lazy(() => {
  const loaded = chartModule
  if (loaded === null) return import('./TimeSeriesChart').then(keep)
  return { then: (done: (m: ChartModule) => void) => done(loaded) } as unknown as Promise<ChartModule>
})
