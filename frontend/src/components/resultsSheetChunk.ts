import { lazy, useEffect, useState } from 'react'

// The results (the bar, the table, its menus and the file it downloads) are a
// chunk of their own, because the first screen draws none of them: it is the
// map and the controls, and the download was 2 KB under its budget
// (`.github/lighthouserc.js`, #1117, record 0487). The fetch starts when there
// is something to list, a run or a first destination, and never on a visit
// that names neither.
type SheetModule = typeof import('./ResultsSheet')
let sheetModule: SheetModule | null = null
const keep = (loaded: SheetModule) => (sheetModule = loaded)

/** The fetch, for a caller that knows the results are coming. */
export function loadResultsSheet(): Promise<SheetModule> {
  return sheetModule === null ? import('./ResultsSheet').then(keep) : Promise.resolve(sheetModule)
}

// Handed the loaded module as a settled thenable, which React's lazy reads in
// the render that mounts it (`timeSeriesChartChunk.ts` says why a promise
// would not do). The app draws this only once `useResultsSheetChunk` answers
// true, so it never suspends.
export const ResultsSheet = lazy(() => {
  const loaded = sheetModule
  if (loaded === null) return import('./ResultsSheet').then(keep)
  return { then: (done: (m: SheetModule) => void) => done(loaded) } as unknown as Promise<SheetModule>
})

/**
 * Whether the results can be drawn. Starts the fetch the first time they are
 * wanted and answers true once the module is in hand, by this hook's fetch or
 * any other.
 *
 * The results' layout reads this as part of whether they show at all, so the
 * sheet's element exists in the same commit that says it shows: the layout
 * measures that element in effects keyed on the flag, and a sheet that arrived
 * a download later would never be measured.
 *
 * A fetch that fails is thrown in render, for the root boundary, the way a
 * rejected lazy is. `staleChunk.ts` has already reloaded a tab that asked for
 * a chunk a release replaced.
 */
export function useResultsSheetChunk(wanted: boolean): boolean {
  const [loaded, setLoaded] = useState(sheetModule !== null)
  const [failure, setFailure] = useState<{ error: unknown } | null>(null)
  useEffect(() => {
    if (!wanted || loaded) return
    let live = true
    loadResultsSheet().then(
      () => {
        if (live) setLoaded(true)
      },
      (error: unknown) => {
        if (live) setFailure({ error })
      },
    )
    return () => {
      live = false
    }
  }, [wanted, loaded])
  if (failure !== null) throw failure.error
  // The module itself as well as the state, so a sheet another caller fetched
  // (the tutorial's `start`) is drawn in the render that first wants it,
  // rather than a commit later: the Results card swapped the Layers menu for
  // an empty screen for that commit (#800).
  return loaded || sheetModule !== null
}
