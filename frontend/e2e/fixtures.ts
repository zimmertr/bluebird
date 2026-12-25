// Every host the browser fetches is answered here, so a run spends no
// Open-Meteo quota and no third-party outage can turn it red. The nine
// third-party origins are the ones BROWSER_FETCH_ORIGINS in
// backend/app/security_headers.py lists; the CSP would refuse any other.
// A request to a host no handler claims is aborted and counted as a leak,
// and the fixture fails the test on any leak.
import { readFileSync } from 'node:fs'
import { test as base, expect, type Locator, type Page, type Route } from '@playwright/test'

const here = new URL('.', import.meta.url)
const style = JSON.parse(readFileSync(new URL('fixtures/style.json', here), 'utf8'))
// One Terrarium elevation tile for every request to the elevation host (#799):
// a cone 2,500 m high on a 500 m plain, 64px square, so the relief has a slope
// to shade, the contours heights to trace and the 3D terrain a hill to stand
// up. MapLibre refuses a DEM tile that is not square, and a 1px one has no
// slope at all. Past zoom 12 the host answers 404, as Mapterhorn does wherever
// no survey reaches that far, so the slope angle's fallback to the zoom-12
// tile runs in every test that draws it there.
const TERRARIUM_PNG = readFileSync(new URL('fixtures/terrarium.png', here))
const DEM_ALL_LAND_ZOOM = 12
const demTile = (route: Route) =>
  Number(new URL(route.request().url()).pathname.split('/')[1]) > DEM_ALL_LAND_ZOOM
    ? route.fulfill({ status: 404, contentType: 'text/plain', body: 'Tile not found' })
    : route.fulfill({ status: 200, contentType: 'image/png', body: TERRARIUM_PNG })

// The forecast bodies reuse the inputs of the shared aggregation vectors, so the
// rows and the chart carry the shapes the aggregation is pinned against rather
// than numbers invented for this suite.
interface Vector {
  name: string
  payload: { hourly: Record<string, unknown[]>; hourly_units?: Record<string, string> }
}
const vectors = JSON.parse(
  readFileSync(new URL('../../backend/tests/data/weather_vectors.json', here), 'utf8'),
) as { weather: Vector[]; aqi: Vector[] }
const payloadOf = (list: Vector[], name: string) => {
  const found = list.find((v) => v.name === name)
  if (!found) throw new Error(`weather_vectors.json has no case named ${name}`)
  return found.payload
}
const vector = (list: Vector[], name: string) => payloadOf(list, name).hourly
// The units those same cases declare, which are the ones a real answer
// carries: the aggregation refuses a number whose unit it cannot confirm.
const units = (list: Vector[], name: string) => payloadOf(list, name).hourly_units ?? {}
const WEATHER_INPUTS: Record<string, unknown[]> = {
  ...vector(vectors.weather, 'wind_and_temperature_levels_together'),
  ...vector(vectors.weather, 'freezing_level_in_feet_is_not_converted'),
  // The one variable only the browser asks for, so no vector carries it.
  wind_direction_10m: [0, 90, 180, 270],
}
const WEATHER_UNITS: Record<string, string> = {
  ...units(vectors.weather, 'wind_and_temperature_levels_together'),
  ...units(vectors.weather, 'freezing_level_in_feet_is_not_converted'),
}
// Humidity carries no unit to check, so a request for the cloud column alone
// (the forecast grid's) declares none. An analysis asks the weather and the
// cloud in one request (record 0362), which declares the weather's.
const asksWeather = (r: Route) =>
  (new URL(r.request().url()).searchParams.get('hourly') ?? '').split(',').includes('precipitation')
const AQI_INPUTS = vector(vectors.aqi, 'simple_aggregation')

function hourStamps(start: string, end: string): string[] {
  const out: string[] = []
  const last = Date.parse(`${end}:00Z`)
  for (let t = Date.parse(`${start}:00Z`); t <= last; t += 3_600_000) {
    out.push(new Date(t).toISOString().slice(0, 16))
  }
  return out
}

// One body per requested location, each rotated by its index so the rows
// differ and the ranking has something to order.
function hourlyBodies(url: URL, inputs: Record<string, unknown[]>, units: Record<string, string>) {
  const locations = (url.searchParams.get('latitude') ?? '').split(',').filter(Boolean)
  const variables = (url.searchParams.get('hourly') ?? '').split(',').filter(Boolean)
  const time = hourStamps(url.searchParams.get('start_hour')!, url.searchParams.get('end_hour')!)
  return locations.map((latitude, i) => {
    const hourly: Record<string, unknown[]> = { time }
    for (const name of variables) {
      const values = inputs[name]
      hourly[name] = time.map((_, h) => (values ? values[(h + i) % values.length] : null))
    }
    return {
      latitude: Number(latitude),
      longitude: Number((url.searchParams.get('longitude') ?? '').split(',')[i]),
      elevation: 1200,
      utc_offset_seconds: 0,
      hourly_units: { time: 'iso8601', ...units },
      hourly,
    }
  })
}

