import { type RefObject, useCallback, useEffect } from 'react'
import type { MapViewHandle } from '../components/MapView'

/**
 * Whatever names a destination in the results and carries its place's key: a
 * row of the table, a name or a pick in the summary, a chip under the chart.
 */
const ROW = ':is([data-results-table], [data-results-summary], [data-chart-legend]) [data-key]'

/**
 * The map and the results point at one place (record 0434): a row under the
 * pointer rings its marker, and a marker under the pointer lights its row. A
 * row is whatever the view on screen draws for a place (`ROW`); the chart's
 * lines are no elements of their own and report theirs (`useResultsView`).
 *
 * Both halves are imperative, the ring a feature-state and the row a
 * `data-hot` attribute the row's role paints, because a hover is a pointer's
 * move and the table is memoized: a key on React state would render every row
 * on every marker the pointer crossed.
 *
 * Returns the map's half, stable, for `MapView`'s `onMarkerHover`.
 */
export function useHoverLink(mapRef: RefObject<MapViewHandle | null>): (key: string | null) => void {
  useEffect(() => {
    let over: string | null = null
    function onOver(e: PointerEvent) {
      // A finger has no hover: it would leave the ring where it last pressed.
      if (e.pointerType === 'touch') return
      const row = e.target instanceof Element ? e.target.closest<HTMLElement>(ROW) : null
      const key = row?.dataset.key ?? null
      if (key === over) return
      over = key
      mapRef.current?.hotRow(key)
    }
    document.addEventListener('pointerover', onOver)
    return () => document.removeEventListener('pointerover', onOver)
  }, [mapRef])

  return useCallback((key: string | null) => {
    for (const row of document.querySelectorAll<HTMLElement>(`${ROW}[data-hot]`)) delete row.dataset.hot
    if (key === null) return
    for (const row of document.querySelectorAll<HTMLElement>(`${ROW}[data-key="${CSS.escape(key)}"]`)) row.dataset.hot = ''
  }, [])
}
