// The browser half of the mirrored-constant contract (issue #380).
//
// `mirrored_constants.json` is written by the backend
// (`backend/scripts/generate_mirrored_constants.py`) and read from where it is
// committed, the way `weather_vectors.json` is. Pytest proves that one file
// still matches Python, and this file is what makes a backend change reach the
// TypeScript side: every value below is one half of a pair, so a constant
// moved on one side alone fails here instead of shipping two apps that
// disagree about the same number.
//
// A comment was the whole mechanism before this, and it did not hold:
// `N_VARIABLES` and the browser's hourly variable list disagreed for a
// release, and the browser priced its Open-Meteo spend on a literal that no
// longer counted anything.
import { describe, expect, it } from 'vitest'
import manifest from '../../../backend/tests/data/mirrored_constants.json'
import { BATCH_SIZE, MAX_CONCURRENT_BATCHES } from './openMeteo'
import {
  CLOUD_DECK_CEILING_FT,
  CLOUD_SATURATION_RH,
  CLOUD_VARIABLES,
  HOURLY_VARIABLES,
  ISA_HEIGHT_M,
} from './openMeteoAggregate'
import { COVERAGE_MESSAGE_TAIL, COVERAGE_PHRASE } from './openMeteoErrors'
import { MAX_ANALYZE_DESTINATIONS } from './analysis/clientAnalyze'
import { MERGE_RADIUS_M } from './analysis/namesakes'
import { MAX_POLYGON_POINTS } from './drawGeometry'
import { SNOW_DEPTH_CEILING_IN } from './snowCeiling'
import { COARSE_TOLERANCE_DEG } from './wildfires'
import {
  ARCHIVE_STRADDLE_DAYS,
  FUTURE_LIMIT_SLACK_DAYS,
  PAST_DATA_DAYS,
  PAST_LIMIT_SLACK_DAYS,
} from './forecastWindow'

const { constants, strings } = manifest

describe('the constants the backend publishes for this side to match', () => {
  it('prices a weather request on one more variable than the backend', () => {
    // The browser also asks for `wind_direction_10m`, which only the map's
    // playback arrows read, so this pair is off by exactly one rather than
    // equal. Both counts are past the floor of max(1, vars/10), so the two
    // weight factors differ too (1.6 here, 1.5 on the pod), and the extra
    // variable costs a tenth of a weighted call per location. Each side prices
    // its own request off its own count, so the gap is a price, not a drift;
    // a variable added to one side alone is what this test fails.
    expect(HOURLY_VARIABLES.length).toBe(constants.N_VARIABLES + 1)
    expect(HOURLY_VARIABLES).toContain('wind_direction_10m')
  })

  it('batches a weather fetch the way the backend batches one', () => {
    // 50 and 4 are measured rather than chosen (issue #182): 50 locations is
    // what fits under Open-Meteo's 8,192-byte request URI, and 4 in flight is
    // the fairness gate. A browser that batched larger would be the one
    // visitor spending the quota everyone behind that address shares.
    expect(BATCH_SIZE).toBe(constants.BATCH_SIZE)
    expect(MAX_CONCURRENT_BATCHES).toBe(constants.MAX_CONCURRENT_BATCHES)
  })

  it('stops the snow depth column where the source file stops', () => {
    // The browser prints a depth at this number as "at least" rather than as
    // a measurement, so the mark is only honest while both sides agree on
    // where SNODAS's int16 millimetres run out.
    expect(SNOW_DEPTH_CEILING_IN).toBe(constants.SNOW_DEPTH_CEILING_IN)
  })

  it('caps a browser analysis where the server caps one', () => {
    expect(MAX_ANALYZE_DESTINATIONS).toBe(constants.MAX_ANALYZE_PEAKS)
  })

  it("makes a reader's row and a found row one place as far apart as the pod makes two found rows one", () => {
    // The pod merges one kind and one name within this radius among the rows
    // an area finds; the browser applies the same radius between a reader's
    // row and a found one (record 0496). Two radii would make one summit one
    // row from an area alone and two beside a list.
    expect(MERGE_RADIUS_M).toBe(constants.MERGE_RADIUS_M)
  })

  it('stops a ring where the server stops one', () => {
    expect(MAX_POLYGON_POINTS).toBe(constants.MAX_POLYGON_POINTS)
  })

  it('believes the wildfire simplification the backend applies', () => {
    expect(COARSE_TOLERANCE_DEG).toBe(constants.COARSE_OFFSET_DEG)
  })

  it('puts the archive boundary where the backend puts it', () => {
    expect(PAST_DATA_DAYS).toBe(constants.PAST_DATA_DAYS)
    expect(ARCHIVE_STRADDLE_DAYS).toBe(constants.ARCHIVE_STRADDLE_DAYS)
  })

  it('refuses a window the backend would refuse', () => {
    // The backend derives the past bound from ARCHIVE_DATA_DAYS; the browser
    // has no such constant, so it carries the resolved number and this is what
    // holds the two together.
    expect(PAST_LIMIT_SLACK_DAYS).toBe(constants.PAST_LIMIT_SLACK_DAYS)
    expect(FUTURE_LIMIT_SLACK_DAYS).toBe(constants.FUTURE_LIMIT_SLACK_DAYS)
  })
})