// Open-Meteo's forecast and air-quality answers, for a spec that serves them
// from a host of its own, the way a deployment's mirror would (record 0345).
export const answerWeather = (r: Route) =>
  r.fulfill(json(hourlyBodies(new URL(r.request().url()), WEATHER_INPUTS, asksWeather(r) ? WEATHER_UNITS : {})))
// The same answer with every hour saturated up to 700 hPa and dry above, for a
// spec about cloud: the fixture's own hours carry no humidity.
export const answerCloudyWeather = (r: Route) => {
  const url = new URL(r.request().url())
  const humidity = (url.searchParams.get('hourly') ?? '')
    .split(',')
    .filter((name) => name.startsWith('relative_humidity'))
    .map((name): [string, number[]] => [name, [Number(/_(\d+)hPa$/.exec(name)?.[1] ?? 1013) >= 700 ? 100 : 20]])
  return r.fulfill(json(hourlyBodies(url, { ...WEATHER_INPUTS, ...Object.fromEntries(humidity) }, asksWeather(r) ? WEATHER_UNITS : {})))
}
export const answerAirQuality = (r: Route) => r.fulfill(json(hourlyBodies(new URL(r.request().url()), AQI_INPUTS, {})))
// Every hour at one AQI, for a spec about air that is unhealthy (#1134): the
// fixture's own hours stay under 150.
export const answerAirAt = (aqi: number) => (r: Route) =>
  r.fulfill(json(hourlyBodies(new URL(r.request().url()), { ...AQI_INPUTS, us_aqi: [aqi] }, {})))

// The instant every page's clock starts at. `page.clock.install` starts the
// page's Date here and lets it run on in real time, with timers, intervals,
// animation frames and `performance` firing as they would (setFixedTime would
// freeze Date, and with it every elapsed-seconds readout). One instant and one
// zone, the one Vitest pins, so "a window N days out" means the same day on
// every runner whatever its own clock and zone say.
const START = Date.parse('2026-09-15T17:00:00Z')
const TIME_ZONE = 'America/Los_Angeles'

const DAY_MS = 86_400_000
const localDay = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE })

/** The local calendar day `offset` days from START, as a link's `d1`/`d2` spell it. */
export function isoDay(offset: number): string {
  return localDay.format(new Date(START + offset * DAY_MS))
}

/** One discovered peak, in the shape `POST /api/destinations` answers with. */
export function peak(row: { name: string; latitude: number; longitude: number; elevation_ft: number; osm_id: string }) {
  return { ...row, type: 'peak' }
}

/** The whole `POST /api/destinations` answer around those destinations. */
export function destinationsAnswer<T>(destinations: T[]) {
  return { destinations, total: destinations.length, total_found: null, truncated: false }
}

function destinationsBody(route: Route) {
  const req = route.request().postDataJSON() as { polygon?: { coordinates: number[][][] } }
  const ring = req.polygon?.coordinates?.[0] ?? [[-121.9, 47.5]]
  const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length
  const cy = ring.reduce((a, p) => a + p[1], 0) / ring.length
  return destinationsAnswer(
    DESTINATION_NAMES.map((name, i) =>
      peak({
        name,
        latitude: Number((cy + (i - 2) * 0.004).toFixed(5)),
        longitude: Number((cx + (((i * 2) % 5) - 2) * 0.004).toFixed(5)),
        elevation_ft: 4000 + i * 350,
        osm_id: `node/${1000 + i}`,
      }),
    ),
  )
}

export const DESTINATION_NAMES = ['Mount Alpha', 'Beta Peak', 'Gamma Butte', 'Delta Point', 'Epsilon Ridge']

// The results table's rows. Named by its own attribute rather than as the
// page's only table, because an open marker popup is a table too since its
// grid (#683), and its rows would count as results.
export const resultRows = (page: Page) => page.locator('[data-results-table] tbody tr')

// A row's Type cell, the one cell a click lands on that holds no link or
// button. Found by its header rather than by a count, because the ranked
// group stands between it and Name and is as wide as the ranking (#586).
export async function typeCell(page: Page, row: Locator): Promise<Locator> {
  // Each column's header says where its cells stand in a body row, since a
  // metric's heading spans its columns and moves every index after it.
  const at = Number(await page.locator('[data-results-table] thead th[data-col="type"]').getAttribute('data-at'))
  return row.locator('td').nth(at)
}

