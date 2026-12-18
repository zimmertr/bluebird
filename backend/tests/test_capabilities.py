from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app import db, limits, ratelimit
from app.main import app
from app.model_domains import HRRR_DOMAIN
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
    AnalyzeRequest,
    DestinationsRequest,
    DestinationType,
    ForecastModel,
    SortBy,
)
from app.routes.analyze import API_KEY_HEADER
from app.services import places
from app.services.air_quality import MAX_FORECAST_DAYS
from app.services.openmeteo_weight import FREE_TIER_HOURLY_CALLS
from app.services.osm import IMPLEMENTED_TYPES
from app.services.usfs_coverage import COVERAGE_FOR
from app.services.wfigs_coverage import COVERAGE

client = TestClient(app)


def _capabilities() -> dict:
    response = client.get("/api/capabilities")
    assert response.status_code == 200
    return response.json()


def test_coverage_is_the_outline_each_layer_route_rides():
    # The Layers menu greys a row whose view lies wholly outside its layer's
    # outline, so the outline published here must be the one the layer's own
    # response carries, or the menu and the map could disagree about where a
    # layer can draw.
    assert _capabilities()["coverage"] == {
        "wildfires": COVERAGE,
        "area_closures": COVERAGE_FOR["area"],
        "trail_closures": COVERAGE_FOR["trail"],
    }
    assert _capabilities()["coverage"]["wildfires"]["type"] == "MultiPolygon"


def test_limits_mirror_the_constants_the_validators_enforce():
    # The endpoint's entire value is that a client can trust it instead of
    # hardcoding. A number here that differs from the enforced one is worse
    # than no endpoint at all, so compare the whole object rather than spot
    # checks: a newly added limit fails this until it is asserted too.
    assert _capabilities()["limits"] == {
        "max_polygon_area_km2": MAX_POLYGON_AREA_KM2,
        "max_destinations": MAX_ANALYZE_PEAKS,
        "min_limit": MIN_LIMIT,
        "max_limit": MAX_LIMIT,
        "max_past_days": PAST_LIMIT_SLACK_DAYS,
        "max_future_days": FUTURE_LIMIT_SLACK_DAYS,
        "past_data_days": PAST_DATA_DAYS,
        "archive_days": ARCHIVE_DATA_DAYS,
        "aqi_forecast_days": MAX_FORECAST_DAYS,
        "max_request_bytes": MAX_REQUEST_BYTES,
        "max_polygon_points": MAX_POLYGON_POINTS,
        "max_destination_hours": limits.MAX_ANALYZE_DESTINATION_HOURS,
        "open_meteo_hourly_calls": FREE_TIER_HOURLY_CALLS,
        # Rate limits come from the live limiter instances (patched off in
        # conftest), not env constants — value plumbing is asserted with real
        # numbers in test_ratelimit.py.
        "rate": {
            "analyze_per_minute": ratelimit.client.ANALYZE_LIMITER.per_minute,
            "analyze_burst": ratelimit.client.ANALYZE_LIMITER.burst,
            "destinations_per_minute": ratelimit.client.DESTINATIONS_LIMITER.per_minute,
            "destinations_burst": ratelimit.client.DESTINATIONS_LIMITER.burst,
            "geocode_per_minute": ratelimit.client.GEOCODE_LIMITER.per_minute,
            "geocode_burst": ratelimit.client.GEOCODE_LIMITER.burst,
            "wildfires_per_minute": ratelimit.client.WILDFIRES_LIMITER.per_minute,
            "wildfires_burst": ratelimit.client.WILDFIRES_LIMITER.burst,
            "smoke_per_minute": ratelimit.client.SMOKE_LIMITER.per_minute,
            "smoke_burst": ratelimit.client.SMOKE_LIMITER.burst,
            "avalanche_per_minute": ratelimit.client.AVALANCHE_LIMITER.per_minute,
            "avalanche_burst": ratelimit.client.AVALANCHE_LIMITER.burst,
            "closures_per_minute": ratelimit.client.CLOSURES_LIMITER.per_minute,
            "closures_burst": ratelimit.client.CLOSURES_LIMITER.burst,
            "landmarks_per_minute": ratelimit.client.LANDMARKS_LIMITER.per_minute,
            "landmarks_burst": ratelimit.client.LANDMARKS_LIMITER.burst,
            "snow_depth_per_minute": ratelimit.client.SNOW_DEPTH_LIMITER.per_minute,
            "snow_depth_burst": ratelimit.client.SNOW_DEPTH_LIMITER.burst,
            "fire_activity_per_minute": ratelimit.client.FIRE_ACTIVITY_LIMITER.per_minute,
            "fire_activity_burst": ratelimit.client.FIRE_ACTIVITY_LIMITER.burst,
            "reports_per_minute": ratelimit.client.REPORTS_LIMITER.per_minute,
            "reports_burst": ratelimit.client.REPORTS_LIMITER.burst,
        },
    }


