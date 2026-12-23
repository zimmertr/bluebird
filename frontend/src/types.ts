import type { FeatureCollection, Point } from 'geojson'

export type DestinationType = 'peak' | 'trailhead' | 'lake' | 'crag' | 'custom'

// What polygon discovery can find. The UI's type picker offers only these:
// 'custom' is no longer a mode, just the wire form of a CSV-only request (and
// the per-row tag custom rows come back with).
export type DiscoveryType = Exclude<DestinationType, 'custom'>

// The panel's forecast selection is not mirrored here: it is a browser-side
// idea (a local calendar day) with no Pydantic counterpart, so it lives in
// utils/calendar/calendar.ts. On the wire an analysis is only ever two timestamps, and a
// point sample is start == end == the moment, which the backend normalizes to
// the hour containing it.

// Every aggregate column a result row carries, which since #291 is also every
// value the UI can rank by — the ranking picker pairs each metric with an
// aggregate dropdown, so this union mirrors the backend's SortBy enum member
// for member (direction is the second axis, carried separately as
// sortDesc/sort_desc). AQI has no minimum column, hence the one short family.
export type SortBy =
  | 'precip_total_in'
  | 'precip_avg_in_hr'
  | 'precip_min_in_hr'
  | 'precip_max_in_hr'
  | 'wind_min_mph'
  | 'wind_avg_mph'
  | 'wind_max_mph'
  | 'temp_min_f'
  | 'temp_avg_f'
  | 'temp_max_f'
  | 'freeze_min_ft'
  | 'freeze_avg_ft'
  | 'freeze_max_ft'
  // New snow over the window (#678), precipitation's four aggregates.
  | 'snowfall_total_in'
  | 'snowfall_avg_in_hr'
  | 'snowfall_min_in_hr'
  | 'snowfall_max_in_hr'
  // Snow depth (#849): a level read once a day, so temperature's three
  // aggregates and no total.
  | 'snow_depth_avg_in'
  | 'snow_depth_min_in'
  | 'snow_depth_max_in'
  | 'aqi_avg'
  | 'aqi_min'
  | 'aqi_max'
  // The cloud deck (#670), fetched for every candidate since #683.
  | 'cloud_deck_min_ft'
  | 'cloud_deck_avg_ft'
  | 'cloud_deck_max_ft'

export interface GeoPolygon {
  type: 'Polygon'
  // [longitude, latitude]. The API also accepts and ignores an altitude as a
  // third number; the browser never sends one.
  coordinates: [number, number][][]
  // RFC 7946's optional bounding box, which the API accepts and ignores. The
  // browser never sends it: the search area is always the ring above.
  bbox?: number[]
}

export interface CustomDestination {
  name: string
  latitude: number
  longitude: number
  elevation_ft?: number
}

export interface AnalyzeRequest {
  polygon?: GeoPolygon
  // A set, not a value: several types are discovered in one Overpass
  // query. Empty means discover nothing and analyze only
  // `custom_destinations`.
  destination_types: DiscoveryType[]
  // Also discover summits OSM knows only by their height. Off by
  // default: it roughly triples the candidate count.
  include_unnamed_peaks?: boolean
  start_datetime: string
  end_datetime: string
  // Which weather model answers. Required rather than optional: omitting it
  // would leave the browser path sending no `models=` and taking Open-Meteo's
  // unreported per-location blend, while the server path applied its own
  // default, so the two paths would disagree about what a number means.
  // `GET /api/capabilities` lists the accepted ids.
  forecast_model: string
  limit: number
  sort_by?: SortBy
  sort_desc?: boolean
  custom_destinations?: CustomDestination[]
  // Elevation band, filtered server-side before the weather fetch
  min_elevation_ft?: number | null
  max_elevation_ft?: number | null
  // Forecast bounds, applied after aggregation and before the ranking and the
  // limit cut. A ceiling compares the window's worst hour and a floor its best,
  // so a bound holds for every hour rather than for an average; precipitation
  // and AQI have no minimum aggregate, so both of their bounds compare
  // precip_total_in and aqi_max respectively. A null AQI or freezing level
  // passes either bound.
  //
  // Sent only on the SSE fallback path. The browser path holds the whole field
  // and applies these live through utils/present.ts, which is what makes them
  // knobs rather than another Analyze.
  min_precip_total_in?: number | null
  max_precip_total_in?: number | null
  min_temp_f?: number | null
  max_temp_f?: number | null
  min_wind_mph?: number | null
  max_wind_mph?: number | null
  min_freeze_ft?: number | null
  max_freeze_ft?: number | null
  min_snowfall_total_in?: number | null
  max_snowfall_total_in?: number | null
  min_snow_depth_in?: number | null
  max_snow_depth_in?: number | null
  min_aqi?: number | null
  max_aqi?: number | null
  min_cloud_deck_ft?: number | null
  max_cloud_deck_ft?: number | null
  // Accepted by the server and ignored since #683: every analysis fetches the
  // cloud column. Kept so the type matches a request field that stays until a
  // major release; the browser never sends it.
  include_clouds?: boolean
  // Explicit opt-in: an over-limit candidate set keeps its highest-elevation
  // rows up to the analysis cap instead of refusing. The response then says
  // truncated: true with the pre-cut count in total_found — never silent.
  top_by_elevation?: boolean
}

