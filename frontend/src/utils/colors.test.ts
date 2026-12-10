import { describe, it, expect } from 'vitest'
import {
  ColoredFamily,
  METRIC_SCALE,
  VERDICT_RAMP,
  VERDICT_RAMP_REVERSED,
  cellInks,
  cellStyle,
  hexToRgb,
  hourlyScale,
  markerColor,
  rankedScale,
  scaleFor,
  SCORE_SCALE,
  BADGE_INK,
  colorOnScale,
  scoreBadgeInk,
} from './colors'
import { COLUMNS } from './tableColumns'
import { scaleTicks } from './legendRamp'
import { CLOUD_DECK_CEILING_FT } from './openMeteoAggregate'
import { LabelledScale } from './colors'
import { FAMILY_KEYS, RANKED_FAMILIES, RANKING_KEYS, familyOf } from '../metrics'
import { contrast, mixOver, relativeLuminance, round2 } from '../testSupport/contrast'
import { SNOW_RAMP } from './snowDepth'

/** What the map's strip prints under a scale, in order. */
const labelsOf = (scale: LabelledScale) => scaleTicks(scale).map((tick) => tick.label)

// Every column that carries a color: each colored family's own key list, which
// is where the color table gets them from too.
const COLORED_KEYS: string[] = (Object.keys(METRIC_SCALE) as ColoredFamily[]).flatMap(
  (family) => [...FAMILY_KEYS[family]],
)

// The two precipitation scales' boundaries, spelled once here because several
// tests below pin them: the window total (inches over the window) and the
// rainfall rate (inches per hour) are different quantities on different
// boundaries, and both ramps changed in #445.
const TOTAL_THRESHOLDS = [0.01, 0.1, 0.25, 0.5, 1]
const RATE_THRESHOLDS = [0.01, 0.1, 0.3, 0.5, 1]

// Snowfall's two, each ten times its precipitation twin by the 10:1
// snow-to-liquid rule of thumb (#678).
const SNOWFALL_TOTAL_THRESHOLDS = [0.1, 1, 2.5, 5, 10]
const SNOWFALL_RATE_THRESHOLDS = [0.1, 1, 3, 5, 10]

// The verdict ramp's anchors, lowest (green) to highest: the US EPA's six AQI
// categories, which precipitation, wind and air quality wear in this order and
// the cloud deck wears reversed (#510).
const GREEN = '#22c55e'
const YELLOW = '#eab308'
const ORANGE = '#f97316'
const RED = '#ef4444'
const PURPLE = '#a855f7'
const MAROON = '#991b1b'
// The temperature ramp's cold half (#445): the same purple the freezing level
// starts on, then sky and cyan. GREEN sits in its middle and ORANGE and RED
// above are its warm half.
const COLD_PURPLE = '#d8b4fe'
const SKY = '#38bdf8'
const CYAN = '#67e8f9'

describe('markerColor', () => {
  it('returns the first anchor at or below the first threshold', () => {
    expect(markerColor(0, 'precip_total_in')).toBe(GREEN)
    expect(markerColor(0.01, 'precip_total_in')).toBe(GREEN)
    // Values below the scale clamp to the first anchor rather than going out
    // of range — for temperature that is the cold purple, not green.
    expect(markerColor(-5, 'temp_avg_f')).toBe(COLD_PURPLE)
    expect(markerColor(30, 'temp_avg_f')).toBe(COLD_PURPLE)
  })

  it('hits each anchor exactly at its threshold boundary (AQI = EPA categories)', () => {
    // All six EPA bands: Good / Moderate / Sensitive / Unhealthy /
    // Very Unhealthy / Hazardous.
    expect(markerColor(50, 'aqi_avg')).toBe(GREEN)
    expect(markerColor(100, 'aqi_avg')).toBe(YELLOW)
    expect(markerColor(150, 'aqi_avg')).toBe(ORANGE)
    expect(markerColor(200, 'aqi_avg')).toBe(RED)
    expect(markerColor(300, 'aqi_avg')).toBe(PURPLE)
  })

  it('extrapolates to the final anchor one segment past the last threshold', () => {
    // precip thresholds [0.01, 0.10, 0.25, 0.50, 1.00]; last segment width is
    // 0.50, so 1.00 + 0.50 = 1.50 reaches maroon, and anything higher stays
    // clamped.
    expect(markerColor(1.0, 'precip_total_in')).toBe(PURPLE)
    expect(markerColor(1.5, 'precip_total_in')).toBe(MAROON)
    expect(markerColor(10, 'precip_total_in')).toBe(MAROON)
    // AQI extrapolates purple → maroon above 300 (full maroon by 400).
    expect(markerColor(400, 'aqi_avg')).toBe(MAROON)
    expect(markerColor(999, 'aqi_avg')).toBe(MAROON)
  })

  // The verdict ramp's six anchors on #445's boundaries (#510). The band past
  // 50 mph is where the old scale had stopped telling a 40 mph ridge from a
  // 60 mph one, and it is maroon now: the hues moved one step along the
  // boundaries, which did not move.
  it('keeps precipitation and wind on the verdict ramp, maroon past the top', () => {
    expect(markerColor(35, 'wind_avg_mph')).toBe(RED)
    expect(markerColor(50, 'wind_avg_mph')).toBe(PURPLE)
    // One last-band width (15 mph) past 50 is full maroon, then clamped.
    expect(markerColor(65, 'wind_avg_mph')).toBe(MAROON)
    expect(markerColor(100, 'wind_avg_mph')).toBe(MAROON)
    expect(markerColor(1.0, 'precip_max_in_hr')).toBe(PURPLE)
    expect(markerColor(1.5, 'precip_max_in_hr')).toBe(MAROON)
  })

  // The temperature ramp is cold-to-hot with green in the MIDDLE (#445): the
  // old scale painted 30°F green, which called the rain-to-snow band the best
  // condition on the map. Purple is cold, the same purple the freezing level
  // starts on; green is reached at 75 so 70 reads green (TJ, 2026-09-16); and
  // the warm half is the shared ramp's orange and red.
  it('reads temperature cold to hot, purple through green to red', () => {
    expect(markerColor(30, 'temp_avg_f')).toBe(COLD_PURPLE)
    expect(markerColor(45, 'temp_avg_f')).toBe(SKY)
    expect(markerColor(60, 'temp_avg_f')).toBe(CYAN)
    expect(markerColor(75, 'temp_avg_f')).toBe(GREEN)
    expect(markerColor(90, 'temp_avg_f')).toBe(ORANGE)
    expect(markerColor(105, 'temp_avg_f')).toBe(RED)
    expect(markerColor(130, 'temp_avg_f')).toBe(RED)
    // The cold end is never green: 32°F is deep in the purple-to-sky band.
    expect(markerColor(32, 'temp_avg_f')).not.toBe(GREEN)
  })

  it('interpolates between anchors for a mid-band value', () => {
    // Halfway between the green (0.01) and yellow (0.10) precip anchors, and
    // the blend is straight RGB: #22c55e and #eab308 meet at #86bc33.
    expect(markerColor(0.055, 'precip_total_in')).toBe('#86bc33')
  })
})