def test_destination_types_are_the_discoverable_ones():
    # DestinationType models types Overpass cannot yet discover. Advertising one
    # would walk a caller straight into a 400, which is the exact confusion this
    # endpoint exists to remove.
    assert set(_capabilities()["destination_types"]) == {t.value for t in IMPLEMENTED_TYPES}


_POLYGON = {
    "type": "Polygon",
    "coordinates": [[[-121.5, 47.4], [-121.4, 47.4], [-121.4, 47.5], [-121.5, 47.5], [-121.5, 47.4]]],
}


def _with_types(model, types: list) -> dict:
    """The smallest valid body of either request type, carrying `types`."""
    body = {"polygon": _POLYGON, "destination_types": types}
    if model is AnalyzeRequest:
        now = datetime.now(UTC)
        body |= {"start_datetime": now, "end_datetime": now + timedelta(days=1)}
    return body


@pytest.mark.parametrize("model", [AnalyzeRequest, DestinationsRequest])
def test_every_advertised_destination_type_is_accepted_back(model):
    # The whole worth of this endpoint is that a client can send back what it
    # was told. `custom` used to be published here and rejected by both
    # validators, so the published list is checked against the validators
    # themselves rather than against the constant they share.
    advertised = _capabilities()["destination_types"]
    assert advertised
    accepted = model(**_with_types(model, advertised)).destination_types
    assert [t.value for t in accepted] == advertised


@pytest.mark.parametrize("model", [AnalyzeRequest, DestinationsRequest])
def test_custom_is_not_advertised_because_a_request_refuses_it(model):
    # The other half of the round trip: this value is absent from the list
    # precisely because sending it fails, so the reason is pinned here rather
    # than left as a comment.
    assert DestinationType.custom.value not in _capabilities()["destination_types"]
    with pytest.raises(ValidationError):
        model(**_with_types(model, [DestinationType.custom]))


def test_sort_keys_match_the_accepted_enum():
    assert _capabilities()["sort_keys"] == [s.value for s in SortBy]


def _request(**overrides) -> AnalyzeRequest:
    now = datetime.now(UTC)
    base = {
        "destination_types": [],
        "start_datetime": now,
        "end_datetime": now + timedelta(days=1),
        "custom_destinations": [{"name": "X", "latitude": 47.0, "longitude": -121.0}],
    }
    base.update(overrides)
    return AnalyzeRequest(**base)


def test_advertised_limit_ceiling_is_the_one_actually_enforced():
    # Ties the advertisement to real behavior. Asserting the payload against the
    # constant only proves the endpoint reads the right name; this proves the
    # validator agrees on what that name means.
    ceiling = _capabilities()["limits"]["max_limit"]
    assert _request(limit=ceiling).limit == ceiling
    with pytest.raises(ValidationError):
        _request(limit=ceiling + 1)


def test_advertised_limit_floor_is_the_one_actually_enforced():
    floor = _capabilities()["limits"]["min_limit"]
    assert _request(limit=floor).limit == floor
    with pytest.raises(ValidationError):
        _request(limit=floor - 1)


def test_data_sources_are_named_and_linked():
    sources = _capabilities()["data_sources"]
    assert sources
    for source in sources:
        assert source["name"]
        assert source["url"].startswith("https://")
        assert source["provides"]


def test_publishes_the_snow_grid_as_a_source():
    # A caller reading a snow depth has to be able to find out where the
    # number came from, and this is the only place the API says so.
    names = {source["name"] for source in _capabilities()["data_sources"]}
    assert "NOAA NOHRSC SNODAS" in names


def test_snowfall_and_snow_depth_are_both_rankable():
    # Snowfall replaced snow depth in #678, and depth came back beside it in
    # #849: one is the window's new snow, the other the snowpack on its days.
    keys = set(_capabilities()["sort_keys"])
    assert {"snowfall_total_in", "snowfall_avg_in_hr", "snowfall_min_in_hr", "snowfall_max_in_hr"} <= keys
    assert {"snow_depth_avg_in", "snow_depth_min_in", "snow_depth_max_in"} <= keys


def test_capabilities_is_documented_and_tagged():
    operation = app.openapi()["paths"]["/api/capabilities"]["get"]
    assert operation["tags"] == ["metadata"]
    assert operation["summary"]


# ── forecast models ────────────────────────────────────────────────────────