// The rank column, top to bottom: a ranked row's number, or the dash of a row
// still waiting on its forecast. The rank is the first cell that holds no
// input, since the chart's box comes before it when that column shows.
const rankColumn = (page: Page) =>
  resultRows(page).evaluateAll((rows) =>
    rows.map((row) => row.querySelector(':scope > td:not(:has(input))')?.textContent?.trim() ?? ''),
  )

// A polygon run's found destinations stand in the table as pending rows the
// moment discovery answers, and take their ranked places only when their
// forecasts land (#782). So a row count says discovery answered, not that the
// ranking settled: a test that picks a row by its position, or presses one,
// waits here first, because the row at an index changes when the ranking
// lands and a pending row opens no card.
export async function expectRanked(page: Page, count = DESTINATION_NAMES.length, timeout?: number) {
  await expect.poll(() => rankColumn(page), { timeout }).toEqual(Array.from({ length: count }, (_, i) => String(i + 1)))
}

const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })

/**
 * The one satellite fire detection `/api/fire-activity` answers, at Mount
 * Rainier, seen by NOAA-20 three hours before START, so the layer draws it
 * red and its card says `3h ago` (#799). Drawn only where a page turns
 * the layer on.
 */
export const FIRE_DETECTION = {
  lng: -121.76,
  lat: 46.853,
  properties: {
    acquired: new Date(START - 3 * 60 * 60 * 1000).toISOString(),
    instrument: 'VIIRS',
    satellite: 'N20',
    confidence: 'nominal',
    frp: 12.4,
  },
}
const fireActivity = () =>
  json({
    type: 'FeatureCollection',
    fetched_at: START,
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [FIRE_DETECTION.lng, FIRE_DETECTION.lat] },
        properties: FIRE_DETECTION.properties,
      },
    ],
  })
const emptyCollection = () => json({ type: 'FeatureCollection', features: [], fetched_at: new Date().toISOString() })

// A 1x1 transparent PNG, for any raster tile an overlay asks for.
const BLANK_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)
const blankTile = (route: Route) => route.fulfill({ status: 200, contentType: 'image/png', body: BLANK_PNG })

export interface Traffic {
  /** Third-party requests a handler answered, by host. */
  answered: Record<string, number>
  /** Requests no handler claimed. Each one would have left the machine. */
  leaks: string[]
}

async function installRoutes(page: Page, appHost: string): Promise<Traffic> {
  const traffic: Traffic = { answered: {}, leaks: [] }
  const answer = (handler: (route: Route) => Promise<void>) => (route: Route) => {
    const host = new URL(route.request().url()).hostname
    traffic.answered[host] = (traffic.answered[host] ?? 0) + 1
    return handler(route)
  }
  // Registered first, so it matches last: Playwright tries the newest route
  // first. The app's own host goes through to the image under test.
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.host === appHost || url.protocol === 'data:' || url.protocol === 'blob:') return route.continue()
    traffic.leaks.push(url.hostname)
    return route.abort()
  })
  await page.route('https://tiles.openfreemap.org/**', answer(blankTile))
  await page.route('https://tiles.openfreemap.org/styles/**', answer((r) => r.fulfill(json(style))))
  // The basemap's one source, so the map credits OpenFreeMap, OpenMapTiles and
  // OpenStreetMap as it does live. Its bounds are a sliver in the Gulf of
  // Guinea, so no spec's map ever asks for a tile of it.
  await page.route(
    'https://tiles.openfreemap.org/planet',
    answer((r) =>
      r.fulfill(
        json({
          tilejson: '3.0.0',
          tiles: ['https://tiles.openfreemap.org/planet/{z}/{x}/{y}.pbf'],
          minzoom: 0,
          maxzoom: 14,
          bounds: [0, 0, 0.001, 0.001],
        }),
      ),
    ),
  )
  await page.route('https://mesonet.agron.iastate.edu/**', answer(blankTile))
  await page.route('https://mapservices.weather.noaa.gov/**', answer(blankTile))
  // The ground layers' elevation and imagery tiles (#799).
  await page.route('https://tiles.mapterhorn.com/**', answer(demTile))
  await page.route('https://basemap.nationalmap.gov/**', answer(blankTile))
  await page.route('https://tiles.maps.eox.at/**', answer(blankTile))
  const weather = answer(answerWeather)
  await page.route('https://api.open-meteo.com/**', weather)
  await page.route('https://archive-api.open-meteo.com/**', weather)
  await page.route('https://air-quality-api.open-meteo.com/**', answer(answerAirQuality))
  // The pod answers these seven from its database, or from Overpass, NIFC,
  // NOAA, avalanche.org, the Forest Service and FIRMS on a deployment without one, and the
  // image under test has none, so they are stubbed too. /api/capabilities and
  // /api/config reach no upstream and are left to the image, so the limits the
  // page reads are the real ones.
  await page.route('**/api/destinations', (r) => r.fulfill(json(destinationsBody(r))))
  await page.route('**/api/wildfires**', (r) => r.fulfill(emptyCollection()))
  await page.route('**/api/landmarks**', (r) => r.fulfill(emptyCollection()))
  await page.route('**/api/smoke**', (r) => r.fulfill(emptyCollection()))
  await page.route('**/api/avalanche**', (r) => r.fulfill(emptyCollection()))
  await page.route('**/api/closures**', (r) => r.fulfill(emptyCollection()))
  await page.route('**/api/fire-activity**', (r) => r.fulfill(fireActivity()))
  return traffic
}

