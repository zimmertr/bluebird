import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnalyzeRequest, DestinationResult, GeoPolygon } from '../../types'
import {
  DISCOVERY_UNAVAILABLE_MESSAGE,
  UNDESCRIBED_FAILURE_MESSAGE,
  discoverCandidates,
  readErrorBody,
  runAnalysisPipeline,
  type PipelineOptions,
} from './analysisPipeline'
import { AnalysisRefusalError, runClientAnalysis } from './clientAnalyze'
import { API_UNREACHABLE_MESSAGE } from '../apiFetch'
import { FALLBACK_WINDOW_LIMITS, HOUR_MS } from '../forecastWindow'
import { FORECAST_REUSE_MS, type HeldForecasts } from '../forecastReuse'
import { geoKey } from '../points'
import { areaFinds, areaFindsKey, forgetAreaFinds } from '../areaFinds'
import { discovered, fakeResponse, resultRow } from '../../testSupport/fixtures'

// The ranking itself is clientAnalyze.ts's, pinned by its own suite. Here it is
// a spy, so each test sees exactly what the pipeline hands it and returns.
vi.mock('./clientAnalyze', async (actual) => ({
  ...(await actual<typeof import('./clientAnalyze')>()),
  runClientAnalysis: vi.fn(),
}))
const ranked = vi.mocked(runClientAnalysis)
type RankedResult = Awaited<ReturnType<typeof runClientAnalysis>>

const NOW = Date.parse('2026-07-20T12:00:00Z')
const RING: GeoPolygon = { type: 'Polygon', coordinates: [[[-121.9, 47.4], [-121.7, 47.4], [-121.7, 47.55], [-121.9, 47.4]]] }
const REQUEST: AnalyzeRequest = {
  polygon: RING,
  destination_types: ['peak'],
  start_datetime: '2026-07-21T00:00:00Z',
  end_datetime: '2026-07-21T02:00:00Z',
  forecast_model: 'gfs_seamless',
  limit: 1,
}
const CANDIDATE = discovered()
const ROWS: DestinationResult[] = [
  resultRow({ name: 'A', latitude: 47.45, longitude: -121.8 }),
  resultRow({ name: 'B', latitude: 47.5, longitude: -121.75 }),
]
const signal = new AbortController().signal
interface PostedBody {
  polygon?: GeoPolygon
  destination_types?: string[]
  custom_destinations?: Record<string, unknown>[]
  elevation_lookup?: boolean
}
let posted: PostedBody[] = []

function stubDestinations(payload: unknown, status = 200) {
  posted = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: RequestInit) => {
      posted.push(JSON.parse(String(init.body)))
      return fakeResponse(payload, status)
    }),
  )
}

function options(over: Partial<PipelineOptions> = {}): PipelineOptions {
  return {
    signal,
    held: null,
    maxDestinations: 1500,
    windowLimits: FALLBACK_WINDOW_LIMITS,
    aqiForecastDays: 5,
    now: () => NOW,
    onDiscovered: () => {},
    onPartial: () => {},
    onProgress: () => {},
    onPace: () => {},
    ...over,
  }
}

// The app hands a run its areas beside the request (record 0355): here the
// ring the request names, or none.
function run(request: AnalyzeRequest, opts: PipelineOptions) {
  return runAnalysisPipeline(request, { areas: request.polygon ? [request.polygon] : [], ...opts })
}

// What the ranking answers: nothing ranked, unless a test says otherwise.
function rankedResult(over: Partial<RankedResult> = {}): RankedResult {
  return {
    response: { results: [], total_queried: 0, total_matched: 0 },
    universe: [],
    aqiFailed: new Set<string>(),
    columns: new Map(),
    ageMs: 0,
    late: null,
    lateSnow: null,
    ...over,
  }
}