// The body POST /api/destinations takes: the discovery half of an analysis,
// with nothing about forecasts on it.
//
// Spelled out rather than derived from AnalyzeRequest, and posted as a typed
// value rather than a bare object literal, because an unannotated literal is
// where a discovery knob goes missing without a word from the typecheck: a
// field absent from an untyped body is not a type error anywhere. api-compat.ts
// then binds this to the route's own schema.
export interface DestinationsRequest {
  polygon?: GeoPolygon | null
  destination_types: DiscoveryType[]
  include_unnamed_peaks?: boolean
  min_elevation_ft?: number | null
  max_elevation_ft?: number | null
  top_by_elevation?: boolean
  custom_destinations?: CustomDestination[]
  // Whether the pod may ask the map server about a row sent without an
  // elevation (#673); absent reads as true.
  elevation_lookup?: boolean
}

// Per-hour values over the analyzed window, aligned index-for-index to
// AnalyzeResponse.times. Nulls are gaps (a value missing at that hour, e.g. AQI
// past its ~5-day horizon) and render as breaks in the chart line.
export interface HourlySeries {
  precip_in: (number | null)[]
  temp_f: (number | null)[]
  wind_mph: (number | null)[]
  // Feet above sea level. All null for the forecast models that do not
  // publish the variable, which is five of the eight (#295).
  freeze_ft: (number | null)[]
  // Inches of new snow (#678). Null at an hour the forecast left blank, which
  // is every hour of HRRR past its 45th.
  snowfall_in: (number | null)[]
  aqi: (number | null)[]
  // Feet above sea level (#670). Absent when the cloud request answered
  // nothing for the row; every analysis asks it (#683).
  cloud_deck_ft?: (number | null)[] | null
  // The top of the deck's layer, feet above sea level, from the same walk
  // (record 0357). Absent with the deck; the score's sky reads it.
  cloud_top_ft?: (number | null)[] | null
  // Wind bearing in degrees clockwise from north, the direction the wind blows
  // FROM. Client-populated only: the backend does not fetch it, because nothing
  // it computes uses it, so a report from the SSE fallback carries none and the
  // map's playback arrows do not appear on that path. Same contract as
  // `series_times` below.
  wind_dir_deg?: (number | null)[]
  // Inches of snow on the ground, the hour's UTC day's analysis (#849).
  // Client-populated from POST /api/snow-depth, the same contract as
  // `wind_dir_deg`. Null after the newest day analyzed, so a chart line stops
  // where the measurements do.
  snow_depth_in?: (number | null)[]
  // Every hour's Bluebird score, unrounded, on the series' own grid: the
  // row's `score_hours`, laid here by `scoreRows` so the chart reads it like
  // any other hourly series (PR 1048). Client-populated, as the bearings are.
  score?: (number | null)[] | null
}

