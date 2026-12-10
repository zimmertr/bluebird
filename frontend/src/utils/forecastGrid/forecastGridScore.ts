/**
 * The forecast grid under the score (PR 1048, task 10; record 0370): each
 * cell scored by the rule a destination is, so the field and the markers on
 * it wear one ramp.
 *
 * A cell holds everything the score reads: the weather, the cloud column, the
 * air quality and the ground's height Open-Meteo resolved for it
 * (`terrain_ft`), which is the height its sky is judged at, since a cell
 * names no destination. A marker is judged at its destination's height, so
 * over a summit the two can differ, as the wind and the temperature already
 * do. A cell a destination seeds (`seedCells`) is that destination's
 * forecast, and is judged at its height.
 */
import type { GridCell } from './forecastGridLattice'
import { type ScoreCache, scoreRows } from '../score/windowScore'

/**
 * The cells with each row scored on `times` for a trip of `tripHours`. The
 * cache is the grid's own: a cell already scored on the same hours and trip
 * comes back as the same row, so a field filling in chunk by chunk scores each
 * cell once.
 */
export function scoreCells(
  cells: readonly GridCell[],
  times: readonly number[],
  tripHours: number,
  cache: ScoreCache,
): GridCell[] {
  const rows = scoreRows(
    cells.map((c) => c.row),
    times,
    tripHours,
    cache,
  )
  return cells.map((c, i) => ({ ...c, row: rows[i] }))
}
