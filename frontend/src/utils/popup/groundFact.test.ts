import { describe, expect, it } from 'vitest'
import { SLOPE_BANDS } from '../slopeAngle'
import { SLOPE_FACT_CH, slopeFact } from './groundFact'

const read = (degrees: number, aspect: number | null) =>
  slopeFact({ kind: 'read', reading: { elevationM: 2000, degrees, aspect } })

describe('slopeFact', () => {
  it('says the slope in its band and the way it falls', () => {
    expect(read(33.1, 315)).toEqual({ kind: 'slope', swatch: SLOPE_BANDS[2].color, angle: '33°', toward: 'NW' })
  })

  // Each band holds its lower edge, so the whole degree under the angle names
  // the band the swatch is drawn in, and below 27 there is none.
  it('reads the degree under the angle, with no swatch below 27', () => {
    expect(read(26.9, 180)).toEqual({ kind: 'slope', swatch: null, angle: '26°', toward: 'S' })
    expect(read(27, 180)).toMatchObject({ swatch: SLOPE_BANDS[0].color })
  })

  // A lake reads flat: there is no way down to name (TJ, 2026-10-31).
  it('names no direction for ground with no fall', () => {
    expect(read(0, null)).toEqual({ kind: 'slope', swatch: null, angle: '0°', toward: null })
  })

  // The bar keeps the widest slope's room, its two-letter way down and the
  // swatch's two, so the slope lands on a held card without cutting.
  it('stands its bar as wide as the widest slope it can say', () => {
    const widest = read(89.9, 315)
    expect(widest).toMatchObject({ angle: '89°', toward: 'NW' })
    expect(SLOPE_FACT_CH).toBeGreaterThanOrEqual('89° NW'.length + 2)
  })

  it('stands a bar while it reads, and says nothing where there is no ground', () => {
    expect(slopeFact({ kind: 'pending' })).toEqual({ kind: 'pending', ch: SLOPE_FACT_CH })
    expect(slopeFact({ kind: 'none' })).toBeNull()
    expect(slopeFact(undefined)).toBeNull()
  })
})
