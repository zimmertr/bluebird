from typing import Any, Literal

from fastapi import APIRouter, Response
from pydantic import BaseModel, Field

from app import ratelimit
from app.limits import MAX_ANALYZE_DESTINATION_HOURS
from app.model_domains import DOMAINS
from app.models import (
    ARCHIVE_DATA_DAYS,
    DEFAULT_FORECAST_MODEL,
    FUTURE_LIMIT_SLACK_DAYS,
    MAX_ANALYZE_PEAKS,
    MAX_LIMIT,
    MAX_POLYGON_AREA_KM2,
    MAX_POLYGON_POINTS,
    MAX_REQUEST_BYTES,
    MIN_LIMIT,
    MODEL_INFO,
    PAST_DATA_DAYS,
    PAST_LIMIT_SLACK_DAYS,
    SortBy,
)
from app.open_meteo_sources import SOURCES as OPEN_METEO_SOURCES
from app.open_meteo_sources import OpenMeteoSource
from app.routes.analyze import API_KEY_HEADER
from app.services import places
from app.services.air_quality import MAX_FORECAST_DAYS as AQI_FORECAST_DAYS
from app.services.openmeteo_weight import FREE_TIER_HOURLY_CALLS
from app.services.osm import IMPLEMENTED_TYPES
from app.services.usfs_coverage import COVERAGE_FOR as CLOSURE_COVERAGE
from app.services.wfigs_coverage import COVERAGE as WILDFIRE_COVERAGE

router = APIRouter()


class DataSource(BaseModel):
    """One upstream Bluebird Forecast depends on."""

    name: str
    url: str
    provides: str