def test_capabilities_publishes_every_selectable_model_with_its_reach():
    # Same contract as the limits above: a client picks a model from here rather
    # than hardcoding Open-Meteo's ids, and reads how far each reaches rather
    # than compiling its own calendar band.
    published = _capabilities()["forecast_models"]
    assert {m["id"] for m in published} == {m.value for m in ForecastModel}
    for entry in published:
        info = MODEL_INFO[ForecastModel(entry["id"])]
        assert entry["label"] == info.label
        assert entry["summary"] == info.summary
        assert entry["finest_grid_km"] == info.finest_grid_km
        assert entry["forecast_hours"] == info.forecast_hours
        assert entry["regional"] == info.regional
        assert entry["blend"] == info.blend


def test_capabilities_says_which_models_are_blends():
    # The chart marks a blended line, because it changes model partway along.
    # It reads this flag rather than the `_seamless` suffix: the suffix is
    # Open-Meteo's naming habit, so a blended product added under another name
    # would be drawn as a single model with nothing saying otherwise.
    published = {m["id"]: m["blend"] for m in _capabilities()["forecast_models"]}
    blends = {i for i, flag in published.items() if flag}
    assert blends == {i for i in published if i.endswith("_seamless")}
    assert len(blends) == 6
    assert published["ecmwf_ifs025"] is False
    assert published["gfs_hrrr"] is False


def test_every_model_carries_a_summary_the_picker_can_show():
    # These render as the line under each model name, so a blank one is a row
    # that says nothing about a choice the reader has to make.
    for entry in _capabilities()["forecast_models"]:
        summary = entry["summary"]
        assert summary.strip(), entry["id"]
        assert summary.endswith("."), entry["id"]
        # Bound so the text stays inside the two lines the picker gives it.
        # The real constraint is pixels, which nothing here can see: a line is
        # 354px at italic 12px, so two are 708px, and the longest of these
        # measures 512px at 108 characters. Character count does not predict
        # width, so this is a proxy with slack rather than a fitting. Clearing
        # it does not prove the text fits; only looking does.
        assert len(summary) <= 115, (entry["id"], len(summary))


def test_the_two_noaa_entries_each_point_at_the_other():
    # The one relationship between two entries in this list, and the reason the
    # separate HRRR row is not a second opinion: NOAA GFS *is* HRRR for its
    # first ~45 hours (measured, see the comment on DEFAULT_FORECAST_MODEL) and
    # then keeps going. Both summaries have to say so, or a reader picking HRRR
    # has no way to learn that the default already contains it — which is the
    # question this menu exists to answer.
    published = {m["id"]: m for m in _capabilities()["forecast_models"]}
    assert "HRRR" in published[DEFAULT_FORECAST_MODEL.value]["summary"]
    assert "NOAA GFS" in published[ForecastModel.gfs_hrrr.value]["summary"]


def test_a_blend_clause_never_names_the_model_it_belongs_to():
    # Three labels here are named after one of their own components (NOAA GFS is
    # HRRR plus GFS, JMA GSM is MSM plus GSM, Meteo-France ARPEGE is AROME plus
    # ARPEGE), so a clause listing every part reads as circular. The clause names
    # only what is folded in.
    for entry in _capabilities()["forecast_models"]:
        _, _, blended = entry["summary"].partition("Blends in")
        if not blended:
            continue
        # Whole tokens, not substrings: DWD ICON legitimately folds in ICON-D2
        # and ICON-EU, which are distinct models sharing a family prefix rather
        # than the headline model named twice.
        named = {word.strip(".,").casefold() for word in blended.split()}
        headline = entry["label"].split()[-1].casefold()
        assert headline not in named, (entry["id"], blended)


def test_capabilities_flags_exactly_one_default_and_it_is_the_request_default():
    published = _capabilities()["forecast_models"]
    defaults = [m["id"] for m in published if m["default"]]
    assert defaults == [DEFAULT_FORECAST_MODEL.value]
    # And a request that names no model really does land on it, or the picker
    # would open on one model while the analysis ran another.
    assert AnalyzeRequest(destination_types=[]).forecast_model is DEFAULT_FORECAST_MODEL


def test_capabilities_publishes_models_in_the_declared_ranking_not_a_sort():
    # The order is editorial — a ranking for mountain terrain — so it must
    # survive to the client exactly as declared. Asserting it is not a sort on
    # reach is the guard that matters: reach is the field someone would reach
    # for, and it would invert the list, putting the coarsest global models
    # above a 2.5 km one.
    published = [m["id"] for m in _capabilities()["forecast_models"]]
    assert published == [m.value for m in MODEL_INFO]
    hours = [m["forecast_hours"] for m in _capabilities()["forecast_models"]]
    assert hours != sorted(hours, reverse=True)
    assert published[0] == DEFAULT_FORECAST_MODEL.value