describe('the cloud deck both sides compute (#670)', () => {
  it('prices a cloud request on the variables the backend asks for', () => {
    // No wind bearing here: the cloud request is the same list on both sides.
    expect(CLOUD_VARIABLES.length).toBe(constants.N_CLOUD_VARIABLES)
  })

  it('calls a level saturated where the backend does', () => {
    expect(CLOUD_SATURATION_RH).toBe(constants.CLOUD_SATURATION_RH)
  })

  it('reads a dry column at the backend\'s ceiling', () => {
    expect(CLOUD_DECK_CEILING_FT).toBe(constants.CLOUD_DECK_CEILING_FT)
  })

  it('stands every pressure level at the backend\'s height', () => {
    // The wind, the temperature and the cloud deck all read this one table,
    // so a height moved on one side would move three columns at once.
    const browser = Object.entries(ISA_HEIGHT_M).map(([p, m]) => [Number(p), m])
    const sort = (pairs: number[][]) => [...pairs].sort((a, b) => b[0] - a[0])
    expect(sort(browser)).toEqual(sort(constants.ISA_HEIGHT_M))
  })
})

describe('the model-coverage sentence', () => {
  // The label is composed per model on both sides, so the manifest carries the
  // sentence with `{label}` where the name goes. The browser spells the rest
  // once, in `openMeteoErrors.ts`, and both hooks compose from those two constants
  // (`openMeteo.test.ts` fails a hook that types the words again).
  const tail = strings.model_coverage_message.replace('{label} ', '')
  const firstSentence = `${tail.split('. ')[0]}.`

  it('reads on the analysis path exactly as the backend writes it', () => {
    expect(COVERAGE_MESSAGE_TAIL).toBe(tail)
  })

  it('reads on the model-compare path without the remedy clause', () => {
    // The compare panel drops the second sentence deliberately: unticking the
    // model in the picker is what removes these lines, so "switch to a
    // different model" is not its remedy. The first sentence is still shared.
    expect(COVERAGE_PHRASE).toBe(firstSentence)
  })
})

// The manifest holds nothing this file does not read: a value the backend adds
// to it is a pair with no browser half until a test above names it.
describe('the manifest', () => {
  const CHECKED = [
    'ARCHIVE_STRADDLE_DAYS',
    'BATCH_SIZE',
    'CLOUD_DECK_CEILING_FT',
    'CLOUD_SATURATION_RH',
    'COARSE_OFFSET_DEG',
    'FUTURE_LIMIT_SLACK_DAYS',
    'ISA_HEIGHT_M',
    'MAX_ANALYZE_PEAKS',
    'MAX_CONCURRENT_BATCHES',
    'MAX_POLYGON_POINTS',
    'MERGE_RADIUS_M',
    'N_CLOUD_VARIABLES',
    'N_VARIABLES',
    'PAST_DATA_DAYS',
    'PAST_LIMIT_SLACK_DAYS',
    'SNOW_DEPTH_CEILING_IN',
  ]
  const CHECKED_STRINGS = ['model_coverage_message']

  it('carries no constant this side leaves unmatched', () => {
    expect(Object.keys(constants).sort()).toEqual([...CHECKED].sort())
    expect(Object.keys(strings).sort()).toEqual([...CHECKED_STRINGS].sort())
  })
})