class RateLimits(BaseModel):
    """Per-client request pacing on the expensive endpoints.

    Enforced across every backend instance while the deployment's shared
    cache is up, and per backend instance otherwise, where behind a
    multi-replica deployment the effective ceiling is roughly the number shown
    times the replica count. Requests past a limit receive 429 with a
    `Retry-After` header.
    """

    analyze_per_minute: int = Field(
        description=(
            "Sustained `POST /api/analyze` + `/api/analyze/stream` requests "
            "allowed per client address per minute (the two share one "
            "bucket). 0 means the limit is disabled."
        )
    )
    analyze_burst: int = Field(
        description=(
            "How many analyze requests an idle client can send back-to-back "
            "before the per-minute pace applies."
        )
    )
    destinations_per_minute: int = Field(
        description=(
            "Sustained `POST /api/destinations` requests per client address "
            "per minute. Its own bucket: discovery is one map query with no "
            "forecasts, so it does not spend the analyze budget. 0 means the "
            "limit is disabled."
        )
    )
    destinations_burst: int = Field(
        description=(
            "How many destinations requests an idle client can send "
            "back-to-back before the per-minute pace applies."
        )
    )
    geocode_per_minute: int = Field(
        description=(
            "Sustained `GET /api/geocode` requests per client address per "
            "minute. 0 means the limit is disabled."
        )
    )
    geocode_burst: int = Field(
        description=(
            "How many geocode requests an idle client can send back-to-back "
            "before the per-minute pace applies."
        )
    )
    wildfires_per_minute: int = Field(
        description=(
            "Sustained `GET /api/wildfires` requests per client address per "
            "minute. Among the loosest buckets, because it answers from a "
            "snapshot this instance already holds and reaches no upstream. 0 "
            "means the limit is disabled."
        )
    )
    wildfires_burst: int = Field(
        description=(
            "How many wildfire requests an idle client can send back-to-back "
            "before the per-minute pace applies. Sized for a map pan, which "
            "refetches on a 400 ms debounce."
        )
    )
    smoke_per_minute: int = Field(
        description=(
            "Sustained `GET /api/smoke` requests per client address per minute. "
            "As loose as the wildfire bucket and for the same reason: it answers "
            "from a snapshot this instance already holds and reaches no "
            "upstream. 0 means the limit is disabled."
        )
    )
    smoke_burst: int = Field(
        description=(
            "How many smoke requests an idle client can send back-to-back "
            "before the per-minute pace applies."
        )
    )
    avalanche_per_minute: int = Field(
        description=(
            "Sustained `GET /api/avalanche` requests per client address per "
            "minute. It answers from a snapshot this instance already holds "
            "and reaches no upstream. 0 means the limit is disabled."
        )
    )
    avalanche_burst: int = Field(
        description=(
            "How many avalanche danger requests an idle client can send "
            "back-to-back before the per-minute pace applies."
        )
    )
    closures_per_minute: int = Field(
        description=(
            "Sustained `GET /api/closures` requests per client address per "
            "minute. As loose as the wildfire bucket and for the same reason: "
            "it answers from a snapshot this instance already holds and "
            "reaches no upstream. Both closure layers share it. 0 means the "
            "limit is disabled."
        )
    )
    closures_burst: int = Field(
        description=(
            "How many closure requests an idle client can send back-to-back "
            "before the per-minute pace applies. Sized for a map pan with both "
            "closure layers on."
        )
    )
    landmarks_per_minute: int = Field(
        description=(
            "Sustained `GET /api/landmarks` requests per client address per "
            "minute. As loose as the wildfire bucket and for the same reason: "
            "it answers from the places table and reaches no upstream. 0 means "
            "the limit is disabled."
        )
    )
    landmarks_burst: int = Field(
        description=(
            "How many landmark requests an idle client can send back-to-back "
            "before the per-minute pace applies. Sized for a map pan, which "
            "refetches on a 400 ms debounce from zoom 11 up."
        )
    )
    snow_depth_per_minute: int = Field(
        description=(
            "Sustained `POST /api/snow-depth` requests per client address per "
            "minute. It answers from the database alone and the app asks once "
            "per analysis. 0 means the limit is disabled."
        )
    )
    snow_depth_burst: int = Field(
        description=(
            "How many snow depth requests an idle client can send back-to-back "
            "before the per-minute pace applies."
        )
    )
    fire_activity_per_minute: int = Field(
        description=(
            "Sustained `GET /api/fire-activity` requests per client address per "
            "minute. As loose as the wildfire bucket and for the same reason: "
            "it answers from a snapshot this instance already holds and "
            "reaches no upstream. 0 means the limit is disabled."
        )
    )
    fire_activity_burst: int = Field(
        description=(
            "How many fire activity requests an idle client can send "
            "back-to-back before the per-minute pace applies. Sized for a map "
            "pan, which refetches on a 400 ms debounce."
        )
    )
    reports_per_minute: int = Field(
        description=(
            "Sustained `POST /api/reports` requests per client address per "
            "minute. The app sends one per run and one per map load, and a "
            "report reaches nothing but a counter. 0 means the limit is disabled."
        )
    )
    reports_burst: int = Field(
        description=(
            "How many reports an idle client can send back-to-back before the "
            "per-minute pace applies."
        )
    )


class ForecastModelInfo(BaseModel):
    """One selectable weather model, and how far it reaches."""

    id: str = Field(description="Value to send as `forecast_model`.")
    label: str = Field(description="Human-readable name, as the picker shows it.")
    summary: str = Field(
        description=(
            "Why to choose this model, written for someone planning a trip "
            "rather than for a meteorologist: what it is best at, then what "
            "it blends in. Most entries fold a fine regional grid into a "
            "coarse global one for roughly two days, which is why "
            "`finest_grid_km` and `forecast_hours` do not describe the same "
            "moment. The blend clause names only what is added, never the "
            "headline model, since several labels are named after one of "
            "their own parts. No model here blends across agencies."
        )
    )
    finest_grid_km: float = Field(
        description=(
            "The finest grid this model offers anywhere, in kilometres. For "
            "the `*_seamless` blends that is their regional component, not "
            "their global one, so it describes the model at its best rather "
            "than everywhere: where the fine grid lands is in `summary`."
        )
    )
    forecast_hours: int = Field(
        description=(
            "How many hours ahead of now this model still has data for, as a "
            "floor. Distinct from `limits.max_future_days`, which is the hard "
            "edge the API refuses past: within that edge, a model simply stops, "
            "returning nulls for hours beyond its own reach rather than an "
            "error. A model's usable lead shrinks as its last run ages and "
            "jumps back when the next lands, so this sits under the trough "
            "rather than on any single reading."
        )
    )
    regional: bool = Field(
        description=(
            "True for a model run over part of the world rather than all of "
            "it. A request naming one is rejected with 400 if any destination "
            "falls outside its grid — including destinations the caller never "
            "sees, since discovery happens server-side. `domain` is where that "
            "grid is."
        )
    )
    domain: dict[str, Any] | None = Field(
        description=(
            "Where a regional model has data, as a GeoJSON MultiPolygon in "
            "longitude and latitude, or null for a model that covers the whole "
            "world. Drawn through the grid's outermost points, so a destination "
            "inside it is one the model answers for, and one outside it makes "
            "the request fail as `regional` describes. Static per release."
        )
    )
    blend: bool = Field(
        description=(
            "True for a model that serves a fine regional grid for the first "
            "day or two and a coarse global one after that, so one series "
            "changes model partway along. Published rather than left to be "
            "read off the `_seamless` suffix, which is a naming habit rather "
            "than a contract: this flag is the only reliable way to tell a "
            "blended product from a single-model one."
        )
    )
    default: bool = Field(
        description="True for the model used when `forecast_model` is omitted."
    )