def test_capabilities_omits_the_models_that_cannot_be_recommended():
    # best_match never reports which model it picked, which is the whole reason
    # this feature exists. ecmwf_aifs025 serves nulls everywhere. knmi_seamless
    # and metno_seamless are byte-identical to each other over North America and
    # match no ECMWF or GEM product, so neither can be placed in a list that
    # claims to be ranked.
    published = {m["id"] for m in _capabilities()["forecast_models"]}
    assert published.isdisjoint(
        {"best_match", "ecmwf_aifs025", "metno_seamless", "knmi_seamless"}
    )


def test_hrrr_is_the_only_regional_model_and_the_short_range_one():
    regional = [m for m in _capabilities()["forecast_models"] if m["regional"]]
    assert [m["id"] for m in regional] == [ForecastModel.gfs_hrrr.value]
    # Measured 2026-08-01: HRRR reached 42 usable hours where every global model
    # reached at least 72. The gap is the whole reason the calendar band moves.
    assert regional[0]["forecast_hours"] == 42
    others = [m["forecast_hours"] for m in _capabilities()["forecast_models"] if not m["regional"]]
    assert min(others) > regional[0]["forecast_hours"]


def test_past_data_days_sits_well_inside_the_date_the_api_merely_accepts():
    # The distinction the ~30-day empty-history bug turned on: the API accepts a
    # date for ~93 days, but past ~58 every model answers with nulls.
    limits = _capabilities()["limits"]
    assert limits["past_data_days"] < limits["max_past_days"]
    assert limits["past_data_days"] == 55


def test_it_publishes_the_archive_reach_the_calendar_offers():
    # The calendar reads this rather than compiling a reach of its own (#123),
    # so it has to be here, and it has to sit inside the accept bound the
    # validator enforces the way every other published limit does.
    limits = _capabilities()["limits"]
    assert limits["archive_days"] == ARCHIVE_DATA_DAYS
    assert limits["archive_days"] > limits["past_data_days"]
    assert limits["archive_days"] < limits["max_past_days"]


def test_it_publishes_the_api_key_header_the_route_reads():
    # Read from the analyze route's own constant, so a client told to send this
    # name is told the name the route reads (issue #317).
    assert _capabilities()["api_key_header"] == API_KEY_HEADER


def test_the_hourly_ceiling_is_open_meteos_free_tier():
    # Their published terms, 2026-10-27: 600 a minute, 5,000 an hour and 10,000
    # a day per address. The browser refuses an analysis that costs more than
    # this before it fetches (#803), so a wrong number here either blocks an
    # analysis that would finish or lets one through that trips the hour.
    assert _capabilities()["limits"]["open_meteo_hourly_calls"] == 5_000


def test_each_regional_model_publishes_its_domain_and_each_global_one_none():
    # The browser greys Analyze over a ring or a list that crosses a regional
    # model's grid (#803), so a regional model with no domain would let the run
    # spend and fail, and a global one with a domain would refuse places the
    # model answers for.
    for m in _capabilities()["forecast_models"]:
        if m["regional"]:
            assert m["domain"] is not None, m["id"]
        else:
            assert m["domain"] is None, m["id"]
    (hrrr,) = [m for m in _capabilities()["forecast_models"] if m["id"] == "gfs_hrrr"]
    assert hrrr["domain"] == HRRR_DOMAIN
    assert hrrr["domain"]["type"] == "MultiPolygon"


@pytest.fixture
def _fill_state():
    places._forget()
    yield
    places._forget()


def test_discovery_source_is_overpass_without_a_database(_fill_state):
    # The suite runs with no DATABASE_URL, which is a deployment that asks
    # Overpass for every search: the safe answer, since the browser counts a
    # ring ahead of Analyze only when this says `places`.
    assert not db.available()
    assert _capabilities()["discovery_source"] == "overpass"


def test_discovery_source_is_places_once_the_table_is_filled(_fill_state, monkeypatch):
    async def filled() -> bool:
        return True

    monkeypatch.setattr(places, "is_filled", filled)
    assert _capabilities()["discovery_source"] == "places"


def test_a_database_that_cannot_answer_reads_as_overpass_not_an_error(_fill_state, monkeypatch):
    # Connected once, then gone: the pool raises DatabaseUnavailable, which
    # every caller of the shared cache answers by taking its per-pod path
    # (record 0175). Here that path is Overpass, and the route still answers 200.
    def unavailable():
        raise db.DatabaseUnavailable("gone")

    monkeypatch.setattr(db, "available", lambda: True)
    monkeypatch.setattr(db, "connection", unavailable)
    assert _capabilities()["discovery_source"] == "overpass"