describe('cellStyle', () => {
  it('returns a translucent background and, in dark, solid text of the same hue', () => {
    // Green anchor #22c55e === rgb(34, 197, 94).
    expect(cellInks(0, METRIC_SCALE.precip)).toEqual({
      fill: 'rgba(34,197,94,0.2)',
      ink: { dark: 'rgb(34,197,94)', light: 'rgb(1,102,48)' },
    })
  })

  // The regression this signature exists to make impossible: the table used to
  // color every cell in the ranked group by the *ranked* value, so a row came
  // out one flat color and the detail columns' own numbers said nothing. Two
  // numbers on one scale must produce two colors.
  it('colors two different numbers on one scale differently', () => {
    const light = cellStyle(0.02, METRIC_SCALE.precip)
    const heavy = cellStyle(0.6, METRIC_SCALE.precip)

    expect(light.color).not.toBe(heavy.color)
  })
})

describe('scaleFor', () => {
  // Every column the table can color has to resolve to a scale, or the cell
  // silently falls back to the table's base color and the reader reads a
  // missing signal as a benign one. Derived from the ranking groups rather
  // than a list here, so a column added to a group is covered on arrival.
  it('resolves every column of every colored family', () => {
    const grouped = COLORED_KEYS

    expect(grouped.length).toBeGreaterThan(0)
    for (const key of grouped) {
      expect(scaleFor(key, false), `${key} has no scale`).not.toBeNull()
      expect(scaleFor(key, true), `${key} has no point-sample scale`).not.toBeNull()
    }
  })

  it('leaves the identity columns uncolored', () => {
    expect(scaleFor('name', false)).toBeNull()
    expect(scaleFor('elevation_ft', false)).toBeNull()
  })

  // The reason a second precipitation scale exists. Inches over a window and
  // inches per hour are different quantities, and 0.30 of one is drizzle where
  // 0.30 of the other is a downpour, so they cannot share a set of boundaries.
  it('scores the per-hour precipitation columns on rainfall intensity', () => {
    expect(scaleFor('precip_avg_in_hr', false)?.thresholds).toEqual(RATE_THRESHOLDS)
    expect(scaleFor('precip_min_in_hr', false)?.thresholds).toEqual(RATE_THRESHOLDS)
    expect(scaleFor('precip_max_in_hr', false)?.thresholds).toEqual(RATE_THRESHOLDS)
    // The window total keeps its own, which is what the map legend advertises.
    expect(scaleFor('precip_total_in', false)?.thresholds).toEqual(TOTAL_THRESHOLDS)
  })

  // The 0.10 / 0.30 / 0.50 boundaries are the National Weather Service's, so a
  // reader can look up what a boundary means; the maroon top past 1.00 in/hr
  // is this app's own (#445, on the verdict ramp since #510). A split of the light class at 0.05 was built
  // and reverted (TJ, 2026-09-16, deferring to the NWS). The pinning is the
  // point: these are a judgement about weather, like the ramps above, and
  // moving one should be a deliberate edit rather than a side effect.
  it('gives the rate scale the same hues and band count as the total scale', () => {
    const rate = scaleFor('precip_avg_in_hr', false)

    expect(rate?.colors).toEqual(VERDICT_RAMP)
    expect(rate?.colors).toEqual(METRIC_SCALE.precip.colors)
    expect(rate?.thresholds).toHaveLength(rate!.colors.length - 1)
  })

  // A point sample covers one hourly stamp, so "per hour" and "over the
  // window" are the same number, the table collapses them into one column, and
  // the marker beside the row is colored by the window total. Reading the cell
  // on the rate scale there would color a cell one thing and its own marker
  // another over an identical value.
  it('reads a point sample on the window-total scale', () => {
    expect(scaleFor('precip_avg_in_hr', true)).toBe(METRIC_SCALE.precip)
    expect(scaleFor('precip_min_in_hr', true)).toBe(METRIC_SCALE.precip)
    expect(scaleFor('precip_max_in_hr', true)).toBe(METRIC_SCALE.precip)
  })

  // Snowfall is reduced the way precipitation is, so it carries the same two
  // scales for the same reason: an inch over three days is a dusting and an
  // inch an hour is a storm (#678).
  it('scores the per-hour snowfall columns on their own rate scale', () => {
    for (const key of ['snowfall_avg_in_hr', 'snowfall_min_in_hr', 'snowfall_max_in_hr']) {
      const rate = scaleFor(key, false)
      expect(rate?.thresholds).toEqual(SNOWFALL_RATE_THRESHOLDS)
      expect(rate?.colors).toEqual(METRIC_SCALE.snowfall.colors)
      // One hour of a point sample is the window, as precipitation's is.
      expect(scaleFor(key, true)).toBe(METRIC_SCALE.snowfall)
    }
    expect(scaleFor('snowfall_total_in', false)).toBe(METRIC_SCALE.snowfall)
  })

  it('leaves the other metrics on one scale per family either way', () => {
    for (const key of ['wind_min_mph', 'wind_max_mph', 'wind_avg_mph']) {
      expect(scaleFor(key, false)).toBe(METRIC_SCALE.wind)
      expect(scaleFor(key, true)).toBe(METRIC_SCALE.wind)
    }
    for (const key of ['temp_min_f', 'temp_max_f', 'temp_avg_f']) {
      expect(scaleFor(key, false)).toBe(METRIC_SCALE.temp)
    }
    for (const key of ['aqi_avg', 'aqi_min', 'aqi_max']) {
      expect(scaleFor(key, false)).toBe(METRIC_SCALE.aqi)
    }
  })

  // The groups above are strings; COLUMNS is what the table actually renders.
  // A column renamed on one side and not the other would leave a real cell
  // resolving to null while every assertion here still passed.
  it('names only columns the table has', () => {
    const columns = new Set<string>(COLUMNS.map((c) => c.key as string))

    for (const family of RANKED_FAMILIES) {
      for (const key of FAMILY_KEYS[family]) {
        expect(columns.has(key), `${key} is rankable but not in COLUMNS`).toBe(true)
      }
    }
  })
})