// POST /api/reports (record 0339): how one run or one map load ended, the
// only way the pod learns how often an analysis in the browser succeeds.
export type RunReportStage = 'discovery' | 'weather' | 'air_quality' | 'cloud' | 'snow' | 'basemap' | 'other'
export interface RunReport {
  kind: 'analysis' | 'map'
  outcome: 'success' | 'degraded' | 'failed' | 'refused' | 'cancelled' | 'abandoned'
  stage: RunReportStage | null
  source: 'pod' | 'open-meteo' | 'mirror' | 'basemap' | 'other' | null
  duration_ms: number
  destinations: number | null
  model: string | null
}

// GET /api/capabilities `open_meteo_sources` (record 0345): one place the
// browser can ask for forecasts. A null URL is an endpoint this source does
// not answer; `paced` says whether the free tier's quota applies to it.
export interface OpenMeteoSource {
  name: 'open-meteo' | 'mirror'
  forecast_url: string | null
  archive_url: string | null
  air_quality_url: string | null
  paced: boolean
}

// POST /api/snow-depth (#849): a window's snow depth at a list of points.
export interface SnowDepthRequest {
  points: { latitude: number; longitude: number }[]
  start_datetime: string
  end_datetime: string
}

export interface SnowDay {
  day: string
  depth_in: number | null
}

export interface SnowDepthAtPoint {
  avg_in: number | null
  min_in: number | null
  max_in: number | null
  days: SnowDay[]
}

export interface SnowDepthResponse {
  snow_analysis_date: string | null
  points: SnowDepthAtPoint[]
}

export interface DestinationResult {
  name: string
  type: string
  latitude: number
  longitude: number
  elevation_ft: number | null
  osm_id: string | null
  precip_total_in: number
  precip_avg_in_hr: number
  precip_min_in_hr: number
  precip_max_in_hr: number
  temp_min_f: number
  temp_max_f: number
  temp_avg_f: number
  wind_min_mph: number
  wind_max_mph: number
  wind_avg_mph: number
  // Freezing level in feet above sea level, read against elevation_ft: below
  // the destination means the destination itself was below freezing that
  // hour, and 0 means the freezing level reached sea level. Null for every
  // row of an analysis run on a model that does not publish it (#295) — the
  // aggregation keeps it independent, so a null here says nothing about the
  // numbers above.
  freeze_min_ft: number | null
  freeze_max_ft: number | null
  freeze_avg_ft: number | null
  // US AQI (all EPA pollutants combined) — null when the window is beyond the ~5-day air-quality
  // forecast horizon or the (best-effort) fetch failed
  aqi_avg: number | null
  aqi_min: number | null
  aqi_max: number | null
  // New snow over the window in inches, total and per hour (#678). Reduced
  // apart from the numbers above, like the freezing level, so a null here is
  // a forecast that left every hour of it blank and says nothing about them.
  snowfall_total_in: number | null
  snowfall_avg_in_hr: number | null
  snowfall_min_in_hr: number | null
  snowfall_max_in_hr: number | null
  // Snow on the ground over the window's UTC days, in inches, from the pod's
  // year of NOHRSC SNODAS analyses (#849): a measurement, so every day after
  // the newest analyzed reads that newest depth. Null outside the grid, which
  // covers the contiguous US and southern Canada, and null where the pod holds
  // no depth; both read N/A rather than as a gap in the weather. Over
  // permanent ice the analysis accumulates year over year, so a glaciated
  // summit reads over a thousand inches.
  snow_depth_avg_in: number | null
  snow_depth_min_in: number | null
  snow_depth_max_in: number | null
  // The cloud deck in feet above sea level, reduced over the window (#670).
  // Null unless the analysis fetched the cloud column, and for archive hours,
  // which carry no pressure levels. A dry column reads CLOUD_DECK_CEILING_FT.
  cloud_deck_min_ft: number | null
  cloud_deck_avg_ft: number | null
  cloud_deck_max_ft: number | null
  // The terrain height Open-Meteo resolved for the coordinate, in whole feet,
  // when the row's wind, temperature and cloud deck were read at it because
  // the place has no recorded elevation (#673, decision 0116): the Elevation
  // cell shows it marked rather than a blank over numbers read somewhere.
  // Null once a lookup has placed the row. Client-populated; the API never
  // sends it.
  terrain_ft?: number | null
  // The row's Bluebird score, 0 to 100, and its best stretch of hours (record
  // 0361). Client-populated over the held field by `scoreRows`; the API never
  // sends them.
  score?: number | null
  best_start_ms?: number | null
  best_end_ms?: number | null
  // The stretch's average before rounding, and what its factors would have
  // taken an hour on average, which passes 100 in a storm: what `byScore`
  // ranks two level rows by.
  score_exact?: number | null
  score_raw_lost?: number | null
  // Every hour's score, unrounded, on the row's grid: what a marker is
  // coloured by during playback while the score ranks the field, and which of
  // those hours are daylight ones the score could read.
  score_hours?: (number | null)[] | null
  score_lit?: boolean[] | null
  // What each of the score's five factors took over the best stretch, in
  // whole points that add up to 100 minus the score, or null where the
  // forecast never answered it: the lines of a card (`SCORE_PARTS` in
  // `utils/score/windowScore.ts`).
  score_lost?: {
    visibility: number | null
    wind: number | null
    temperature: number | null
    precipitation: number | null
    air: number | null
  } | null
  // Hourly series backing the comparison chart, aligned to AnalyzeResponse.times.
  series?: HourlySeries | null
  // Timestamps for `series` when the row came from its own analyze response
  // (pinned search forecasts) — absent for ranked rows, which share the
  // top-level times grid. Client-populated so the chart can align a pin's
  // series onto the active grid by timestamp; never sent by the API.
  series_times?: number[]
  // The hours from the one a report of one hour ranks on, which a Summary
  // card draws (record 0480). Client-populated; the API never sends them.
  ahead?: { times: number[]; series: HourlySeries } | null
}

