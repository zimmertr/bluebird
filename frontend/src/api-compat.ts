// What binds the hand-written wire types to the API they describe (issue #154).
//
// `types.ts` mirrors the backend's Pydantic models by hand, which reads better
// at every call site than the generated names do and drifts the moment someone
// renames a field on the other side. `api-schema.d.ts` is generated from the
// committed `backend/openapi.json` (`npm run generate:api`, and CI fails a
// stale copy), so this file is the only place the two meet: every assertion
// below fails the typecheck when the schema moves out from under the mirror.
//
// It cannot catch everything, and the issue is explicit about that: a request
// that simply never sends an optional field is still legal TypeScript. What it
// does catch is a renamed, retyped, removed or newly required field, a changed
// enum member, and a schema the frontend has never looked at.
//
// Read the direction of each assertion as the direction the data travels. A
// REQUEST must be something the server accepts, so the app's type is asserted
// assignable to the schema's. A RESPONSE must be something the app can read,
// so the schema's type is asserted assignable to the app's. Where only one
// direction is honest, the comment says why.
import type { components } from './api-schema'
import type { DiscoverySource } from './hooks/useCapabilities'
import type { PreviewInfo } from './hooks/usePreview'
import type { LandmarkResponse } from './utils/landmarks'
import type {
  AnalyzeRequest,
  AnalyzeResponse,
  DestinationResult,
  DestinationType,
  DestinationsRequest,
  DestinationsResponse,
  DiscoveredDestination,
  DiscoveryType,
  FireActivityResponse,
  FireDetectionProps,
  HourlySeries,
  RefusalFields,
  RunReport,
  OpenMeteoSource,
  SnowDepthRequest,
  SnowDepthResponse,
  SortBy,
} from './types'

type Schema = components['schemas']

/**
 * Fails the typecheck when T is not `true`. The diagnostic is TypeScript's own
 * ("Type 'false' does not satisfy the constraint 'true'"), so the name each
 * assertion is declared under is what says which promise broke.
 */
type Assert<T extends true> = T

/** Assignability, tuple-wrapped so a union or `never` is compared whole. */
type Extends<A, B> = [A] extends [B] ? true : false

/**
 * Mutual assignability — the standard invariant-position trick, which is
 * stricter than `Extends` both ways: it separates `string` from a union of
 * string literals, so a dropped enum member cannot pass.
 */
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

/**
 * Fields the browser fills in itself, which therefore have no schema to match.
 *
 * `series_times` pins a searched place's own forecast onto the active grid,
 * and `wind_dir_deg` is the bearing the map's playback arrows read: the
 * backend fetches neither, because nothing it computes uses them. Named once
 * and dropped wherever they appear, so the exemption is one list rather than
 * an `Omit` at each assertion that could quietly grow.
 */
type ClientOnly =
  | 'series_times'
  | 'wind_dir_deg'
  | 'terrain_ft'
  | 'snow_depth_in'
  // The score and its best stretch, laid on the held field by `scoreRows`.
  | 'score'
  | 'best_start_ms'
  | 'best_end_ms'
  | 'score_exact'
  | 'score_raw_lost'
  | 'score_hours'
  | 'score_lit'
  | 'score_lost'
  | 'ahead'

/**
 * A type as it travels on the wire: client-only fields dropped, and every
 * remaining property required, at every depth.
 *
 * Optionality is deliberately not compared, because the two sides mean
 * different things by `?`. The response schemas mark every field required,
 * since the serializer sends each one, while a `?` in `types.ts` is the app's
 * own choice about what it may read rather than a claim about the wire.
 * Levelling both sides compares the value types, which is where a rename or a
 * retype shows up; the `*FieldsExist` assertions are what hold the key sets
 * themselves together.
 *
 * `-?` drops the optional marker; `Exclude<…, undefined>` is what drops the
 * `| undefined` it leaves behind, which a mapped type only does on its own when
 * it maps `keyof T` whole and this one subtracts from it.
 */
type Wire<T> = T extends (infer E)[]
  ? Wire<E>[]
  : T extends object
    ? { [K in Exclude<keyof T, ClientOnly>]-?: Wire<Exclude<T[K], undefined>> }
    : T

// ---------------------------------------------------------------------------
// Enumerations. Both directions, so a renamed member fails from either side.
// ---------------------------------------------------------------------------