beforeEach(() => {
  ranked.mockReset()
  ranked.mockResolvedValue(
    rankedResult({
      response: { results: ROWS.slice(0, 1), total_queried: 2, total_matched: 2, times: [1] },
      universe: ROWS,
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

describe('readErrorBody', () => {
  it('reads a string detail, a validation array, and the refusal fields', async () => {
    expect(await readErrorBody(fakeResponse({ detail: 'Too big.' }, 400))).toEqual({ message: 'Too big.', refusal: null })
    expect((await readErrorBody(fakeResponse({ detail: [{ msg: 'a' }, { msg: 'b' }] }, 422))).message).toBe('a; b')
    const refusal = await readErrorBody(fakeResponse({ detail: 'Over.', found: 2000 }, 400))
    expect(refusal.refusal).toMatchObject({ found: 2000 })
  })

  // A body the pod did not write says nothing; the reader still gets one of
  // the pod's own sentences rather than "HTTP 504" (#579).
  it('says the map service is unavailable for a 504 with nothing in it', async () => {
    expect((await readErrorBody(fakeResponse({ raw: '<html>' }, 504))).message).toBe(
      'OpenStreetMap is not available. Try again later.',
    )
  })

  // Record 0343: a 502 or a 530 the edge wrote is the pod not answering,
  // which is not OpenStreetMap's doing.
  it('says Bluebird Forecast is offline for a 502 or 530 the pod did not write', async () => {
    expect((await readErrorBody(fakeResponse({ raw: 'not json' }, 502))).message).toBe(
      'Bluebird Forecast is offline. Try again later.',
    )
    expect((await readErrorBody(fakeResponse({ raw: '<html>error code: 1033</html>' }, 530))).message).toBe(
      API_UNREACHABLE_MESSAGE,
    )
  })

  it('keeps the pod\'s own sentence on a 502 it wrote', async () => {
    const own = { detail: DISCOVERY_UNAVAILABLE_MESSAGE, error: { code: 'upstream_unavailable', retryable: true } }
    expect((await readErrorBody(fakeResponse(own, 502))).message).toBe(DISCOVERY_UNAVAILABLE_MESSAGE)
  })

  it('says something went wrong for any other status with nothing in it', async () => {
    expect((await readErrorBody(fakeResponse({ raw: 'not json' }, 500))).message).toBe(
      'Something went wrong. Try again later.',
    )
    expect((await readErrorBody(fakeResponse({}, 503))).message).toBe(UNDESCRIBED_FAILURE_MESSAGE)
  })
})

// Every ring goes to the pod with every ticked kind (#760), which answers from
// its own copy of OpenStreetMap.
describe('a polygon run', () => {
  const MINE = { name: 'Mine', latitude: 47, longitude: -121 }
  const found = () => {
    const seen: Awaited<ReturnType<typeof discoverCandidates>>[] = []
    ranked.mockResolvedValue(rankedResult())
    return { seen, onDiscovered: (f: (typeof seen)[number]) => seen.push(f) }
  }

  it('sends the pod every ticked kind, and ranks what it answers', async () => {
    const lake = discovered({ name: 'Tarn', type: 'lake', latitude: 47.5, longitude: -121.75, elevation_ft: null, osm_id: 'way/2' })
    stubDestinations({ destinations: [CANDIDATE, lake], total: 2 })
    const { seen, onDiscovered } = found()
    await run({ ...REQUEST, destination_types: ['peak', 'lake', 'trailhead', 'crag'] }, options({ onDiscovered }))
    expect(posted).toHaveLength(1)
    expect(posted[0]).toMatchObject({ destination_types: ['peak', 'lake', 'trailhead', 'crag'] })
    expect(posted[0]).not.toHaveProperty('custom_destinations')
    expect(posted[0]).not.toHaveProperty('elevation_lookup')
    expect(seen[0]).toEqual({ candidates: [CANDIDATE, lake], totalFound: null, truncated: false })
    expect(ranked.mock.calls[0][1]).toEqual([CANDIDATE, lake])
  })

  // The reader's list rides with what the paste-time lookup learned, so the
  // pod answers it as sent and never asks about a row again (#673).
  it('carries the reader\'s own list with what the lookup learned, and puts the identity back', async () => {
    stubDestinations({
      destinations: [CANDIDATE, discovered({ ...MINE, type: 'custom', elevation_ft: 6000, osm_id: null })],
      total: 2,
    })
    const { seen, onDiscovered } = found()
    const identity = new Map([[geoKey(47, -121), { elevation_ft: 6000, osm_id: 'node/77' }]])
    await run(
      { ...REQUEST, custom_destinations: [MINE] },
      options({ onDiscovered, identity: { latest: () => identity }, knownTypes: { [geoKey(47, -121)]: 'peak' } }),
    )
    expect(posted[0]).toMatchObject({
      destination_types: ['peak'],
      elevation_lookup: false,
      custom_destinations: [{ name: 'Mine', latitude: 47, longitude: -121, elevation_ft: 6000 }],
    })
    expect(seen[0].candidates[1]).toMatchObject({ name: 'Mine', type: 'peak', elevation_ft: 6000, osm_id: 'node/77' })
  })

  // #782: a failed run's field stands in for discovery when the next run asks
  // the pod the same question, so Try again buys the forecasts alone.
  it('forecasts a held field without asking the pod, and still announces it', async () => {
    stubDestinations({ destinations: [discovered({ name: 'Fresh' })], total: 1 })
    const { seen, onDiscovered } = found()
    const held = { candidates: [CANDIDATE], totalFound: 3000, truncated: true }
    const out = await run(REQUEST, options({ onDiscovered, found: held }))
    expect(posted).toHaveLength(0)
    expect(seen).toEqual([held])
    expect(ranked.mock.calls[0][1]).toEqual([CANDIDATE])
    expect(out.response).toMatchObject({ total_found: 3000, truncated: true })
  })

  it('asks the pod as before when no field is held', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1 })
    const { seen, onDiscovered } = found()
    await run(REQUEST, options({ onDiscovered, found: null }))
    expect(posted).toHaveLength(1)
    expect(seen[0].candidates).toEqual([CANDIDATE])
  })

  // The reader's list rides in a ring's field, and the lookup may have placed
  // one of its rows since the field was found.
  it('gives a held field what the lookup has learned since, and the kind the browser knows', async () => {
    stubDestinations({ destinations: [], total: 0 })
    const { seen, onDiscovered } = found()
    const mine = discovered({ ...MINE, type: 'custom', elevation_ft: null, osm_id: null })
    const identity = new Map([[geoKey(47, -121), { elevation_ft: 6000, osm_id: 'node/77' }]])
    await run(
      { ...REQUEST, custom_destinations: [MINE] },
      options({
        onDiscovered,
        found: { candidates: [CANDIDATE, mine], totalFound: null, truncated: false },
        identity: { latest: () => identity },
        knownTypes: { [geoKey(47, -121)]: 'peak' },
      }),
    )
    expect(posted).toHaveLength(0)
    expect(seen[0].candidates[1]).toMatchObject({ name: 'Mine', type: 'peak', elevation_ft: 6000, osm_id: 'node/77' })
  })

  // Record 0496: a destination named twice is one row. The reader's row and
  // the found row of its name within 300 m are made one before the field is
  // announced, so the pending rows, a held field and the ranking agree.
  describe('a destination named twice', () => {
    const OTHER: GeoPolygon = { type: 'Polygon', coordinates: [[[-121.6, 47.4], [-121.4, 47.4], [-121.4, 47.55], [-121.6, 47.4]]] }
    // A list's point for a summit and the point an area answers for it, about
    // 128 m north. Test values, not a measurement of any real pair.
    const LISTED = { name: 'Mount Rainier', latitude: 46.851731, longitude: -121.760395 }
    const echoed = discovered({ ...LISTED, type: 'custom', elevation_ft: null, osm_id: null })
    const twin = discovered({ name: 'Mount Rainier', latitude: 46.852882, longitude: -121.760395, elevation_ft: 14411, osm_id: 'node/9' })
    const mine = geoKey(LISTED.latitude, LISTED.longitude)
    const merged = { ...echoed, type: 'peak', elevation_ft: 14411, osm_id: 'node/9' }
    const asList = { knownTypes: { [mine]: 'peak' } }
    // One answer a call, in the order the areas are asked.
    const stubAnswers = (...answers: unknown[]) => {
      posted = []
      const queue = [...answers]
      vi.stubGlobal(
        'fetch',
        vi.fn(async (_url: string, init: RequestInit) => {
          posted.push(JSON.parse(String(init.body)))
          return fakeResponse(queue.shift())
        }),
      )
    }
    beforeEach(() => forgetAreaFinds())

    it("makes a list's row and the area's row of its name one, and counts the area as its source", async () => {
      stubDestinations({ destinations: [CANDIDATE, twin, echoed], total: 3 })
      const { seen, onDiscovered } = found()
      await run({ ...REQUEST, custom_destinations: [LISTED] }, options({ onDiscovered, ...asList }))
      expect(seen[0].candidates).toEqual([CANDIDATE, merged])
      expect(ranked.mock.calls[0][1]).toEqual([CANDIDATE, merged])
      // The Source column joins by the row's own coordinate, the reader's.
      expect(areaFinds(areaFindsKey(RING, 'peak'))!.has(mine)).toBe(true)
    })

    it('gives a pasted row the kind of the found row it stands for', async () => {
      stubDestinations({ destinations: [twin, echoed], total: 2 })
      const { seen, onDiscovered } = found()
      await run({ ...REQUEST, custom_destinations: [LISTED] }, options({ onDiscovered }))
      expect(seen[0].candidates).toEqual([merged])
    })

    it('reaches a found row a later area answered, and names that area alone', async () => {
      // The list rides the first area's call, and the second area finds the twin.
      stubAnswers({ destinations: [CANDIDATE, echoed], total: 2 }, { destinations: [twin], total: 1 })
      const { seen, onDiscovered } = found()
      await runAnalysisPipeline(
        { ...REQUEST, custom_destinations: [LISTED] },
        { ...options({ onDiscovered, ...asList }), areas: [RING, OTHER] },
      )
      expect(posted).toHaveLength(2)
      expect(seen[0].candidates).toEqual([CANDIDATE, merged])
      expect(areaFinds(areaFindsKey(OTHER, 'peak'))!.has(mine)).toBe(true)
      expect(areaFinds(areaFindsKey(RING, 'peak'))!.has(mine)).toBe(false)
    })

    it('keeps two rows of one name that stand past the radius', async () => {
      const far = { ...twin, latitude: 46.8554 }
      stubDestinations({ destinations: [far, echoed], total: 2 })
      const { seen, onDiscovered } = found()
      await run({ ...REQUEST, custom_destinations: [LISTED] }, options({ onDiscovered, ...asList }))
      expect(seen[0].candidates).toEqual([far, { ...echoed, type: 'peak' }])
    })

    // Record 0204: a failed run's field is the one a retry forecasts. It was
    // announced with its rows already one, so the retry holds the same rows.
    it('forecasts a held field with the same rows, asking nothing', async () => {
      stubDestinations({ destinations: [], total: 0 })
      const { seen, onDiscovered } = found()
      const held = { candidates: [CANDIDATE, merged], totalFound: null, truncated: false }
      await run({ ...REQUEST, custom_destinations: [LISTED] }, options({ onDiscovered, found: held, ...asList }))
      expect(posted).toHaveLength(0)
      expect(seen[0].candidates).toEqual([CANDIDATE, merged])
    })

    // Record 0235: the count ahead of Analyze stands in only for a run with
    // no list of the reader's, so its field has no row to claim another.
    it('leaves a counted field as it was counted', async () => {
      stubDestinations({ destinations: [], total: 0 })
      const { seen, onDiscovered } = found()
      const counted = { candidates: [CANDIDATE, twin], totalFound: null, truncated: false }
      await run(REQUEST, options({ onDiscovered, found: counted }))
      expect(seen[0].candidates).toEqual([CANDIDATE, twin])
    })
  })

  // A run with no ring discovers nothing, so a held field has nothing to stand in for.
  it('ignores a held field for a run with no polygon', async () => {
    stubDestinations({ destinations: [discovered({ ...MINE, type: 'custom' })], total: 1 })
    const { seen, onDiscovered } = found()
    await run(
      { ...REQUEST, polygon: undefined, custom_destinations: [MINE] },
      options({ onDiscovered, found: { candidates: [CANDIDATE], totalFound: null, truncated: false } }),
    )
    expect(seen[0].candidates).toEqual([expect.objectContaining({ name: 'Mine' })])
  })

  // A ring the pod could not answer has no field to rank, so the run fails
  // whole, the reader's own list with it.
  it('fails when the pod cannot discover', async () => {
    stubDestinations({ detail: DISCOVERY_UNAVAILABLE_MESSAGE, error: { code: 'upstream_unavailable', retryable: true } }, 502)
    await expect(
      run({ ...REQUEST, destination_types: ['peak', 'trailhead'], custom_destinations: [MINE] }, options()),
    ).rejects.toThrow(DISCOVERY_UNAVAILABLE_MESSAGE)
    expect(ranked).not.toHaveBeenCalled()
    // The pod wrote it, so it is not asked again.
    expect(posted).toHaveLength(1)
  })

  // Record 0343: Cloudflare answering for a pod that is down.
  it('says Bluebird Forecast is offline when the edge answers for the pod, after asking twice', async () => {
    stubDestinations({ raw: '<html>error code: 1033</html>' }, 530)
    await expect(run(REQUEST, options())).rejects.toThrow(API_UNREACHABLE_MESSAGE)
    expect(posted).toHaveLength(2)
  })
})

describe('discoverCandidates', () => {
  it('sends the discovery knobs with their defaults, and custom rows only when there are some', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1, total_found: 9, truncated: true })
    const found = await discoverCandidates(REQUEST, [RING], signal)
    expect(posted[0]).toMatchObject({ include_unnamed_peaks: false, top_by_elevation: false })
    expect(posted[0]).not.toHaveProperty('custom_destinations')
    expect(found).toEqual({ candidates: [CANDIDATE], totalFound: 9, truncated: true })

    const custom = [{ name: 'Mine', latitude: 47, longitude: -121 }]
    await discoverCandidates({ ...REQUEST, custom_destinations: custom }, [RING], signal)
    expect(posted[1]).toMatchObject({ custom_destinations: custom, elevation_lookup: false })
  })

  // #1129: each area's own answer is noted for the Source column, under its
  // ring and its kinds, without the reader's list that rode along in it.
  it("notes what each area's own search found, and never the list that rode with it", async () => {
    forgetAreaFinds()
    const OTHER: GeoPolygon = { type: 'Polygon', coordinates: [[[-121.6, 47.4], [-121.4, 47.4], [-121.4, 47.55], [-121.6, 47.4]]] }
    const mine = { name: 'Mine', latitude: 47, longitude: -121 }
    const echoed = discovered({ ...mine, type: 'custom', osm_id: null })
    stubDestinations({ destinations: [CANDIDATE, echoed], total: 2, total_found: 2, truncated: false })
    await discoverCandidates({ ...REQUEST, custom_destinations: [mine] }, [RING, OTHER], signal)
    const found = geoKey(CANDIDATE.latitude, CANDIDATE.longitude)
    expect([...areaFinds(areaFindsKey(RING, 'peak'))!]).toEqual([found])
    // The second area's call carried no list, so its whole answer is its own.
    expect([...areaFinds(areaFindsKey(OTHER, 'peak'))!]).toEqual([found, geoKey(mine.latitude, mine.longitude)])
    expect(areaFinds(areaFindsKey(RING, 'lake'))).toBeUndefined()
  })

  // The pod keeps the reader's row where an area found the same coordinate,
  // and names the found one under `also_found`: the area found it too.
  it("notes a list's row the area also found, from the answer's also_found", async () => {
    forgetAreaFinds()
    const mine = { name: 'Mine', latitude: CANDIDATE.latitude, longitude: CANDIDATE.longitude }
    const far = { name: 'Far', latitude: 47, longitude: -121 }
    stubDestinations({
      destinations: [discovered({ ...mine, type: 'custom', osm_id: null }), discovered({ ...far, type: 'custom', osm_id: null })],
      total: 2,
      also_found: [CANDIDATE],
    })
    await discoverCandidates({ ...REQUEST, custom_destinations: [mine, far] }, [RING], signal)
    expect([...areaFinds(areaFindsKey(RING, 'peak'))!]).toEqual([geoKey(mine.latitude, mine.longitude)])
  })

  // Record 0355: one call an area, in order, the list riding the first alone,
  // and a destination two overlapping areas both found is one row.
  it('asks once an area, sends the list with the first, and keeps a shared destination once', async () => {
    const OTHER: GeoPolygon = { type: 'Polygon', coordinates: [[[-121.6, 47.4], [-121.4, 47.4], [-121.4, 47.55], [-121.6, 47.4]]] }
    stubDestinations({ destinations: [CANDIDATE], total: 1, total_found: 1, truncated: false })
    const custom = [{ name: 'Mine', latitude: 47, longitude: -121 }]
    const found = await discoverCandidates({ ...REQUEST, custom_destinations: custom }, [RING, OTHER], signal)
    expect(posted).toHaveLength(2)
    expect(posted[0]).toMatchObject({ polygon: RING, custom_destinations: custom })
    expect(posted[1]).toMatchObject({ polygon: OTHER })
    expect(posted[1]).not.toHaveProperty('custom_destinations')
    expect(found.candidates).toEqual([CANDIDATE])
    expect(found.totalFound).toBe(2)
  })

  it('throws a refusal for a structured 400, and a plain error otherwise', async () => {
    stubDestinations({ detail: 'Over the cap.', found: 2000 }, 400)
    await expect(discoverCandidates(REQUEST, [RING], signal)).rejects.toBeInstanceOf(AnalysisRefusalError)
    stubDestinations({ detail: 'Bad ring.' }, 400)
    const plain = discoverCandidates(REQUEST, [RING], signal)
    await expect(plain).rejects.toThrow('Bad ring.')
    await expect(plain).rejects.not.toBeInstanceOf(AnalysisRefusalError)
  })

  // #803, D4: the pod's 422 carries no count, but it is a request validated
  // and found wrong, so the same request fails the same way: a refusal, which
  // the Analyze button never offers as `Try again`.
  it('throws a refusal for a 422 with no count, in the pod\'s own words', async () => {
    const detail = 'Too many custom destinations (1,501). Maximum is 1,500.'
    stubDestinations({ detail }, 422)
    const refused = discoverCandidates(REQUEST, [RING], signal)
    await expect(refused).rejects.toBeInstanceOf(AnalysisRefusalError)
    await expect(refused).rejects.toThrow(detail)
  })

})