describe('METRIC_SCALE', () => {
  // All five families. The freezing level joined on 2026-09-14, reversing
  // #295, so an absence here is now a missing scale rather than a decision.
  it('exposes every metric family', () => {
    expect(Object.keys(METRIC_SCALE).sort()).toEqual([
      'aqi',
      'cloud_deck',
      'freeze',
      'precip',
      'snow_depth',
      'snowfall',
      'temp',
      'wind',
    ])
  })

  // Snow depth wears the snow layer's own colours at its own band edges, so a
  // marker stands on the layer in the colour of the ground under it and one
  // legend row keys both (#849).
  it('bands snow depth on the snow layer\'s edges, in the layer\'s colours', () => {
    expect(METRIC_SCALE.snow_depth.thresholds).toEqual(SNOW_RAMP.map((b) => b.from))
    expect(METRIC_SCALE.snow_depth.colors.slice(0, -1)).toEqual(SNOW_RAMP.map((b) => b.color))
    const { colors } = METRIC_SCALE.snow_depth
    expect(colors[colors.length - 1]).toBe(SNOW_RAMP[SNOW_RAMP.length - 1].color)
    expect(scaleFor('snow_depth_min_in', false)).toBe(METRIC_SCALE.snow_depth)
  })

  // NOAA's middle bands are too dark to be their own text on the dark panel,
  // so the scale carries a lighter ink of each hue for it. Measured
  // 2026-11-12 on slate-800 under each band's 20% tint.
  it('prints every snow depth band\'s number at 4.5:1 or better in the dark theme', () => {
    const SLATE_800 = '#1d293d'
    const { colors, darkInk } = METRIC_SCALE.snow_depth
    expect(darkInk).toHaveLength(colors.length)
    const ratios = colors.map((band, i) => round2(contrast(darkInk![i], mixOver(band, SLATE_800, 0.2))))
    expect(ratios).toEqual([5.39, 5.4, 5.33, 5.36, 5.3, 5.36, 5.3, 5.28, 5.24, 5.31, 5.26, 5.26])
    for (const r of ratios) expect(r).toBeGreaterThanOrEqual(4.5)
    // At a band's bottom the cell reads that band's ink exactly: 20 in is the
    // fifth band, NOAA's #3c3fc2, printed in #9d9ee1 and #3a3cba.
    expect(cellInks(20, METRIC_SCALE.snow_depth)).toEqual({
      fill: 'rgba(60,63,194,0.2)',
      ink: { dark: 'rgb(157,158,225)', light: 'rgb(58,60,186)' },
    })
  })

  it('leaves every other scale\'s dark ink the band itself', () => {
    for (const [family, scale] of Object.entries(METRIC_SCALE)) {
      if (family !== 'snow_depth') expect(scale.darkInk, family).toBeUndefined()
    }
  })

  it('keeps thresholds strictly ascending with labels and colors aligned', () => {
    for (const cfg of Object.values(METRIC_SCALE)) {
      for (let i = 1; i < cfg.thresholds.length; i++) {
        expect(cfg.thresholds[i - 1]).toBeLessThan(cfg.thresholds[i])
      }
      // One band per color; boundaries sit between adjacent colors, and the
      // legend prints every other boundary (#454), which on six bands is the
      // bottom, the middle and the top. Snow depth's legend is the snow
      // layer's own strip and ticks (#849), so its scale's ticks are unused.
      if (cfg !== METRIC_SCALE.snow_depth) expect(scaleTicks(cfg)).toHaveLength(3)
      expect(cfg.thresholds).toHaveLength(cfg.colors.length - 1)
    }
  })

  // Six bands on every scale, which is the count `scaleTicks` reads the map
  // legend's three tick positions off. A seventh anywhere moves those, so this
  // fails first. Snow depth is the exception: it wears the snow layer's eleven
  // colours, the last repeated to hold the top band, and its legend row is the
  // layer's own strip (#849).
  it('gives every scale six bands, snow depth the snow layer\'s', () => {
    for (const [family, cfg] of Object.entries(METRIC_SCALE)) {
      expect(cfg.colors, family).toHaveLength(family === 'snow_depth' ? SNOW_RAMP.length + 1 : 6)
    }
    expect(METRIC_SCALE.aqi.thresholds).toEqual([50, 100, 150, 200, 300])
    // The one scale with no unit at all, so the map legend labels it with the
    // bare noun where every other scale reads `Temperature (°F)`.
    expect(METRIC_SCALE.aqi.unit).toBe('')
  })

  it('pins every ramp to the boundaries it was tuned to', () => {
    // Only the AQI row was spelled out above, so moving a weather threshold
    // passed the whole suite. These are the switching points behind every
    // marker color on the map; they are a judgement about conditions, not an
    // implementation detail, so a change should be a deliberate edit here.
    expect(METRIC_SCALE.precip.thresholds).toEqual(TOTAL_THRESHOLDS)
    expect(METRIC_SCALE.wind.thresholds).toEqual([5, 15, 25, 35, 50])
    expect(METRIC_SCALE.temp.thresholds).toEqual([30, 45, 60, 75, 90])
    expect(METRIC_SCALE.freeze.thresholds).toEqual([4000, 8000, 12000, 16000, 20000])
  })

  // Precipitation and wind wear the AQI scale's own six, so purple and maroon
  // say what the EPA's Very Unhealthy and Hazardous say wherever a reader meets
  // them (#510).
  it('puts precipitation and wind on the six the AQI scale wears', () => {
    expect(METRIC_SCALE.precip.colors).toEqual([GREEN, YELLOW, ORANGE, RED, PURPLE, MAROON])
    expect(METRIC_SCALE.wind.colors).toEqual(METRIC_SCALE.precip.colors)
    expect(METRIC_SCALE.aqi.colors).toEqual(METRIC_SCALE.precip.colors)
  })

  // What the map's strip prints under each of the three scales #445 moved, and
  // under the rate scale playback swaps in. The numbers are derived from the
  // thresholds rather than written beside them (#454), so these fix the
  // FORMATTING — how many decimals, where the separators go, which tick wears
  // the unit — and the boundaries are checked against the ramp below.
  it('prints the moved scales as the boundaries they switch on', () => {
    expect(labelsOf(METRIC_SCALE.temp)).toEqual(['30', '60', '90'])
    expect(labelsOf(METRIC_SCALE.wind)).toEqual(['5', '25', '50'])
    expect(labelsOf(METRIC_SCALE.precip)).toEqual(['0.01', '0.25', '1.00'])
    expect(labelsOf(hourlyScale('precip_total_in')!)).toEqual(['0.01', '0.30', '1.00'])
  })

  it('advertises the same boundaries in the legend that it switches on', () => {
    // The strip's numbers ARE the thresholds, formatted — so this reads them
    // back out and checks they still say what the ramp switches on. It was a
    // drift check over hand-written captions until #454 derived them; it stays
    // because the formatting could still round a boundary into a different
    // number. Every scale a column wears at rest, and every one playback
    // swaps in, which is where the two rate scales come from.
    const scales = new Set([...Object.values(METRIC_SCALE), ...RANKING_KEYS.map((key) => hourlyScale(key)!)])
    for (const cfg of scales) {
      // Snow depth's legend ticks are the snow layer's (#849).
      if (cfg === METRIC_SCALE.snow_depth) continue
      // Thousands separators come out first: the freezing level groups its
      // digits the way every other number this app prints does, and "4,000"
      // would otherwise read back as two boundaries.
      const advertised = labelsOf(cfg).map((label) =>
        Number(label.replace(/,/g, '').match(/\d+(?:\.\d+)?/)?.[0]),
      )
      expect(advertised).toEqual([cfg.thresholds[0], cfg.thresholds[2], cfg.thresholds[4]])
    }
  })
})