export type SortKeysMatchTheSchema = Assert<Equal<SortBy, Schema['SortBy']>>

export type DestinationTypesMatchTheSchema = Assert<
  Equal<DestinationType, Schema['DestinationType']>
>

// `custom` is the wire form of a CSV-only request rather than something
// discovery can find, so it is the one member the picker never offers. A type
// added to the backend enum lands here first, which is the reminder the
// add-destination-type checklist is for.
export type DiscoveryTypesAreTheRest = Assert<
  Equal<DiscoveryType, Exclude<Schema['DestinationType'], 'custom'>>
>

// ---------------------------------------------------------------------------
// Requests: what the app sends must be what the route accepts.
// ---------------------------------------------------------------------------

export type AnalyzeRequestFieldsExist = Assert<
  Extends<keyof AnalyzeRequest, keyof Schema['AnalyzeRequest']>
>

// `forecast_model` is the one field the app deliberately types wider than the
// schema: the ids come from GET /api/capabilities at runtime, so the picker
// must be able to send an id this build's snapshot does not list. The honest
// assertion is the other way round — every id the schema names is a value the
// request accepts — and it is what fails if the field ever stops being a
// string.
export type AnalyzeRequestIsAccepted = Assert<
  Extends<Omit<AnalyzeRequest, 'forecast_model'>, Omit<Schema['AnalyzeRequest'], 'forecast_model'>>
>

export type ForecastModelIdsAreSendable = Assert<
  Extends<Schema['ForecastModel'], AnalyzeRequest['forecast_model']>
>

export type DestinationsRequestFieldsExist = Assert<
  Extends<keyof DestinationsRequest, keyof Schema['DestinationsRequest']>
>

export type DestinationsRequestIsAccepted = Assert<
  Extends<DestinationsRequest, Schema['DestinationsRequest']>
>

// ---------------------------------------------------------------------------
// Responses: what the route returns must be what the app can read.
// ---------------------------------------------------------------------------

export type AnalyzeResponseFieldsExist = Assert<
  Extends<keyof AnalyzeResponse, keyof Schema['AnalyzeResponse']>
>

export type AnalyzeResponseIsReadable = Assert<
  Extends<Wire<Schema['AnalyzeResponse']>, Wire<AnalyzeResponse>>
>

export type DestinationResultFieldsExist = Assert<
  Extends<Exclude<keyof DestinationResult, ClientOnly>, keyof Schema['DestinationResult']>
>

export type DestinationResultIsReadable = Assert<
  Extends<Wire<Schema['DestinationResult']>, Wire<DestinationResult>>
>

export type HourlySeriesFieldsExist = Assert<
  Extends<Exclude<keyof HourlySeries, ClientOnly>, keyof Schema['HourlySeries']>
>

export type HourlySeriesIsReadable = Assert<
  Extends<Wire<Schema['HourlySeries']>, Wire<HourlySeries>>
>

export type DestinationsResponseFieldsExist = Assert<
  Extends<keyof DestinationsResponse, keyof Schema['DestinationsResponse']>
>

export type DestinationsResponseIsReadable = Assert<
  Extends<Wire<Schema['DestinationsResponse']>, Wire<DestinationsResponse>>
>

export type DiscoveredDestinationFieldsExist = Assert<
  Extends<keyof DiscoveredDestination, keyof Schema['DiscoveredDestination']>
>

export type DiscoveredDestinationIsReadable = Assert<
  Extends<Wire<Schema['DiscoveredDestination']>, Wire<DiscoveredDestination>>
>

export type PreviewConfigMatchesTheBanner = Assert<Equal<PreviewInfo, Schema['PreviewConfig']>>

export type ConfigResponseCarriesThePreview = Assert<
  Extends<Wire<Schema['ConfigResponse']>['preview'], PreviewInfo>
>

// ---------------------------------------------------------------------------
// Error bodies. `readErrorBody` in utils/analysis/analysisPipeline.ts reads three shapes off one
// response: a hand-raised error's string `detail`, a validation error's array
// of per-field objects, and the structured refusal fields that ride on an
// over-limit 400.
// ---------------------------------------------------------------------------

export type ErrorDetailIsAString = Assert<Extends<Schema['ErrorResponse']['detail'], string>>

export type RefusalDetailIsAString = Assert<Extends<Schema['AnalysisRefusal']['detail'], string>>