export const test = base.extend<{ traffic: Traffic }>({
  // Before the test's first goto, so the app's first read of the clock is
  // START's.
  page: async ({ page }, use) => {
    await page.clock.install({ time: START })
    await use(page)
  },
  traffic: [
    async ({ page, baseURL }, use, testInfo) => {
      await page.addInitScript(() => localStorage.setItem('bluebird_forecast_welcomed', '1'))
      // A phone opens a report on Summary (record 0483), and the specs that
      // read a phone's rows were written for the table it opened on, so a
      // page under a desk's width starts with a Table press stored, under
      // `VIEW_KEY` in `src/utils/viewPrefs.ts`. A spec that stores a view of
      // its own replaces it, and one that removes it sees the phone's own.
      await page.addInitScript(() => {
        if (innerWidth < 1024 && localStorage.getItem('bluebird_forecast_view') === null)
          localStorage.setItem('bluebird_forecast_view', JSON.stringify({ modeChosen: 'table' }))
      })
      const traffic = await installRoutes(page, new URL(baseURL!).host)
      // The image serves its own Content-Security-Policy, so every test here
      // is also a load under that policy. Chromium reports what the policy
      // refused on the console; a refused style or script is a page that
      // renders wrong under the header production sends (#621).
      const refused: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'error' && /Content Security Policy/.test(message.text())) refused.push(message.text())
      })
      await use(traffic)
      testInfo.annotations.push({ type: 'third-party requests answered', description: JSON.stringify(traffic.answered) })
      expect(traffic.leaks, 'requests that would have reached a third-party host').toEqual([])
      expect(refused, 'what the served Content-Security-Policy refused').toEqual([])
    },
    { auto: true },
  ],
})
export { expect }

// `/api/capabilities` as the image answers it, every published field its own,
// but with discovery answering from the places table (#803). The image under
// test has no database, so it says `overpass`, and the browser counts a ring
// ahead of Analyze only on `places`. A test that wants the count says so.
export async function discoveryFromPlaces(page: Page) {
  await page.route('**/api/capabilities', async (route) => {
    const response = await route.fetch()
    const body = (await response.json()) as Record<string, unknown>
    await route.fulfill({ response, json: { ...body, discovery_source: 'places' } })
  })
}

// One of the panel's messages, read from the live region inside the Analyze
// split (record 0377): the one copy that is in the page whether
// or not the list is open. A message in the opened list has a second copy, so
// a bare text locator would find two.
/**
 * Turns the Forecast player on before the page loads. It is off on every
 * device until the reader turns it on (#1079), and the switch is this
 * browser's habit rather than a link's (#864), so storage carries it, under
 * `VIEW_KEY` in `src/utils/viewPrefs.ts`.
 */
export async function playerOn(page: Page) {
  await page.addInitScript(() => localStorage.setItem('bluebird_forecast_view', JSON.stringify({ showPlayer: true })))
}

export const message = (page: Page, text: string | RegExp) => page.locator('[role="status"]').getByText(text)

// What the draw readout says once `placed` points stand (record 0355). A
// phone's Controls sheet stays mounted under its draw bar, so the words can
// be in the page twice, and the first is enough to say the count moved.
export const pointsPlaced = (page: Page, placed: number) =>
  page
    .getByText(placed < 3 ? `${placed} of 3 points placed` : `${placed} points placed. Press Done or Analyze.`, { exact: true })
    .first()