describe('runAnalysisPipeline', () => {
  it('gives a custom row the kind the browser knows before anything reads its type (#545)', async () => {
    const lake = discovered({ name: 'Tarn', type: 'custom', elevation_ft: null, osm_id: null })
    stubDestinations({ destinations: [lake], total: 1 })
    const seen: string[] = []
    await run(
      { ...REQUEST, polygon: undefined, custom_destinations: [{ name: 'Tarn', latitude: lake.latitude, longitude: lake.longitude }] },
      options({
        knownTypes: { [geoKey(lake.latitude, lake.longitude)]: 'lake' },
        onDiscovered: (f) => seen.push(...f.candidates.map((c) => c.type)),
      }),
    )
    expect(seen).toEqual(['lake'])
    expect(ranked.mock.calls[0][1].map((c) => c.type)).toEqual(['lake'])
  })

  // A run with no polygon discovers nothing, so its forecasts do not wait on
  // the pod's lookup of its rows (#643).
  it('starts a custom list on the rows it was sent, with the lookup still out', async () => {
    let answer!: (r: Response) => void
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => (answer = r))))
    const custom = [{ name: 'Mine', latitude: 47, longitude: -121 }]
    const order: string[] = []
    let handed: Promise<readonly unknown[]> | undefined
    ranked.mockImplementation(async (_r, candidates, _s, _e, cb) => {
      order.push(`ranked ${candidates.map((c) => `${c.name}:${c.elevation_ft}`).join()}`)
      handed = cb!.resolving
      return rankedResult()
    })
    await run(
      { ...REQUEST, polygon: undefined, custom_destinations: custom },
      options({
        knownTypes: { [geoKey(47, -121)]: 'peak' },
        onDiscovered: (f) => order.push(`found ${f.candidates.length}`),
      }),
    )
    // Announced and ranked while the server has said nothing.
    expect(order).toEqual(['found 1', 'ranked Mine:null'])

    answer(
      fakeResponse({
        destinations: [discovered({ name: 'Mine', type: 'custom', latitude: 47, longitude: -121, elevation_ft: 6000 })],
        total: 1,
      }),
    )
    // The lookup's rows reach the ranking with the browser's own kinds on them.
    expect(await handed).toMatchObject([{ name: 'Mine', type: 'peak', elevation_ft: 6000 }])
  })

  // #673: the ranking lands before the lookup; what the lookup changes rides
  // on `late`, and the rows waiting on it ride on `pending`.
  it('hands the late patch on, and names the rows waiting on it', async () => {
    const custom = [{ name: 'Mine', latitude: 47, longitude: -121 }]
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        fakeResponse({
          destinations: [discovered({ name: 'Mine', type: 'custom', latitude: 47, longitude: -121, elevation_ft: 6000 })],
          total: 1,
        }),
      ),
    )
    const patched = resultRow({ name: 'Mine', latitude: 47, longitude: -121, elevation_ft: 6000 })
    ranked.mockImplementation(async (_r, _c, _s, _e, cb) =>
      rankedResult({
        response: { results: [], total_queried: 1, total_matched: 1 },
        columns: new Map([[geoKey(47, -121), { weather: { hourly: { time: [] } } }]]),
        late: cb!.resolving!.then(() => ({ rows: [patched], columns: new Map() })),
      }),
    )
    const out = await run({ ...REQUEST, polygon: undefined, custom_destinations: custom }, options())
    expect([...out.pending]).toEqual([geoKey(47, -121)])
    expect(out.held.columns?.size).toBe(1)
    expect(await out.late).toEqual({ rows: [patched], columns: new Map() })
  })

  // #673: the list goes to the pod at once, with the elevations the browser's
  // own lookup has learned by now and no lookup asked for, so the call answers
  // at once. The lookup's later answers reach the report
  // through the hook, never through this call.
  it('resolves the list with what the lookup has learned, asking the pod for no lookup, without waiting', async () => {
    const custom = [{ name: 'Mine', latitude: 47, longitude: -121 }, { name: 'Other', latitude: 48, longitude: -122 }]
    const bodies: { custom_destinations: { name: string; elevation_ft?: number }[]; elevation_lookup?: boolean }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_u: string, init: RequestInit) => {
        bodies.push(JSON.parse(init.body as string))
        return fakeResponse({
          destinations: custom.map((c) => discovered({ ...c, type: 'custom', elevation_ft: c.name === 'Mine' ? 6000 : null, osm_id: null })),
          total: 2,
          elevation_lookup_complete: false,
        })
      }),
    )
    const learned = new Map([[geoKey(47, -121), { elevation_ft: 6000, osm_id: 'node/1' }]])
    const identity = { latest: () => learned }
    const order: string[] = []
    ranked.mockImplementation(async (_r, candidates, _s, _e, cb) => {
      order.push(`ranked ${candidates.map((c) => String(c.elevation_ft)).join()}`)
      await cb!.resolving
      return rankedResult()
    })
    await run({ ...REQUEST, polygon: undefined, custom_destinations: custom }, options({ identity }))
    // The field carries what was learned from the start.
    expect(order).toEqual(['ranked 6000,null'])
    expect(bodies).toHaveLength(1)
    expect(bodies[0].custom_destinations.map((c) => c.elevation_ft)).toEqual([6000, undefined])
    expect(bodies[0].elevation_lookup).toBe(false)
  })

  // The one run that asks the pod to look up: an over-cap list keeping its
  // highest cannot choose without every elevation.
  it('asks the pod to look up for an over-cap list keeping its highest', async () => {
    const custom = Array.from({ length: 3 }, (_, i) => ({ name: `Row ${i}`, latitude: 47 + i, longitude: -121 }))
    const bodies: { elevation_lookup?: boolean }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_u: string, init: RequestInit) => {
        bodies.push(JSON.parse(init.body as string))
        return fakeResponse({ destinations: custom.map((c) => discovered({ ...c, type: 'custom' })), total: 3 })
      }),
    )
    ranked.mockResolvedValue(rankedResult())
    await run(
      { ...REQUEST, polygon: undefined, custom_destinations: custom, top_by_elevation: true },
      options({ maxDestinations: 2 }),
    )
    expect(bodies[0].elevation_lookup).toBe(true)
  })

  it('names no row as waiting when the ranking already waited for the lookup', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1 })
    const held = new Map([[geoKey(47, -121), { weather: { hourly: { time: [] } } }]])
    ranked.mockResolvedValueOnce(
      rankedResult({ response: { results: [], total_queried: 1, total_matched: 1 }, columns: held }),
    )
    const out = await run(REQUEST, options())
    expect(out.pending.size).toBe(0)
    expect(out.late).toBeNull()
    // The columns are still held for a later run's lookup.
    expect(out.held.columns).toBe(held)
  })

  it('hands the ranking the clock it was given, so the fetches read one time', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1 })
    await run(REQUEST, options())
    expect(ranked.mock.calls[0][4]!.nowMs).toBe(NOW)
  })

  it('hands a ring no lookup: discovery already answered', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1 })
    await run(REQUEST, options())
    expect(ranked.mock.calls[0][4]!.resolving).toBeUndefined()
  })

  it('announces the field before any forecast is ranked', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1 })
    const order: string[] = []
    ranked.mockImplementation(async () => {
      order.push('ranked')
      return rankedResult()
    })
    await run(REQUEST, options({ onDiscovered: (f) => order.push(`found ${f.candidates.length}`) }))
    expect(order).toEqual(['found 1', 'ranked'])
  })

  it('shapes each partial field as the report the screen shows', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1 })
    ranked.mockImplementation(async (_r, _c, _s, _e, cb) => {
      cb!.onPartial!(ROWS, [7])
      return rankedResult()
    })
    const onPartial = vi.fn()
    await run(REQUEST, options({ onPartial }))
    expect(onPartial).toHaveBeenCalledWith(
      { results: ROWS.slice(0, 1), total_queried: 2, total_matched: 2, times: [7] },
      ROWS,
    )
  })

  it('merges the truncation discovery reported into the report', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1, total_found: 3000, truncated: true })
    const out = await run(REQUEST, options())
    expect(out.response).toMatchObject({ total_found: 3000, truncated: true })
    expect(out.field).toBe(ROWS)
  })

  it('reuses a held field for the same resolved window and model, and holds the result', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1 })
    const startMs = Date.parse(REQUEST.start_datetime)
    const held: HeldForecasts = {
      rows: ROWS, times: [1], startMs, endMs: startMs + 2 * HOUR_MS, model: 'gfs_seamless', fetchedAtMs: NOW - 60_000,
      aqiFailed: new Set(['held']),
    }
    const stillFailed = new Set(['still'])
    ranked.mockResolvedValueOnce(
      rankedResult({
        response: { results: ROWS.slice(0, 1), total_queried: 2, total_matched: 2, times: [1] },
        universe: ROWS,
        aqiFailed: stillFailed,
      }),
    )
    const out = await run(REQUEST, options({ held }))
    // The rows whose air quality failed go to the run that may ask again
    // (#580), and the ones that failed again come back to be held.
    expect(ranked.mock.calls[0][4]!.reuse).toEqual({ rows: ROWS, times: [1], aqiFailed: new Set(['held']) })
    // The clock stays on the first fetch.
    expect(out.held).toMatchObject({ rows: ROWS, times: [1], fetchedAtMs: NOW - 60_000 })
    expect(out.held.aqiFailed).toBe(stillFailed)
  })

  // Record 0471: the cache answered, so the held field is as old as its oldest
  // answer and not as young as the run.
  it('starts the held clock at the oldest forecast the run took from the cache', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1 })
    ranked.mockResolvedValue(rankedResult({ ageMs: 14 * 60_000 }))
    const out = await run(REQUEST, options())
    expect(out.held.fetchedAtMs).toBe(NOW - 14 * 60_000)
  })

  it('tells the ranking which rows a lookup may still place', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1 })
    const inquiring = new Set([geoKey(47, -121)])
    await run(REQUEST, options({ identity: { latest: () => new Map(), inquiring } }))
    expect(ranked.mock.calls[0][4]!.inquiring).toBe(inquiring)
  })

  it('fetches afresh once the held field is fifteen minutes old', async () => {
    stubDestinations({ destinations: [CANDIDATE], total: 1 })
    const startMs = Date.parse(REQUEST.start_datetime)
    const held: HeldForecasts = {
      rows: ROWS, times: [1], startMs, endMs: startMs + 2 * HOUR_MS, model: 'gfs_seamless', fetchedAtMs: NOW - FORECAST_REUSE_MS,
    }
    const out = await run(REQUEST, options({ held }))
    expect(ranked.mock.calls[0][4]!.reuse).toBeNull()
    expect(out.held.fetchedAtMs).toBe(NOW)
  })

  it('refuses a window outside the limits before it asks the server anything', async () => {
    stubDestinations({ destinations: [], total: 0 })
    const late = { ...REQUEST, start_datetime: '2027-07-21T00:00:00Z', end_datetime: '2027-07-21T02:00:00Z' }
    await expect(run(late, options())).rejects.toThrow(/forecast horizon/)
    expect(posted).toEqual([])
  })
})