export type ValidationDetailCarriesMessages = Assert<
  Extends<NonNullable<Schema['HTTPValidationError']['detail']>, { msg: string }[]>
>

export type RefusalFieldsExist = Assert<
  Extends<keyof RefusalFields, keyof Schema['AnalysisRefusal']>
>

export type RefusalFieldsAreReadable = Assert<
  Extends<Wire<Pick<Schema['AnalysisRefusal'], keyof RefusalFields>>, Wire<RefusalFields>>
>

// ---------------------------------------------------------------------------
// Capabilities. `useCapabilities.ts` parses this body out of `unknown`, field
// by field, so there is no mirror type to compare — what these assert is what
// that parser assumes, which nothing else checks. A `typeof` guard against a
// renamed or retyped field falls back silently, which is the failure mode
// worth a compile error.
// ---------------------------------------------------------------------------

export type CapabilitiesCarryLimitsAndModels = Assert<
  Extends<
    Schema['CapabilitiesResponse'],
    { limits: Schema['Limits']; forecast_models: Schema['ForecastModelInfo'][] }
  >
>

// The outlines the Layers menu greys its rows on (#676): `parseCoverage`
// keeps each only when it is a MultiPolygon, so a renamed member would fall
// back to greying nothing.
export type CapabilitiesCarryCoverage = Assert<
  Extends<
    Schema['CapabilitiesResponse'],
    {
      coverage: {
        wildfires: Record<string, unknown>
        area_closures: Record<string, unknown>
        trail_closures: Record<string, unknown>
      }
    }
  >
>

export type ParsedLimitsAreNumbers = Assert<
  Extends<
    Schema['Limits'],
    {
      max_destinations: number
      max_limit: number
      max_polygon_area_km2: number
      archive_days: number
      open_meteo_hourly_calls: number
    }
  >
>

// Where discovery answers from (#803). `parseCapabilities` reads only the word
// `places` and treats everything else as Overpass, so a renamed member or a
// changed word would silently stop every count ahead of Analyze.
export type CapabilitiesCarryDiscoverySource = Assert<
  Equal<Schema['CapabilitiesResponse']['discovery_source'], DiscoverySource>
>

// The weather sources (record 0345). `parseSources` keeps a published entry
// only when it has this shape, so a renamed URL member would quietly leave the
// browser on the public hosts alone.
export type OpenMeteoSourceIsParsed = Assert<Equal<Wire<OpenMeteoSource>, Wire<Schema['OpenMeteoSource']>>>
export type CapabilitiesCarrySources = Assert<
  Extends<Schema['CapabilitiesResponse'], { open_meteo_sources: Schema['OpenMeteoSource'][] }>
>

export type ParsedModelFieldsAreRead = Assert<
  Extends<
    Schema['ForecastModelInfo'],
    {
      id: string
      label: string
      summary: string
      finest_grid_km: number
      forecast_hours: number
      regional: boolean
      default: boolean
      // Kept only as a MultiPolygon, so a renamed member would leave every
      // regional model with no domain and the gate with nothing to refuse.
      domain: Record<string, unknown> | null
    }
  >
>

// The one foreign member the map reads off the fire snapshot: what WFIGS can
// see, so a destination outside it reads N/A rather than all-clear (#256).
export type WildfireCoverageIsPublished = Assert<
  Extends<'coverage', keyof Schema['WildfireCollection']>
>

// The same member on the closure snapshot, which the closure check reads so a
// destination outside the area feeds' eight states reads N/A in the file's
// Closure column rather than open (#550, #551).
export type ClosureCoverageIsPublished = Assert<
  Extends<'coverage', keyof Schema['ClosureCollection']>
>

// The trailhead and crag markers (#734, #760). The schema declares the
// feature bag free-form, so what can be held is the envelope `fetchLandmarks`
// checks before it draws and the `fetched_at` its type names. A marker's
// properties are pinned by the route's test in backend/tests/test_places.py.
export type LandmarkEnvelopeIsReadable = Assert<
  Extends<
    Pick<Schema['LandmarkCollection'], 'type' | 'fetched_at'>,
    Required<Pick<LandmarkResponse, 'type' | 'fetched_at'>>
  >
>

// The satellite fire detections (#799). The schema types every property, so
// the hand-written props are held to it in the direction the data travels,
// and so is the envelope `fetchFireActivity` reads before it draws.
export type FireDetectionPropsAreReadable = Assert<
  Extends<Schema['FireDetectionProperties'], FireDetectionProps>
