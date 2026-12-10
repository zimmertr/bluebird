import { describe, expect, it } from 'vitest'
import { scoreCells } from './forecastGridScore'
import { gridRaster } from './forecastGridRaster'
import { gridCell, gridRow, gridSpec, series } from '../../testSupport/fixtures'
import { HOUR_MS } from '../forecastWindow'
import { scoreCache } from '../score/windowScore'
import { resultsFeatureCollection } from '../resultFeatures'

// Four midday hours over the grid cell's point (46.5, -121.6) in July.
const NOON = Date.UTC(2026, 6, 15, 18)
const TIMES = [0, 1, 2, 3].map((h) => NOON + h * HOUR_MS)
const ONE = gridSpec()

// A cell under a deck from 6,000 to 9,000 ft, with the ground at `terrainFt`.
function cloudyCell(terrainFt: number, wind = 5) {
  return gridCell(
    ONE.cells[0],
    gridRow({
      elevation_ft: null,
      terrain_ft: terrainFt,
      series: series({
        temp_f: [55, 56, 57, 58],
        wind_mph: [wind, wind, wind, wind],
        precip_in: [0, 0, 0, 0],
        aqi: [20, 20, 20, 20],
        cloud_deck_ft: [6000, 6000, 6000, 6000],
        cloud_top_ft: [9000, 9000, 9000, 9000],
      }),
    }),
  )
}

describe('scoreCells', () => {
  // A cell names no destination, so its sky is judged at the ground's height
  // Open-Meteo resolved for it (record 0370): above the deck it is clear, in
  // the deck it is not.
  it('scores a cell at the ground height its forecast was read at', () => {
    const cache = scoreCache(null, TIMES, 4)
    const [above, inside] = scoreCells([cloudyCell(10_000), cloudyCell(7_000)], TIMES, 4, cache)
    expect(above.row.score).toBe(100)
    expect(inside.row.score).toBeLessThan(above.row.score!)
    expect(above.row.score_hours).toHaveLength(TIMES.length)
  })

  // A field fills in chunk by chunk and the ranking can switch back and forth;
  // a cell already scored on the same hours and trip is not scored again.
  it('scores a held cell once', () => {
    const cells = [cloudyCell(10_000, 35)]
    const cache = scoreCache(null, TIMES, 4)
    const first = scoreCells(cells, TIMES, 4, cache)
    const again = scoreCells(cells, TIMES, 4, scoreCache(cache, TIMES, 4))
    expect(again[0].row).toBe(first[0].row)
    expect(first[0].row.score).toBeLessThan(100)
  })

  // The field and the markers on it wear one ramp: a cell's colour is the
  // colour a marker with the same score wears, over the window and at an hour.
  it('paints a scored cell in the colour a marker with its score wears', () => {
    const [cell] = scoreCells([cloudyCell(7_000, 35)], TIMES, 4, scoreCache(null, TIMES, 4))
    for (const hour of [null, 2]) {
      const raster = gridRaster(ONE, [cell], 'snow_depth_avg_in', hour, 'blocks', true)!
      const marker = resultsFeatureCollection([cell.row], 'snow_depth_avg_in', true, hour, true).features[0].properties!.color
      const rgb = Array.from(raster.rgba.slice(0, 3)).map((v) => v.toString(16).padStart(2, '0')).join('')
      expect(`#${rgb}`).toBe(marker)
      expect(raster.rgba[3]).toBe(255)
    }
  })
})