class Limits(BaseModel):
    """Hard bounds every request is validated against."""

    max_polygon_area_km2: int = Field(
        description=(
            "Largest drawable search area, measured as a bounding-box "
            "approximation of the polygon. Larger areas are rejected with 422."
        )
    )
    max_destinations: int = Field(
        description=(
            "Ceiling on candidates in a single analysis, counting discovered and "
            "custom destinations together. Every candidate gets a real forecast, "
            "so this is what bounds upstream cost. Exceeding it fails loudly "
            "rather than silently truncating the ranking."
        )
    )
    min_limit: int = Field(description="Smallest accepted `limit`.")
    max_limit: int = Field(description="Largest accepted `limit`.")
    max_past_days: int = Field(
        description=(
            "How far back `start_datetime` may reach. The archive endpoint "
            "serves the history past `past_data_days`; this bound is "
            "`archive_days` plus slack, so a legitimate edge window is never "
            "falsely rejected."
        )
    )
    max_future_days: int = Field(
        description=(
            "How far ahead `end_datetime` may reach. The weather API forecasts "
            "roughly 16 days; this bound carries the same slack."
        )
    )
    past_data_days: int = Field(
        description=(
            "Where the forecast endpoint's own data ends, and therefore the "
            "boundary between the two weather endpoints. A window older than "
            "this is answered from the archive instead, which changes what a "
            "row can carry: the archive names no model and reports wind at "
            "10 m rather than at the destination's elevation. A window that "
            "starts older than this and ends inside it is served by both "
            "endpoints, joined at this boundary."
        )
    )
    archive_days: int = Field(
        description=(
            "How far back `start_datetime` may reach and still be answered with "
            "real numbers, through the archive endpoint. A deployment choice "
            "rather than a limit of the data, which runs decades deeper; the "
            "calendar in the app offers exactly this reach."
        )
    )
    aqi_forecast_days: int = Field(
        description=(
            "How far ahead air quality is available. The underlying CAMS model "
            "runs far shorter than the weather forecast, so `aqi_avg` and "
            "`aqi_max` come back null for hours past this horizon. An analysis "
            "never fails because of it."
        )
    )
    max_request_bytes: int = Field(
        description=(
            "Largest request body accepted, in bytes. A larger one is answered "
            "413 before it is read, whether it declares a `Content-Length` or "
            "arrives chunked. Sized so the largest request the schema allows "
            "fits beneath it."
        )
    )
    max_polygon_points: int = Field(
        description=(
            "Most positions a polygon's outer ring may carry, counting the "
            "closing repeat of the first position. A longer ring is rejected "
            "with 422."
        )
    )
    max_destination_hours: int = Field(
        description=(
            "Ceiling on candidates times window hours in a single analysis, "
            "with or without an Open-Meteo key. Every candidate's hourly "
            "forecast is held until the response is built, so this is what "
            "bounds the memory one analysis takes. An analysis past it is "
            "refused with 400 before any forecast is fetched, and the refusal's "
            "`limit` is the most destinations its window can take."
        )
    )
    open_meteo_hourly_calls: int = Field(
        description=(
            "Open-Meteo's free-tier budget for one hour, per IP address, in "
            "weighted calls: one location in a request is one call, times a "
            "factor for a window longer than 14 days or more than 10 "
            "variables. The web app fetches forecasts from the visitor's own "
            "address, and an analysis that costs more than this cannot finish "
            "inside the hour. This deployment does not enforce it: its own "
            "pacer meters minutes, and a request carrying an Open-Meteo key "
            "spends that key's quota, which this does not describe."
        )
    )
    rate: RateLimits = Field(
        description=(
            "Per-client request pacing. Unlike the bounds above, exceeding "
            "these is not a request error: the same request succeeds once "
            "`Retry-After` has elapsed."
        )
    )