export interface AnalyzeResponse {
  results: DestinationResult[]
  total_queried: number
  // How many of those candidates satisfied the request's forecast bounds,
  // before the limit cut. Equal to total_queried when no bound was set, so the
  // footer can say "N of M matching" without knowing whether anything filtered.
  total_matched: number
  // Shared hourly grid for every row's `series`, epoch milliseconds (UTC),
  // rendered in the viewer's local time.
  times?: number[]
  // Pre-truncation candidate count when truncated is true; lets the header
  // caption an elected top-N honestly ("top 1,500 of 2,340").
  total_found?: number | null
  // True only when the request opted into top_by_elevation and the found set
  // exceeded the analysis cap.
  truncated?: boolean
  // The newest day of SNODAS analysis the pod holds, YYYY-MM-DD: the day every
  // later day of the window reads. Null when it holds none.
  snow_analysis_date?: string | null
}

// Structured fields riding on an over-limit 400 (or the stream's error
// event) so the refusal panel can offer working remedies instead of a dead
// retry. Mirrors the backend's AnalysisRefusal model.
export interface RefusalFields {
  found?: number | null
  limit?: number | null
  suggested_min_elevation_ft?: number | null
  suggested_keeps?: number | null
}

// One candidate from POST /api/destinations: discovery without forecasts.
// The client-side analysis path attaches the weather itself (openMeteo.ts).
export interface DiscoveredDestination {
  name: string
  type: string
  latitude: number
  longitude: number
  elevation_ft: number | null
  osm_id: string | null
}

export interface DestinationsResponse {
  destinations: DiscoveredDestination[]
  total: number
  total_found?: number | null
  truncated?: boolean
  // Whether the pod's elevation lookup finished (#673); absent reads as true.
  elevation_lookup_complete?: boolean
  // Found rows left out of `destinations` because a row of the caller's own
  // list stands at the same coordinate (#1129): the area found them too.
  also_found?: DiscoveredDestination[]
}

// One satellite fire detection from GET /api/fire-activity (#799): a hot pixel
// VIIRS or MODIS flagged, as NASA FIRMS reported it. `acquired` is an instant
// in ISO 8601 UTC rather than an age, because the browser colours by its own
// clock and the age moves while the map is open.
export interface FireDetectionProps {
  acquired: string
  instrument: 'VIIRS' | 'MODIS'
  satellite: string
  confidence: string
  frp: number | null
}

// The route's answer: Point features, plus `fetched_at`, when the pod last
// fetched from FIRMS (a foreign member the map does not read).
export interface FireActivityResponse extends FeatureCollection<Point, FireDetectionProps> {
  fetched_at?: number
}