>
export type FireActivityEnvelopeIsReadable = Assert<
  Extends<
    Pick<Schema['FireActivityCollection'], 'type' | 'fetched_at'>,
    Required<Pick<FireActivityResponse, 'type' | 'fetched_at'>>
  >
>
export type FireDetectionGeometryIsAPoint = Assert<
  Extends<Schema['FireDetection']['geometry']['type'], FireActivityResponse['features'][number]['geometry']['type']>
>

// The snow depth route (#849): the body the browser sends, and the answer it
// reads, in the direction each travels.
export type SnowDepthRequestIsAccepted = Assert<
  Extends<Wire<SnowDepthRequest>, Wire<Schema['SnowDepthRequest']>>
>
export type SnowDepthResponseIsReadable = Assert<
  Extends<Wire<Schema['SnowDepthResponse']>, Wire<SnowDepthResponse>>
>

// The run report (record 0339): the body the browser sends. Its `model` is
// the request's own `forecast_model`, typed as wide for the same reason.
export type RunReportIsAccepted = Assert<
  Extends<Wire<Omit<RunReport, 'model'>>, Wire<Omit<Schema['RunReport'], 'model'>>>
>
export type RunReportModelsAreSent = Assert<Extends<Schema['ForecastModel'], NonNullable<RunReport['model']>>>

// ---------------------------------------------------------------------------
// Every schema is accounted for. A model added to the backend fails this until
// it is either asserted above or listed as unmirrored with a reason, which is
// the whole point: the frontend should learn about a new contract from the
// typecheck rather than from a bug report.
// ---------------------------------------------------------------------------

// `CustomDestination` and `GeoPolygon` appear here without an assertion of
// their own: they have no spelling on the wire outside the two request bodies,
// so the request assertions above already compare them.
type Mirrored =
  | 'AnalysisRefusal'
  | 'AnalyzeRequest'
  | 'AnalyzeResponse'
  | 'CapabilitiesResponse'
  | 'ClosureCollection'
  | 'ConfigResponse'
  | 'Coverage'
  | 'CustomDestination'
  | 'DestinationResult'
  | 'DestinationType'
  | 'DestinationsRequest'
  | 'DestinationsResponse'
  | 'DiscoveredDestination'
  | 'ErrorResponse'
  | 'FireActivityCollection'
  | 'FireDetection'
  | 'FireDetectionProperties'
  | 'ForecastModel'
  | 'ForecastModelInfo'
  | 'GeoPolygon'
  | 'HTTPValidationError'
  | 'HourlySeries'
  | 'LandmarkCollection'
  | 'Limits'
  | 'OpenMeteoSource'
  | 'PreviewConfig'
  | 'RunReport'
  | 'SnowDay'
  | 'SnowDepthAtPoint'
  | 'SnowDepthRequest'
  | 'SnowDepthResponse'
  | 'SnowPoint'
  | 'SortBy'
  | 'ValidationError'
  | 'WildfireCollection'

type Unmirrored =
  // Attribution for the providers, which the app carries itself in
  // utils/dataSources.ts because NOTICES.md transcribes that file.
  | 'DataSource'
  // The API's own way of saying "a point sample" or "a window". The SPA sends
  // two timestamps and lets the backend normalize them, so it never sets one.
  | 'ForecastMode'
  // Published so an API caller can pace itself. The browser reads the
  // response, not the ceiling.
  | 'RateLimits'
  // A GeoJSON Point, which the generated `geojson` types already spell; the
  // detection's geometry type is asserted above.
  | 'FirePoint'
  // Both overlays are drawn straight from GeoJSON, and the schema declares the
  // feature bag free-form, so there is nothing here to hold a property name
  // against. The exceptions are the fire and closure coverage members,
  // asserted above.
  | 'SmokeCollection'
  | 'AvalancheCollection'
  // Build identity, for humans and for the release probe. Nothing in the SPA
  // fetches it.
  | 'VersionResponse'
  // The machine-readable half of a failure (#325): a code a client branches
  // on and a retry hint. The SPA shows `detail`, the sentence written for a
  // person, and never branches on the code, so nothing here mirrors it.
  | 'ApiErrorInfo'
  | 'ErrorCode'

export type EverySchemaIsAccountedFor = Assert<Equal<keyof Schema, Mirrored | Unmirrored>>