class Coverage(BaseModel):
    """Where each map layer's data has meaning, as GeoJSON MultiPolygon geometries.

    The same outlines ride every `/api/wildfires` and `/api/closures` response
    beside the data they qualify. Published here too so a client can tell,
    before it fetches any layer, whether its view is somewhere the layer
    could draw anything: outside an outline an empty layer means "not
    covered", never "nothing there". Static per release; the closure
    response's copy may be narrower when a regional feed is failing.
    """

    wildfires: dict[str, Any] = Field(
        description=(
            "The area WFIGS covers: a coarse (±50 km, biased outward) outline "
            "of the United States, with Alaska split at the antimeridian so no "
            "ring wraps 180°."
        )
    )
    area_closures: dict[str, Any] = Field(
        description=(
            "The area the Forest Service closure order feeds cover, with "
            "every regional feed answering: Regions 3, 4 and 6, as coarse "
            "outlines biased about 0.2° outward on land."
        )
    )
    trail_closures: dict[str, Any] = Field(
        description=(
            "The area the closed trail, road and site feed covers: Region 6, "
            "Oregon and Washington, as one coarse outline."
        )
    )


class CapabilitiesResponse(BaseModel):
    """What this deployment can do, and the bounds it enforces."""

    destination_types: list[str] = Field(
        description=(
            "Destination types this deployment can discover, and exactly the "
            "values a request may send in `destination_types`. Narrower than "
            "the `DestinationType` enum, which also models types that are not "
            "yet discoverable, and `custom`, which names rows the caller "
            "supplies in `custom_destinations` rather than something to go and "
            "find."
        )
    )
    sort_keys: list[str] = Field(
        description="Accepted values for `sort_by`, usable with `sort_desc`."
    )
    forecast_models: list[ForecastModelInfo] = Field(
        description=(
            "Accepted values for `forecast_model`, best first. Models disagree "
            "with each other, so which one answered is part of what a number "
            "means.\n\n"
            "The order is this deployment's editorial ranking for mountain "
            "terrain, not a sort on any field below — grid spacing over complex "
            "terrain is weighted above forecast length, so it is roughly the "
            "reverse of ordering by `forecast_hours`. Render it as given."
        )
    )
    api_key_header: str = Field(
        description=(
            "The request header that carries an Open-Meteo API key on the "
            "analyze routes. The public deployment requires it there and "
            "forwards the key to Open-Meteo, so the request spends the "
            "caller's quota."
        )
    )
    discovery_source: Literal["places", "overpass"] = Field(
        description=(
            "Where discovery answers from right now. `places` while this "
            "deployment's own copy of OpenStreetMap has completed a fill and "
            "can answer, so a search costs no upstream call; `overpass` while "
            "it has none, has not finished its first fill, or cannot be "
            "reached, so every search asks the donated Overpass API. Checked "
            "at most once a minute and cached for a minute, and one search can "
            "still fall back to Overpass if its connection drops, so it is how "
            "discovery will most likely answer rather than a promise."
        )
    )
    open_meteo_sources: list[OpenMeteoSource] = Field(
        description=(
            "Where a client asks for forecasts, in the order to ask them: this "
            "deployment's own copies of Open-Meteo first, when it runs any, and "
            "Open-Meteo's public hosts last, which are always listed. A client "
            "moves to the next source that answers the same endpoint when one "
            "fails, times out or refuses for quota."
        )
    )
    limits: Limits
    coverage: Coverage
    data_sources: list[DataSource]