// A click on the map counts only once MapLibre has fired `load` and the draw
// handler is attached, and nothing in the page says when that is. So click,
// wait for the readout to move, and click again while it has not. Every
// vertex goes through here so the retry lives in one place.
async function placeVertices(page: Page, vertices: readonly [number, number][]) {
  for (const [index, [x, y]] of vertices.entries()) {
    const moved = pointsPlaced(page, index + 1)
    await expect(async () => {
      // A slow readout must not earn the ring a second vertex at this spot.
      if ((await moved.count()) === 0) await page.locator('.maplibregl-canvas').click({ position: { x, y } })
      await expect(moved).toBeAttached({ timeout: 1_500 })
    }).toPass({ timeout: 20_000 })
  }
}

// A desk's controls card opens Destinations and Forecast on a first visit and keeps
// Metrics collapsed, each section opening on its own (record 0363), so a spec
// opens the section whose control it presses. Nothing to open on a phone,
// whose sheet shows them whole.
export async function openSection(page: Page, name: 'Destinations' | 'Forecast' | 'Metrics') {
  const head = page.locator('aside h2').getByRole('button', { name: new RegExp(`^${name}`) })
  if ((await head.count()) === 0 || (await head.getAttribute('aria-expanded')) !== 'false') return
  await head.click()
  // The section slides open, so what stands in it is measured once it has: a
  // menu opened on the way read 55px off its field.
  await page.locator('aside').evaluate((el) =>
    Promise.all(
      el
        .getAnimations({ subtree: true })
        // Neither a spinner nor a scroll box's shadow, which its scroll
        // position drives, ever finishes.
        .filter((a) => a.timeline === document.timeline && a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )
}

// The other way: a section folded, where a spec needs the card short.
export async function foldSection(page: Page, name: 'Destinations' | 'Forecast' | 'Metrics') {
  const head = page.locator('aside h2').getByRole('button', { name: new RegExp(`^${name}`) })
  if ((await head.count()) > 0 && (await head.getAttribute('aria-expanded')) === 'true') await head.click()
}

// The chip a finished area stands as, `Area 1` then `~453 km²` (record 0355, PR 1048).
export const areaChip = (page: Page, n = 1) => page.getByRole('button', { name: new RegExp(`^Area ${n} ~`) })

// Starts an area: `Area`'s press starts drawing (record 0451).
export async function startArea(page: Page) {
  await page.getByRole('button', { name: /^Search by area/ }).click()
}

// A new area's three points, not yet Done.
export async function startRing(page: Page) {
  await openSection(page, 'Destinations')
  await startArea(page)
  await placeVertices(page, [
    [520, 260],
    [760, 300],
    [620, 480],
  ])
}

export async function drawRing(page: Page) {
  await startRing(page)
  await page.getByRole('button', { name: 'Done' }).click()
}

/**
 * Opens a desk's panel again after a finished run shut it (record 0356), and
 * waits out its push, so a press or a measurement after it meets the settled
 * layout: the panel's box read twice the same, since the page's animations
 * cannot be awaited (the analysis overlay's never finishes, and a cancelled
 * one rejects).
 */
export async function openControls(page: Page) {
  await page.getByRole('button', { name: /^Open controls/ }).click()
  const panel = page.locator('aside')
  await expect(panel).toBeVisible()
  let last = ''
  await expect
    .poll(async () => {
      const box = JSON.stringify(await panel.boundingBox())
      const still = box === last
      last = box
      return still
    })
    .toBe(true)
}

// Replaces the area on the map with a new one, its chip's × and then Search
// by area, the way a reader moves the search after a report.
export async function redrawRing(page: Page, vertices: readonly [number, number][]) {
  // The report shut the panel, and the chips are the panel's.
  await openControls(page)
  await openSection(page, 'Destinations')
  await page.getByRole('button', { name: 'Remove Area 1', exact: true }).click()
  await startArea(page)
  await placeVertices(page, vertices)
  await page.getByRole('button', { name: 'Done' }).click()
}

// The page builds one map and keeps it to itself. MapLibre's constructor
// assigns `_canvasContainer` on the map it is building, so a setter on
// Object's prototype is handed that map once, before the app runs, and
// leaves a plain property behind it. Nothing in the app changes for it.
// The map's cooperative gestures handler assigns the same name since
// maplibre-gl 6.18, so only an object with the map's `getStyle` is kept.
export async function captureMap(page: Page) {
  await page.addInitScript(() => {
    const seen = window as unknown as { maps: object[] }
    seen.maps = []
    Object.defineProperty(Object.prototype, '_canvasContainer', {
      configurable: true,
      set(value: unknown) {
        Object.defineProperty(this, '_canvasContainer', { value, writable: true, configurable: true, enumerable: true })
        if (typeof (this as { getStyle?: unknown }).getStyle === 'function') seen.maps.push(this)
      },
    })
  })
}