describe('rankedScale', () => {
  // Markers and the metric legend read the ranked value on this scale (#291).
  it('resolves every rankable key, since every family carries a scale', () => {
    for (const key of RANKING_KEYS) {
      const scale = rankedScale(key)
      expect(scale, `${key} has no ranked scale`).not.toBeNull()
      expect(scaleTicks(scale!).length).toBeGreaterThan(0)
    }
  })

  // Playback colors a marker by one hour's own number. A freezing level is the
  // same quantity by the hour as it is over a window — a height, not a rate —
  // so its hourly scale is its own, unlike precipitation's.
  it('reads a freezing-level ranking on one scale at rest and in playback', () => {
    for (const key of FAMILY_KEYS.freeze) {
      expect(rankedScale(key)).toBe(METRIC_SCALE.freeze)
      expect(hourlyScale(key)).toBe(METRIC_SCALE.freeze)
      expect(markerColor(9000, key)).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  // Rank by a rate and everything colored by it must read in/hr: the ranked
  // value IS a rate, so the window-total boundaries would say drizzle where
  // the number means downpour.
  it('reads the rate rankings on the rainfall-rate scale', () => {
    for (const key of ['precip_avg_in_hr', 'precip_min_in_hr', 'precip_max_in_hr'] as const) {
      expect(rankedScale(key)!.thresholds).toEqual(RATE_THRESHOLDS)
    }
    expect(rankedScale('precip_total_in')!.thresholds).toEqual(TOTAL_THRESHOLDS)
  })

  it('shares one family scale across a family’s aggregates', () => {
    expect(rankedScale('wind_min_mph')).toBe(rankedScale('wind_max_mph'))
    expect(rankedScale('temp_min_f')).toBe(rankedScale('temp_avg_f'))
    expect(rankedScale('aqi_max')).toBe(rankedScale('aqi_avg'))
  })

  it('is the scale markerColor actually interpolates on', () => {
    // 0.3 in/hr sits at the rate scale's third boundary (orange) and inside
    // the window scale's fourth band: same number, different quantity, and
    // the marker must read it as the ranked one.
    expect(markerColor(0.3, 'precip_max_in_hr')).toBe(ORANGE)
    expect(markerColor(0.3, 'precip_total_in')).not.toBe(ORANGE)
  })
})

describe('hourlyScale', () => {
  // Map playback (#121) colors a marker by one hour of the report rather than
  // by the window the ranking used. Three metrics do not care — they rank by an
  // average of the same quantity the hourly series holds — and precipitation
  // does, because its ranked value is a total and its hourly value is a rate.

  it('leaves the keys whose hourly value is the ranked quantity alone', () => {
    for (const key of [
      'wind_min_mph',
      'wind_avg_mph',
      'wind_max_mph',
      'temp_min_f',
      'temp_avg_f',
      'temp_max_f',
      'aqi_avg',
      'aqi_min',
      'aqi_max',
    ] as const) {
      expect(hourlyScale(key)!.thresholds).toEqual(
        METRIC_SCALE[familyOf(key) as ColoredFamily].thresholds,
      )
    }
    // The rate rankings already read an hourly quantity too, on their own
    // scale — one hour of a peak is that hour's rate.
    for (const key of ['precip_avg_in_hr', 'precip_min_in_hr', 'precip_max_in_hr'] as const) {
      expect(hourlyScale(key)!.thresholds).toEqual(RATE_THRESHOLDS)
    }
  })

  it('moves the window total off its scale onto the rainfall-rate one', () => {
    const rate = hourlyScale('precip_total_in')!
    expect(rate.thresholds).not.toEqual(METRIC_SCALE.precip.thresholds)
    // The National Weather Service's own intensity classes at 0.10, 0.30 and
    // 0.50, borrowed rather than invented so a reader can look them up, with
    // the app's own maroon top past 1.00 (#445, #510).
    expect(rate.thresholds).toEqual(RATE_THRESHOLDS)
  })

  it('captions the rate scale in its own unit', () => {
    // The legend shows one scale or the other with nothing beside it to
    // compare against, so the unit is the only thing saying which reading it
    // is on. It rides the section's LABEL, which is where every other surface
    // in the app puts a unit too.
    expect(hourlyScale('precip_total_in')!.unit).toBe('in/hr')
    expect(METRIC_SCALE.precip.unit).toBe('in')
  })

  // Snowfall's window total is precipitation's case over again (#678): the
  // playback hour is a rate, so it leaves the total's scale for the rate one.
  it('moves the snowfall total onto the snowfall rate scale', () => {
    const rate = hourlyScale('snowfall_total_in')!
    expect(rate.thresholds).toEqual(SNOWFALL_RATE_THRESHOLDS)
    expect(rate.unit).toBe('in/hr')
    expect(METRIC_SCALE.snowfall.unit).toBe('in')
    for (const key of ['snowfall_avg_in_hr', 'snowfall_min_in_hr', 'snowfall_max_in_hr'] as const) {
      expect(hourlyScale(key)).toBe(rate)
    }
  })

})

describe('the verdict ramp', () => {
  // The rule (#510, TJ 2026-10-07): a family with an obvious good end and bad
  // end wears the verdict ramp, or its reverse when high is good. The
  // exceptions are spelled here so that adding one is a deliberate edit with
  // its reason on the family's entry in colors.ts and a decision record beside
  // it, and so that an exception which quietly moved onto the ramp fails too.
  const EXCEPTIONS: ColoredFamily[] = ['temp', 'freeze', 'snowfall', 'snow_depth']

  it('colours every family on it, or names the family as an exception', () => {
    for (const family of Object.keys(METRIC_SCALE) as ColoredFamily[]) {
      const colors = METRIC_SCALE[family].colors
      if (EXCEPTIONS.includes(family)) {
        expect(colors, `${family} is listed as an exception`).not.toEqual(VERDICT_RAMP)
        expect(colors, `${family} is listed as an exception`).not.toEqual(VERDICT_RAMP_REVERSED)
      } else {
        expect([VERDICT_RAMP, VERDICT_RAMP_REVERSED], `${family} is off the ramp`).toContainEqual(
          colors,
        )
      }
    }
  })

  // The ramp IS the US EPA's representation of its six AQI categories, so the
  // AQI scale is where it comes from, and its boundaries are the EPA's.
  it('is the AQI scale, on the EPA categories as they stand', () => {
    expect(VERDICT_RAMP).toEqual([GREEN, YELLOW, ORANGE, RED, PURPLE, MAROON])
    expect(METRIC_SCALE.aqi.colors).toEqual(VERDICT_RAMP)
    expect(METRIC_SCALE.aqi.thresholds).toEqual([50, 100, 150, 200, 300])
    expect(VERDICT_RAMP_REVERSED).toEqual([...VERDICT_RAMP].reverse())
  })

  // Measured 2026-10-07 and pinned the way the freezing level's table below
  // is: recomputed from the constants, so a shade that moves fails here and
  // forces a re-measurement. Same three readings, same surfaces.
  //
  // What clears what, honestly: yellow alone clears 4.5:1 as cell text. Green,
  // orange, red and purple miss it, as they did on #445, and maroon misses it
  // badly at 1.70; its legend swatch misses even the 3:1 a non-text mark owes
  // (1.4.11). All of that is the AQI scale's state since #445, which has worn
  // these six since then; #510 carries it to the top band of four scales
  // rather than one. So this table asserts what the numbers are and no floor
  // they do not clear. Maroon is the one band the white marker ring separates
  // well, at 8.31.
  const SLATE_800 = '#1d293d'
  const MEASURED = [
    { color: '#22c55e', cellText: 4.46, markerRing: 2.28, legendSwatch: 6.41 },
    { color: '#eab308', cellText: 5.07, markerRing: 1.92, legendSwatch: 7.62 },
    { color: '#f97316', cellText: 3.94, markerRing: 2.8, legendSwatch: 5.21 },
    { color: '#ef4444', cellText: 3.23, markerRing: 3.76, legendSwatch: 3.88 },
    { color: '#a855f7', cellText: 2.94, markerRing: 3.96, legendSwatch: 3.69 },
    { color: '#991b1b', cellText: 1.7, markerRing: 8.31, legendSwatch: 1.76 },
  ]

  it('still measures what the comment above says it measures', () => {
    expect(MEASURED.map((m) => m.color)).toEqual(VERDICT_RAMP)
    for (const m of MEASURED) {
      const tinted = mixOver(m.color, SLATE_800, 0.2)
      expect(round2(contrast(m.color, tinted)), `${m.color} cell text`).toBe(m.cellText)
      expect(round2(contrast(m.color, '#ffffff')), `${m.color} marker ring`).toBe(m.markerRing)
      expect(round2(contrast(m.color, SLATE_800)), `${m.color} legend swatch`).toBe(m.legendSwatch)
    }
  })
})

describe('the freezing-level ramp', () => {
  // What the map's strip prints, which is the one scale whose numbers need
  // grouping: 20000 unseparated would be the only four- and five-digit figures
  // in the app not formatted the way the table formats them.
  it('prints each boundary at the height it switches on', () => {
    expect(labelsOf(METRIC_SCALE.freeze)).toEqual(['4,000', '12,000', '20,000'])
  })

  // The ramp is read by hue, not by lightness, and that is the price of the
  // contrast floor below rather than a choice: the darkest purple that clears
  // 4.5:1 as cell text is lighter than the indigo and sky steps that follow it,
  // so no ordering of these six hues is both conformant and monotone. What is
  // still true, and is what this pins, is that the top band is the lightest
  // thing on the ramp and that no two bands land on one lightness.
  it('tops out at the lightest band, with no two bands alike', () => {
    const steps = METRIC_SCALE.freeze.colors.map(relativeLuminance)
    expect(Math.max(...steps)).toBe(steps[steps.length - 1])
    expect(new Set(steps.map(round2)).size).toBe(steps.length)
  })

  it('hits each anchor exactly at its threshold boundary', () => {
    const [b0, b1, b2, b3, b4, b5] = METRIC_SCALE.freeze.colors
    expect(markerColor(0, 'freeze_min_ft')).toBe(b0)
    expect(markerColor(4000, 'freeze_min_ft')).toBe(b0)
    expect(markerColor(8000, 'freeze_min_ft')).toBe(b1)
    expect(markerColor(12000, 'freeze_min_ft')).toBe(b2)
    expect(markerColor(16000, 'freeze_min_ft')).toBe(b3)
    expect(markerColor(20000, 'freeze_min_ft')).toBe(b4)
    // One more band of extrapolation past the last threshold, then clamped.
    expect(markerColor(24000, 'freeze_min_ft')).toBe(b5)
    expect(markerColor(90000, 'freeze_min_ft')).toBe(b5)
  })

  // Measured 2026-09-14, and pinned the way the accent fill is pinned in
  // styles.test.ts: the numbers are recomputed from the constants below, so a
  // shade that moves fails here and forces a re-measurement rather than
  // inheriting a claim that has quietly gone stale.
  //
  // Three readings, because a band is drawn in three places:
  //  - `cellText` is what `cellStyle` produces in the results table — the hue
  //    at full strength over the same hue at 20% on the slate-800 panel.
  //  - `markerRing` is the marker fill against the 2px white stroke every
  //    marker wears, which is what separates a marker from the basemap: the
  //    basemap itself is not a fixed colour, the ring is.
  //  - `legendSwatch` is the 10px dot on the legend's slate-800/95 box.
  //
  // Every step clears 4.5:1 as cell text, which is what the 300/400 shades buy
  // and is the whole reason the ramp is not darker (TJ chose this over changing
  // `cellStyle`, 2026-09-14). The first draft used 600/800 steps and measured
  // 1.58 to 2.34 in this column.
  //
  // The ring reading is low at the pale end by construction and is not a
  // failure: a marker is a filled circle inside a 2px WHITE stroke, so the ring
  // is what separates it from the basemap, and a pale fill inside a white ring
  // is legible against the map rather than against the ring. The bands are
  // named on the legend, which is the surface that has to carry contrast, and
  // it clears 4.5:1 at every step.
  const SLATE_800 = '#1d293d'
  const MEASURED = [
    { color: '#d8b4fe', cellText: 5.24, markerRing: 1.77, legendSwatch: 8.27 },
    { color: '#c4b5fd', cellText: 5.09, markerRing: 1.85, legendSwatch: 7.92 },
    { color: '#a5b4fc', cellText: 4.79, markerRing: 1.99, legendSwatch: 7.33 },
    { color: '#93c5fd', cellText: 5.16, markerRing: 1.80, legendSwatch: 8.11 },
    { color: '#38bdf8', cellText: 4.57, markerRing: 2.14, legendSwatch: 6.82 },
    { color: '#67e8f9', cellText: 6.02, markerRing: 1.45, legendSwatch: 10.08 },
  ]

  it('still measures what the comment above says it measures', () => {
    expect(MEASURED.map((m) => m.color)).toEqual(METRIC_SCALE.freeze.colors)
    for (const m of MEASURED) {
      const tinted = mixOver(m.color, SLATE_800, 0.2)
      expect(round2(contrast(m.color, tinted)), `${m.color} cell text`).toBe(m.cellText)
      expect(round2(contrast(m.color, '#ffffff')), `${m.color} marker ring`).toBe(m.markerRing)
      expect(round2(contrast(m.color, SLATE_800)), `${m.color} legend swatch`).toBe(m.legendSwatch)
    }
  })

  // The one contrast claim this ramp can make on its own terms. Every band is
  // separated from the band beside it — the pale end by the white ring, the
  // dark end by the legend's own surface — so no step disappears in the place
  // it is drawn.
  it('clears 4.5:1 for the number printed in a shaded cell, at every band', () => {
    for (const m of MEASURED) {
      expect(m.cellText, `${m.color} cell text`).toBeGreaterThanOrEqual(4.5)
    }
  })

  // The one contrast claim the swatches owe: the legend is where a band is
  // named, so a reader who cannot tell two bands apart on the map can still
  // read which is which there.
  it('keeps every legend swatch well clear of the box it sits on', () => {
    for (const m of MEASURED) {
      expect(m.legendSwatch, `${m.color} swatch`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('the temperature ramp', () => {
  // Measured 2026-09-16 and pinned the way the freezing level's table above is:
  // recomputed from the constants, so a shade that moves fails here and forces
  // a re-measurement. Same three readings, same surfaces.
  //
  // The cold half is drawn from the 300/400 shades so it clears 4.5:1 as cell
  // text, which is the reason it is not a deeper blue. The green and the warm
  // half are the verdict ramp's own, and green, orange and red miss 4.5:1 in a
  // cell (4.46, 3.94, 3.23) on every scale that carries them — a pre-existing
  // state recorded on #445 rather than one this ramp introduced, and the price
  // of one green and one red meaning one thing across the table.
  // The floor this table holds is therefore the LEGEND's: every swatch clears
  // 4.5:1 on the box it sits on, except red at 3.88, which also predates this
  // ramp and holds the 3:1 a non-text mark owes (1.4.11).
  const SLATE_800 = '#1d293d'
  const MEASURED = [
    { color: '#d8b4fe', cellText: 5.24, markerRing: 1.77, legendSwatch: 8.27 },
    { color: '#38bdf8', cellText: 4.57, markerRing: 2.14, legendSwatch: 6.82 },
    { color: '#67e8f9', cellText: 6.02, markerRing: 1.45, legendSwatch: 10.08 },
    { color: '#22c55e', cellText: 4.46, markerRing: 2.28, legendSwatch: 6.41 },
    { color: '#f97316', cellText: 3.94, markerRing: 2.8, legendSwatch: 5.21 },
    { color: '#ef4444', cellText: 3.23, markerRing: 3.76, legendSwatch: 3.88 },
  ]

  it('still measures what the comment above says it measures', () => {
    expect(MEASURED.map((m) => m.color)).toEqual(METRIC_SCALE.temp.colors)
    for (const m of MEASURED) {
      const tinted = mixOver(m.color, SLATE_800, 0.2)
      expect(round2(contrast(m.color, tinted)), `${m.color} cell text`).toBe(m.cellText)
      expect(round2(contrast(m.color, '#ffffff')), `${m.color} marker ring`).toBe(m.markerRing)
      expect(round2(contrast(m.color, SLATE_800)), `${m.color} legend swatch`).toBe(m.legendSwatch)
    }
  })

  // The cold half is the half this ramp chose, and it clears the cell floor.
  it('clears 4.5:1 for the number printed in a cold cell', () => {
    for (const m of MEASURED.slice(0, 3)) {
      expect(m.cellText, `${m.color} cell text`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps every legend swatch clear of the box it sits on', () => {
    for (const m of MEASURED) {
      expect(m.legendSwatch, `${m.color} swatch`).toBeGreaterThanOrEqual(3)
    }
  })

  // The cold half shares no hue with the verdict ramp, so cold can never be
  // mistaken for its good end; the green is the verdict ramp's green, in the
  // middle; and the warm half is the verdict ramp's orange and red, so hot
  // reads as a bad end the way it does on every verdict scale.
  it('borrows the verdict ramp for its green and warm half and none of it for the cold half', () => {
    expect(METRIC_SCALE.temp.colors[3]).toBe(VERDICT_RAMP[0])
    expect(METRIC_SCALE.temp.colors.slice(4)).toEqual(VERDICT_RAMP.slice(2, 4))
    for (const cold of METRIC_SCALE.temp.colors.slice(0, 3)) {
      expect(VERDICT_RAMP).not.toContain(cold)
    }
    // Purple is cold on both scales that encode a quantity rather than a verdict.
    expect(METRIC_SCALE.temp.colors[0]).toBe(METRIC_SCALE.freeze.colors[0])
  })
})

describe('the snowfall ramp', () => {
  // One family of blues seen from the other end: the freezing level runs
  // purple at the bottom to cyan at the top, and this runs cyan at the bottom
  // to purple at the top. Both encode a quantity rather than a verdict, which
  // is why neither has a red end, and sharing the six shades is what makes
  // them read as one system (TJ, 2026-09-22, for the snow depth column these
  // shades were drawn for; snowfall took them over in #678).
  it('is the freezing level\'s six shades, the other way round', () => {
    expect(METRIC_SCALE.snowfall.colors).toEqual([...METRIC_SCALE.freeze.colors].reverse())
  })

  // Precipitation's window boundaries times ten, by the 10:1 snow-to-liquid
  // rule of thumb, so the strip's three numbers are a dusting, a few inches
  // and ten inches over the window.
  it('bands on ten times precipitation\'s window boundaries', () => {
    expect(METRIC_SCALE.snowfall.thresholds).toEqual(SNOWFALL_TOTAL_THRESHOLDS)
    expect(METRIC_SCALE.snowfall.thresholds).toEqual(
      METRIC_SCALE.precip.thresholds.map((t) => Math.round(t * 1000) / 100),
    )
    expect(labelsOf(METRIC_SCALE.snowfall)).toEqual(['0.1', '2.5', '10.0'])
    expect(METRIC_SCALE.snowfall.unit).toBe('in')
  })

  it('hits each anchor exactly at its threshold boundary', () => {
    const [b0, b1, b2, b3, b4, b5] = METRIC_SCALE.snowfall.colors
    // No new snow and everything at or below the first boundary.
    expect(markerColor(0, 'snowfall_total_in')).toBe(b0)
    expect(markerColor(0.1, 'snowfall_total_in')).toBe(b0)
    expect(markerColor(1, 'snowfall_total_in')).toBe(b1)
    expect(markerColor(2.5, 'snowfall_total_in')).toBe(b2)
    expect(markerColor(5, 'snowfall_total_in')).toBe(b3)
    expect(markerColor(10, 'snowfall_total_in')).toBe(b4)
    // One more band of extrapolation past the last threshold, then clamped.
    expect(markerColor(15, 'snowfall_total_in')).toBe(b5)
    expect(markerColor(40, 'snowfall_total_in')).toBe(b5)
  })

  // Measured 2026-09-22, for the snow depth column these shades were drawn
  // for, and pinned the way the freezing level's table is: recomputed from the
  // constants, so a shade that moves fails here and forces a re-measurement.
  // Same three surfaces, and the same numbers in reverse, because these are
  // the same six shades. Snowfall (#678) prints on the same cells, rings and
  // swatches, so the numbers carry over unchanged.
  const SLATE_800 = '#1d293d'
  const MEASURED = [
    { color: '#67e8f9', cellText: 6.02, markerRing: 1.45, legendSwatch: 10.08 },
    { color: '#38bdf8', cellText: 4.57, markerRing: 2.14, legendSwatch: 6.82 },
    { color: '#93c5fd', cellText: 5.16, markerRing: 1.80, legendSwatch: 8.11 },
    { color: '#a5b4fc', cellText: 4.79, markerRing: 1.99, legendSwatch: 7.33 },
    { color: '#c4b5fd', cellText: 5.09, markerRing: 1.85, legendSwatch: 7.92 },
    { color: '#d8b4fe', cellText: 5.24, markerRing: 1.77, legendSwatch: 8.27 },
  ]

  it('still measures what the comment above says it measures', () => {
    expect(MEASURED.map((m) => m.color)).toEqual(METRIC_SCALE.snowfall.colors)
    for (const m of MEASURED) {
      const tinted = mixOver(m.color, SLATE_800, 0.2)
      expect(round2(contrast(m.color, tinted)), `${m.color} cell text`).toBe(m.cellText)
      expect(round2(contrast(m.color, '#ffffff')), `${m.color} marker ring`).toBe(m.markerRing)
      expect(round2(contrast(m.color, SLATE_800)), `${m.color} legend swatch`).toBe(m.legendSwatch)
    }
  })

  it('clears 4.5:1 for the number printed in a shaded cell, at every band', () => {
    for (const m of MEASURED) {
      expect(m.cellText, `${m.color} cell text`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps every legend swatch well clear of the box it sits on', () => {
    for (const m of MEASURED) {
      expect(m.legendSwatch, `${m.color} swatch`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('the light theme\'s cell ink (#706)', () => {
  // On the light panel a cell keeps the band at 20% for its tint and prints
  // its number in the band's own hue at Tailwind v4's 800 step, interpolated
  // between bands the way the band is. Measured 2026-10-15 on the light
  // panel's #eef2f9 under each band's tint, recomputed here from the
  // constants so a shade that moves forces a re-measurement. The 700 steps
  // were measured first, at 3.8 to 5.0:1, which is why it is the 800s.
  const LIGHT_PANEL = '#eef2f9'
  const MEASURED: Record<string, readonly number[]> = {
    precip: [5.45, 5.42, 5.44, 5.78, 6.27, 6.27],
    wind: [5.45, 5.42, 5.44, 5.78, 6.27, 6.27],
    aqi: [5.45, 5.42, 5.44, 5.78, 6.27, 6.27],
    cloud_deck: [6.27, 6.27, 5.78, 5.44, 5.42, 5.45],
    temp: [7.26, 5.83, 6.05, 5.45, 5.44, 5.78],
    freeze: [7.26, 7.45, 8.06, 7.18, 5.83, 6.05],
    snowfall: [6.05, 5.83, 7.18, 8.06, 7.45, 7.26],
    snow_depth: [5.32, 5.41, 5.32, 5.39, 5.35, 5.49, 5.41, 5.38, 5.4, 5.44, 5.35, 5.35],
  }

  it('prints every band\'s number at 4.5:1 or better on its own tint', () => {
    expect(Object.keys(MEASURED).sort()).toEqual(Object.keys(METRIC_SCALE).sort())
    for (const [family, ratios] of Object.entries(MEASURED)) {
      const scale = METRIC_SCALE[family as keyof typeof METRIC_SCALE]
      expect(scale.ink, family).toHaveLength(scale.colors.length)
      scale.colors.forEach((band, i) => {
        const ratio = contrast(scale.ink[i], mixOver(band, LIGHT_PANEL, 0.2))
        expect(round2(ratio), `${family} band ${i}`).toBe(ratios[i])
        expect(ratio, `${family} band ${i}`).toBeGreaterThanOrEqual(4.5)
      })
    }
  })

  // The ink is the band's hue a step down, so a reversed ramp reverses it and
  // the rate scales carry their totals' ink.
  it('runs each ramp\'s ink the way its bands run', () => {
    expect(METRIC_SCALE.cloud_deck.ink).toEqual([...METRIC_SCALE.precip.ink].reverse())
    expect(METRIC_SCALE.snowfall.ink).toEqual([...METRIC_SCALE.freeze.ink].reverse())
    expect(METRIC_SCALE.wind.ink).toEqual(METRIC_SCALE.precip.ink)
    expect(scaleFor('precip_max_in_hr', false)!.ink).toEqual(METRIC_SCALE.precip.ink)
    expect(scaleFor('snowfall_max_in_hr', false)!.ink).toEqual(METRIC_SCALE.snowfall.ink)
  })

  it('keeps the tint and changes only the ink', () => {
    const { fill, ink } = cellInks(0, METRIC_SCALE.precip)
    expect(fill).toBe('rgba(34,197,94,0.2)')
    // green-800, #016630, in light; the band itself in dark, as always.
    expect(ink.light).toBe('rgb(1,102,48)')
    expect(ink.dark).toBe('rgb(34,197,94)')
  })

  // Both inks ride the one style, and CSS picks by the root's colour scheme
  // (#786), so a cell's style is one string in either theme.
  it('hands a cell both inks at once, the light one first', () => {
    expect(cellStyle(0, METRIC_SCALE.precip)).toEqual({
      backgroundColor: 'rgba(34,197,94,0.2)',
      color: 'light-dark(rgb(1,102,48), rgb(34,197,94))',
    })
  })

  it('interpolates the ink between bands the way it interpolates the band', () => {
    // At 0.10 the ink is yellow-800 exactly; between 0.01 and 0.10 it lies
    // between green-800 and yellow-800, channel by channel.
    expect(cellInks(0.1, METRIC_SCALE.precip).ink.light).toBe('rgb(137,75,0)')
    const [r, g, b] = cellInks(0.04, METRIC_SCALE.precip).ink.light.match(/\d+/g)!.map(Number)
    expect(r).toBeGreaterThan(1)
    expect(r).toBeLessThan(137)
    expect(g).toBeLessThan(102)
    expect(g).toBeGreaterThan(75)
    expect(b).toBeLessThan(48)
    expect(b).toBeGreaterThan(0)
  })
})

// The Bluebird score's ramp (record 0361): the verdict hues with the good end
// high and no purple, anchored where the score's arithmetic puts them.
describe('the score ramp', () => {
  it('runs maroon, red, orange, yellow and green, and holds green from 85', () => {
    expect(SCORE_SCALE.thresholds).toEqual([0, 20, 40, 60, 85])
    expect(SCORE_SCALE.colors).toEqual([MAROON, RED, ORANGE, YELLOW, GREEN, GREEN])
    expect(SCORE_SCALE.colors).not.toContain(PURPLE)
    expect(SCORE_SCALE.unit).toBe('')
  })

  it('hits each anchor at its score', () => {
    expect(colorOnScale(0, SCORE_SCALE)).toBe(MAROON)
    expect(colorOnScale(20, SCORE_SCALE)).toBe(RED)
    expect(colorOnScale(40, SCORE_SCALE)).toBe(ORANGE)
    expect(colorOnScale(60, SCORE_SCALE)).toBe(YELLOW)
    expect(colorOnScale(85, SCORE_SCALE)).toBe(GREEN)
    expect(colorOnScale(100, SCORE_SCALE)).toBe(GREEN)
  })

  // A 52 was red on the ramp the score borrowed from the AQI, which is what
  // the maintainer saw on 2026-12-09.
  it('reads a 52 between orange and yellow', () => {
    const [r, g] = hexToRgb(colorOnScale(52, SCORE_SCALE))
    expect(r).toBeGreaterThan(230)
    expect(g).toBeGreaterThan(115)
    expect(g).toBeLessThan(179)
  })

  it('prints 0, 40 and 85 under its strip', () => {
    expect(labelsOf(SCORE_SCALE)).toEqual(['0', '40', '85'])
  })

  it('wears each hue\'s own light ink', () => {
    expect(SCORE_SCALE.ink).toEqual([
      METRIC_SCALE.aqi.ink[5],
      METRIC_SCALE.aqi.ink[3],
      METRIC_SCALE.aqi.ink[2],
      METRIC_SCALE.aqi.ink[1],
      METRIC_SCALE.aqi.ink[0],
      METRIC_SCALE.aqi.ink[0],
    ])
  })

  // The badge's number is black or white, whichever reads better, and the
  // better one clears AA for text at every whole score.
  it('gives a badge an ink that clears 4.5:1 at every whole score', () => {
    let worst = Infinity
    for (let score = 0; score <= 100; score++) {
      const fill = colorOnScale(score, SCORE_SCALE)
      const ink = scoreBadgeInk(score)
      const other = ink === BADGE_INK.dark ? BADGE_INK.light : BADGE_INK.dark
      expect(contrast(ink, fill), `score ${score}`).toBeGreaterThanOrEqual(contrast(other, fill))
      worst = Math.min(worst, contrast(ink, fill))
    }
    expect(round2(worst)).toBe(4.65)
  })

  it('reads white on the maroon end and black from the red up', () => {
    expect(scoreBadgeInk(0)).toBe(BADGE_INK.light)
    expect(scoreBadgeInk(10)).toBe(BADGE_INK.light)
    expect(scoreBadgeInk(30)).toBe(BADGE_INK.dark)
    expect(scoreBadgeInk(100)).toBe(BADGE_INK.dark)
  })
})

describe('the cloud deck ramp', () => {
  // The verdict ramp reversed (#510, amending record 0113): a high deck or a
  // dry column is a clear summit for every reader of this app, so green is at
  // the top and maroon at the bottom. The shades are the verdict ramp's six, so
  // its measured table is this ramp's too.
  it('wears the verdict ramp with green at the top', () => {
    expect(METRIC_SCALE.cloud_deck.colors).toEqual(VERDICT_RAMP_REVERSED)
    expect(METRIC_SCALE.cloud_deck.colors).toEqual([MAROON, PURPLE, RED, ORANGE, YELLOW, GREEN])
    expect(METRIC_SCALE.cloud_deck.unit).toBe('ft')
  })

  // 3,000 ft steps over the band the contiguous US's summits stand in, so a
  // deck at a summit's own height lands mid-ramp.
  it('bands on summit heights and prints three of them', () => {
    expect(METRIC_SCALE.cloud_deck.thresholds).toEqual([3000, 6000, 9000, 12000, 15000])
    expect(labelsOf(METRIC_SCALE.cloud_deck)).toEqual(['3,000', '9,000', '15,000'])
  })

  it('hits each anchor exactly at its threshold boundary', () => {
    expect(markerColor(0, 'cloud_deck_min_ft')).toBe(MAROON)
    expect(markerColor(3000, 'cloud_deck_min_ft')).toBe(MAROON)
    expect(markerColor(6000, 'cloud_deck_min_ft')).toBe(PURPLE)
    expect(markerColor(9000, 'cloud_deck_min_ft')).toBe(RED)
    expect(markerColor(12000, 'cloud_deck_min_ft')).toBe(ORANGE)
    expect(markerColor(15000, 'cloud_deck_min_ft')).toBe(YELLOW)
    // One more band of extrapolation past the last threshold, then clamped.
    expect(markerColor(18000, 'cloud_deck_min_ft')).toBe(GREEN)
  })

  // A dry column reads the ceiling, past the last threshold, so a clear sky
  // reads green rather than the no-value grey.
  it('reads a dry column green', () => {
    expect(markerColor(CLOUD_DECK_CEILING_FT, 'cloud_deck_min_ft')).toBe(GREEN)
  })

  it('scores every aggregate on the one scale, hour and window alike', () => {
    for (const key of FAMILY_KEYS.cloud_deck) {
      expect(rankedScale(key)).toBe(METRIC_SCALE.cloud_deck)
      expect(hourlyScale(key)).toBe(METRIC_SCALE.cloud_deck)
    }
  })
})

describe('hexToRgb', () => {
  it('reads a #rrggbb colour as its three channels', () => {
    expect(hexToRgb('#000000')).toEqual([0, 0, 0])
    expect(hexToRgb('#ffffff')).toEqual([255, 255, 255])
    expect(hexToRgb('#0a84c6')).toEqual([10, 132, 198])
  })
})