@router.get(
    "/capabilities",
    response_model=CapabilitiesResponse,
    tags=["metadata"],
    summary="Describe supported features and enforced limits",
    description=(
        "Everything a client needs to build a valid request without hardcoding "
        "constants or scraping the docs. Every value is read from the same "
        "constants the validators enforce, so this can never drift from actual "
        "behavior."
    ),
)
async def capabilities(response: Response) -> CapabilitiesResponse:
    # Every visitor fetches this once on load, and it answers the same bytes to
    # all of them until a deploy changes a constant. A minute of freshness is
    # what turns that into one round trip per pod rather than one per visitor,
    # at the edge as well as in the browser.
    #
    # Staleness costs nothing here: the numbers only ever bound what the client
    # offers, the server enforces the real ones on every request anyway, and a
    # deployment where this fetch fails outright already falls back to compiled
    # constants (#152). `GET /api/version` deliberately does NOT take a header
    # of its own — the SPA never calls it, so there is no round trip to save,
    # and its one reader is a person asking which build is live right now.
    #
    # The cache middleware sets a header only where a response carries none
    # (#354), so this value survives it.
    response.headers["Cache-Control"] = "public, max-age=60"
    # Exactly IMPLEMENTED_TYPES, so every value published here round-trips: a
    # client that sends back what it was told is never refused. `custom` is
    # deliberately absent, because both request validators reject it — custom
    # destinations arrive in `custom_destinations` and never touch Overpass, so
    # naming one here would advertise a value that answers 422.
    types = sorted(t.value for t in IMPLEMENTED_TYPES)
    return CapabilitiesResponse(
        destination_types=types,
        sort_keys=[s.value for s in SortBy],
        # As declared in MODEL_INFO, not sorted. That order is an editorial
        # ranking for this app's terrain and cannot be derived from any field
        # here — reach in particular would invert it, putting the coarsest
        # global models above a 2.5 km one.
        forecast_models=[
            ForecastModelInfo(
                id=model.value,
                label=info.label,
                summary=info.summary,
                finest_grid_km=info.finest_grid_km,
                forecast_hours=info.forecast_hours,
                regional=info.regional,
                blend=info.blend,
                domain=DOMAINS.get(model),
                default=model is DEFAULT_FORECAST_MODEL,
            )
            for model, info in MODEL_INFO.items()
        ],
        # Read from the analyze route's own constant, so the name a client is
        # told to send is the name the route reads.
        api_key_header=API_KEY_HEADER,
        # The rule `places.discover` reads before it answers a ring, so the
        # browser counts a ring ahead of Analyze only where the count costs no
        # Overpass call (#803). It answers False on every way the database can
        # be missing, never an error.
        discovery_source="places" if await places.is_filled() else "overpass",
        # Read once at import from OPEN_METEO_MIRRORS, the same list the
        # page's connect-src was built from, so nothing published is blocked.
        open_meteo_sources=list(OPEN_METEO_SOURCES),
        limits=Limits(
            max_polygon_area_km2=MAX_POLYGON_AREA_KM2,
            max_destinations=MAX_ANALYZE_PEAKS,
            min_limit=MIN_LIMIT,
            max_limit=MAX_LIMIT,
            max_past_days=PAST_LIMIT_SLACK_DAYS,
            max_future_days=FUTURE_LIMIT_SLACK_DAYS,
            past_data_days=PAST_DATA_DAYS,
            archive_days=ARCHIVE_DATA_DAYS,
            aqi_forecast_days=AQI_FORECAST_DAYS,
            max_request_bytes=MAX_REQUEST_BYTES,
            max_polygon_points=MAX_POLYGON_POINTS,
            max_destination_hours=MAX_ANALYZE_DESTINATION_HOURS,
            open_meteo_hourly_calls=FREE_TIER_HOURLY_CALLS,
            # Read from the live limiter instances, not the env constants, so
            # what this publishes is what enforcement actually counts.
            rate=RateLimits(
                analyze_per_minute=ratelimit.client.ANALYZE_LIMITER.per_minute,
                analyze_burst=ratelimit.client.ANALYZE_LIMITER.burst,
                destinations_per_minute=ratelimit.client.DESTINATIONS_LIMITER.per_minute,
                destinations_burst=ratelimit.client.DESTINATIONS_LIMITER.burst,
                geocode_per_minute=ratelimit.client.GEOCODE_LIMITER.per_minute,
                geocode_burst=ratelimit.client.GEOCODE_LIMITER.burst,
                wildfires_per_minute=ratelimit.client.WILDFIRES_LIMITER.per_minute,
                wildfires_burst=ratelimit.client.WILDFIRES_LIMITER.burst,
                smoke_per_minute=ratelimit.client.SMOKE_LIMITER.per_minute,
                smoke_burst=ratelimit.client.SMOKE_LIMITER.burst,
                avalanche_per_minute=ratelimit.client.AVALANCHE_LIMITER.per_minute,
                avalanche_burst=ratelimit.client.AVALANCHE_LIMITER.burst,
                closures_per_minute=ratelimit.client.CLOSURES_LIMITER.per_minute,
                closures_burst=ratelimit.client.CLOSURES_LIMITER.burst,
                landmarks_per_minute=ratelimit.client.LANDMARKS_LIMITER.per_minute,
                landmarks_burst=ratelimit.client.LANDMARKS_LIMITER.burst,
                snow_depth_per_minute=ratelimit.client.SNOW_DEPTH_LIMITER.per_minute,
                snow_depth_burst=ratelimit.client.SNOW_DEPTH_LIMITER.burst,
                fire_activity_per_minute=ratelimit.client.FIRE_ACTIVITY_LIMITER.per_minute,
                fire_activity_burst=ratelimit.client.FIRE_ACTIVITY_LIMITER.burst,
                reports_per_minute=ratelimit.client.REPORTS_LIMITER.per_minute,
                reports_burst=ratelimit.client.REPORTS_LIMITER.burst,
            ),
        ),
        # The same static geometries the overlay routes ride, read from the
        # modules that own them, so the outline a client greys a layer on is
        # the outline the layer's own answer carries.
        coverage=Coverage(
            wildfires=WILDFIRE_COVERAGE,
            area_closures=CLOSURE_COVERAGE["area"],
            trail_closures=CLOSURE_COVERAGE["trail"],
        ),
        data_sources=[
            DataSource(
                name="OpenStreetMap",
                url="https://www.openstreetmap.org/copyright",
                provides=(
                    "Named destinations inside the polygon, from a copy the server "
                    "keeps current daily, or the Overpass API when that copy cannot "
                    "answer"
                ),
            ),
            DataSource(
                name="Open-Meteo",
                url="https://open-meteo.com",
                provides="Hourly precipitation, temperature, and wind forecasts",
            ),
            DataSource(
                name="Open-Meteo Historical Weather",
                url="https://open-meteo.com/en/docs/historical-weather-api",
                provides=(
                    "Hourly precipitation, temperature, and wind for windows "
                    "older than limits.past_data_days"
                ),
            ),
            DataSource(
                name="Open-Meteo Air Quality",
                url="https://open-meteo.com/en/docs/air-quality-api",
                provides="Hourly US AQI, combined across EPA pollutants",
            ),
            DataSource(
                name="Nominatim",
                url="https://nominatim.org",
                provides="Place search behind GET /api/geocode",
            ),
            DataSource(
                name="NIFC WFIGS",
                url="https://data-nifc.opendata.arcgis.com",
                provides="Active US wildfire perimeters behind GET /api/wildfires",
            ),
            DataSource(
                name="US Forest Service",
                url="https://www.fs.usda.gov/",
                provides="Regions 3, 4 and 6 closure orders behind GET /api/closures",
            ),
            DataSource(
                name="NOAA HMS",
                url="https://www.ospo.noaa.gov/Products/land/hms.html",
                provides="Analyst-traced smoke plumes behind GET /api/smoke",
            ),
            DataSource(
                name="avalanche.org",
                url="https://avalanche.org/",
                provides="US avalanche danger ratings behind GET /api/avalanche",
            ),
            DataSource(
                name="NASA FIRMS",
                url="https://earthdata.nasa.gov/firms",
                provides="VIIRS and MODIS fire detections behind GET /api/fire-activity",
            ),
            DataSource(
                name="NOAA NOHRSC SNODAS",
                url="https://nsidc.org/data/g02158",
                provides="Today's snow depth per destination, from the 1 km SNODAS grid",
            ),
        ],
    )
