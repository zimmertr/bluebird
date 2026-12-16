import { describe, it, expect } from 'vitest'
import { parseCustomCsv, unreadLines } from './customDestinations'
import bulgerCsv from '../coordinate-lists/wa-bulger-list.csv?raw'

describe('parseCustomCsv', () => {
  it('names each destination by its coordinate pair', () => {
    expect(parseCustomCsv('46.8529,-121.7604')).toEqual([
      { name: '46.8529, -121.7604', latitude: 46.8529, longitude: -121.7604 },
    ])
  })

  it('parses multiple rows', () => {
    const out = parseCustomCsv('46.8529, -121.7604\n48.1122, -121.1139')
    expect(out.map((d) => d.name)).toEqual(['46.8529, -121.7604', '48.1122, -121.1139'])
  })

  it('normalizes the coordinate label (trailing zeros, whitespace)', () => {
    expect(parseCustomCsv('  46.85290 , -121.76040 ')[0].name).toBe('46.8529, -121.7604')
  })

  it('handles integer coordinates', () => {
    expect(parseCustomCsv('47,-120')[0].name).toBe('47, -120')
  })

  it('skips blank lines and "#" comments', () => {
    const out = parseCustomCsv('# header\n\n46.85, -121.76\n   \n# trailing')
    expect(out).toHaveLength(1)
  })

  it('drops malformed rows (missing or non-numeric fields)', () => {
    expect(parseCustomCsv('46.85\nfoo,bar\n46.85, -121.76')).toEqual([
      { name: '46.85, -121.76', latitude: 46.85, longitude: -121.76 },
    ])
  })

  // A field is a number whole or not at all: a number with letters in it,
  // or after it, reads as no row rather than as the number it starts with
  // (TJ, 2026-12-16).
  it('drops a row whose coordinate only starts with a number', () => {
    const csv = ['48.52521, -120.19asdf513,foobar', '48.5x,-120.1', '48.5,-120.1 W', '1e1,10', '48.,-.5']
    expect(parseCustomCsv(csv.join('\n'))).toEqual([{ name: '48, -0.5', latitude: 48, longitude: -0.5 }])
    expect(unreadLines(csv.join('\n'))).toEqual([true, true, true, true, false])
  })

  it('drops a row outside the valid coordinate range', () => {
    const csv = [
      '95.5,-121.1',
      '-90.01,0',
      '45,-221',
      '0,180.5',
      '9999,0',
      'Infinity,0',
      '46.85, -121.76',
    ].join('\n')
    expect(parseCustomCsv(csv)).toEqual([
      { name: '46.85, -121.76', latitude: 46.85, longitude: -121.76 },
    ])
  })

  it('keeps a row exactly on a coordinate bound', () => {
    expect(parseCustomCsv('90,180\n-90,-180').map((d) => [d.latitude, d.longitude])).toEqual([
      [90, 180],
      [-90, -180],
    ])
  })

  it('uses an optional third column as the name', () => {
    expect(parseCustomCsv('46.8529, -121.7604, Mount Rainier')[0]).toEqual({
      name: 'Mount Rainier',
      latitude: 46.8529,
      longitude: -121.7604,
    })
  })

  it('keeps commas inside the name', () => {
    expect(parseCustomCsv('46.85, -121.76, Camp Muir, WA')[0].name).toBe('Camp Muir, WA')
  })

  it('falls back to the coordinate pair when the name field is blank', () => {
    expect(parseCustomCsv('46.85, -121.76,   ')[0].name).toBe('46.85, -121.76')
  })

  // The "Custom (CSV)" destination type must accept a real, full-sized paste.
  // It reads `src/coordinate-lists/wa-bulger-list.csv` itself, so the test follows the
  // file a reader actually pastes rather than a hand-kept copy of a few rows.
  describe('Custom (CSV) with the example Bulger List', () => {
    const out = parseCustomCsv(bulgerCsv)

    it('reads all 100 peaks', () => {
      expect(out).toHaveLength(100)
    })

    // The results table numbers its rows itself, so a list number in the name
    // would read "1 23. Foobar Mountain".
    it('names each peak without a list number', () => {
      expect(out[0].name).toBe('Mount Rainier')
      expect(out.filter((d) => /^\d+\.\s/.test(d.name))).toEqual([])
    })
  })
})

// The coordinates box's gutter flags the lines the parse drops (record 0265),
// and the flag and the parse read one function, so each line the parse keeps
// or skips on purpose is unflagged and every other is flagged.
describe('unreadLines', () => {
  it('flags a line the parse drops, and no blank, comment or good line', () => {
    const csv = ['# header', '', '46.85, -121.76, Rainier', 'foo,bar', '   ', '46.85', '95.5,-121.1', '47,-120'].join('\n')
    expect(unreadLines(csv)).toEqual([false, false, false, true, false, true, true, false])
  })

  it('answers one line for a blank box', () => {
    expect(unreadLines('')).toEqual([false])
  })

  it('agrees with the parse on every line it keeps', () => {
    const csv = '46.85,-121.76\nnope\n48.11,-121.11,Glacier Peak\n'
    const kept = csv.split('\n').filter((_, i) => !unreadLines(csv)[i])
    expect(parseCustomCsv(kept.join('\n'))).toEqual(parseCustomCsv(csv))
    expect(unreadLines(csv).filter(Boolean)).toHaveLength(1)
  })

  it('flags no line of a preset list', () => {
    expect(unreadLines(bulgerCsv).some(Boolean)).toBe(false)
  })
})
