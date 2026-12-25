"""The candidate set both discovery routes build.

`POST /api/analyze` and `POST /api/destinations` turn a request into the same
list of destinations: discovery from the places table, or from Overpass while
the table cannot answer, with its one mapping from failures to API errors; the
caller's own list resolved against OSM and merged in; the elevation band; and
the over-cap refusal with its elevation-floor suggestion.
One module, so the two routes cannot answer the same request two ways.
"""

from __future__ import annotations

import logging
import math
from collections.abc import Sequence

from app import ratelimit
from app.error_codes import ApiError, ErrorCode
from app.models import (
    MAX_ANALYZE_PEAKS,
    AnalysisRefusal,
    ApiErrorInfo,
    DestinationType,
    GeoPolygon,
)
from app.services import osm, places
from app.services.cache import point_key
from app.services.errors import UpstreamError
from app.services.ranking import _cap_detail

log = logging.getLogger(__name__)


def _filter_elevation(destinations, min_ft, max_ft) -> list[dict]:
    """Drop candidates outside the requested elevation band.

    Unknown elevations pass through — many OSM peaks lack the tag and
    silently excluding them would be surprising.
    """
    if min_ft is None and max_ft is None:
        return destinations

    def keep(dest) -> bool:
        elev = dest.get("elevation_ft")
        if elev is None:
            return True
        if min_ft is not None and elev < min_ft:
            return False
        return not (max_ft is not None and elev > max_ft)

    return [d for d in destinations if keep(d)]


def _custom_dicts(custom_destinations) -> list[dict]:
    """The request's custom destinations in the same dict shape discovery
    produces. Each carries its own "type" so a mixed (union) response can tag
    every row by true source — discovered rows fall back to the request type."""
    return [
        {
            "name": d.name,
            "latitude": d.latitude,
            "longitude": d.longitude,
            "elevation_ft": d.elevation_ft,
            "osm_id": None,
            "type": "custom",
        }
        for d in custom_destinations
    ]


async def _resolve_custom(custom_destinations) -> list[dict]:
    """The request's custom destinations as candidate dicts, with elevation
    resolved from OSM wherever the caller did not supply one.

    Every path that turns `custom_destinations` into candidates goes through
    here rather than calling `_custom_dicts` directly, so no route can serve a
    custom row that skipped enrichment (issue #207).

    A row repeated at one coordinate is dropped before the lookup, so a list
    pasted with a line twice asks OSM about that point once (#579).
    """
    return await osm.enrich_custom(_distinct_by_coord(_custom_dicts(custom_destinations)))


async def _resolve_custom_reporting(
    custom_destinations, *, lookup: bool = True, deadline: float | None = None
) -> tuple[list[dict], bool]:
    """`_resolve_custom`, and whether the elevation lookup finished (#673).

    The destinations route reports the flag so a browser that asked ahead of
    its analysis knows whether to ask again; the analyze routes, which rank
    whatever came back, read the rows alone through `_resolve_custom`. Each
    calls its own entry point on the package, so a test or the golden script
    patching `enrich_custom` keeps the analyze routes off the network and one
    patching `enrich_custom_reporting` keeps this route off it.

    With `lookup` off (the request's `elevation_lookup: false`) the map
    server is not asked at all: the rows come back as sent, and the flag is
    true only when none of them needed a lookup, which is the same statement
    the flag makes when every row was looked up.

    ``deadline`` ends the lookup early, as `osm.enrich_custom_reporting` says.
    """
    rows = _distinct_by_coord(_custom_dicts(custom_destinations))
    if not lookup:
        return rows, all(r.get("elevation_ft") is not None for r in rows)
    return await osm.enrich_custom_reporting(rows, deadline=deadline)


def _distinct_by_coord(rows: list[dict]) -> list[dict]:
    """Each coordinate key once, as first written (#579).

    Two custom rows at one point are one destination: kept twice, the point
    would be looked up twice, forecast twice, and ranked against itself. The
    browser's `distinctRows` (utils/customList.ts) applies the same rule
    before it sends a list.
    """
    seen: set[str] = set()
    unique: list[dict] = []
    for row in rows:
        key = point_key(row["latitude"], row["longitude"])
        if key not in seen:
            seen.add(key)
            unique.append(row)
    return unique


def _merge_custom(discovered: list[dict], custom: list[dict]) -> list[dict]:
    """Union of discovered + custom rows where the custom row wins a collision.

    A discovered row is dropped when a custom row claims its 5-decimal
    coordinate key (~1 m — the frontend's geoKey precedent), and by nothing
    else. The user's own rows always survive; near-misses simply coexist as two
    rows.

    A name used to claim a row too, and that dropped a crag whenever a peak of
    the same name rode in as a custom row (#715). So a pasted row and a
    discovered row of one name at different coordinates are two rows, Custom
    and Peak, as the maintainer accepted on 2026-10-15.

    A custom row repeated at one coordinate key is kept once
    (`_distinct_by_coord`), whoever built the list.
    """
    custom = _distinct_by_coord(custom)
    coords = {point_key(c["latitude"], c["longitude"]) for c in custom}
    kept = [d for d in discovered if point_key(d["latitude"], d["longitude"]) not in coords]
    return kept + custom


def _claimed_by_custom(discovered: list[dict], custom: list[dict]) -> list[dict]:
    """The discovered rows `_merge_custom` drops: each stands at a custom row's coordinate.

    The custom row is the one a caller gets back, so the answer alone cannot
    say the polygon found that place too. `POST /api/destinations` reports
    these beside its rows as `also_found` (#1129), which is how the web app's
    Source column names an area on a row a list also named.
    """
    coords = {point_key(c["latitude"], c["longitude"]) for c in custom}
    return [d for d in discovered if point_key(d["latitude"], d["longitude"]) in coords]


def _suggest_elevation_floor(
    destinations: list[dict], cap: int
) -> tuple[int, int] | None:
    """A minimum elevation that would bring the candidate count under ``cap``.

    Returns ``(floor_ft, keeps)`` or None when no floor can work: when the
    unknown-elevation rows alone reach the cap, since elevation filters always
    let unknowns through, or when the only floor that fits keeps no row with a
    known elevation. The floor is rounded up to the next 100 ft so the
    suggestion reads like a number a person would type.

    Rounding up can still keep too many when rows tie AT a round threshold:
    fifteen summits at exactly 5,000 ft with room for eight keep all fifteen at
    a 5,000 ft floor. One step of 100 ft clears every tie, because the floor
    then sits above the elevation the cut fell on, and nothing at or below that
    elevation is kept.
    """
    unknowns = sum(1 for d in destinations if d.get("elevation_ft") is None)
    budget = cap - unknowns
    if budget <= 0:
        return None
    known = sorted(
        (d["elevation_ft"] for d in destinations if d.get("elevation_ft") is not None),
        reverse=True,
    )
    if len(known) <= budget:
        return None  # already under cap; nothing to suggest
    threshold = known[budget - 1]
    floor = math.ceil(threshold / 100.0) * 100
    kept_known = sum(1 for e in known if e >= floor)
    if kept_known > budget:
        floor += 100
        kept_known = sum(1 for e in known if e >= floor)
    if kept_known == 0:
        return None  # a floor above every known summit is no remedy
    return floor, unknowns + kept_known


def _refusal_body(
    count: int,
    noun: str,
    *,
    suggestion: tuple[int, int] | None,
) -> dict:
    """The structured 400 body (`AnalysisRefusal`) for an over-cap refusal."""
    body = AnalysisRefusal(
        detail=_cap_detail(count, noun),
        error=ApiErrorInfo.for_code(ErrorCode.refusal),
        found=count,
        limit=MAX_ANALYZE_PEAKS,
    )
    if suggestion is not None:
        body.suggested_min_elevation_ft = float(suggestion[0])
        body.suggested_keeps = suggestion[1]
    # Dumped in JSON mode because this dict is rendered by hand on both paths:
    # as a JSONResponse body, and spread into an SSE event.
    return body.model_dump(mode="json")


async def discover(
    polygon: GeoPolygon,
    destination_types: Sequence[DestinationType],
    *,
    include_unnamed_peaks: bool = False,
    on_status: osm.StatusCallback | None = None,
    deadline: float | None = None,
) -> list[dict]:
    """Discovery, with the one mapping from its failures to API errors.

    The places table answers when it is filled (#760), and Overpass when it is
    not: a deployment with no database, one whose first fill has not finished,
    or a database that dropped mid-search. The table cannot fail the request,
    so the ladder below is Overpass's.

    ``deadline``, on the loop's clock, is when the caller stops waiting. The
    table's read is bounded on its own (`db.CALL_DEADLINE_S`), and Overpass
    gets what is left of it, its mirrors raced rather than asked in turn.

    Four causes, four answers, and the sentence an unrecognized failure gives a
    caller is as much the contract as the code beside it. Every route that
    discovers raises them identically, so the ladder lives here rather than
    once per route, where a fifth cause would have to be remembered three times
    (issue #384).

    `on_status` is Overpass's only progress signal — mirror failover — and is
    passed straight through: a route that has nowhere to show it leaves it
    None.
    """
    try:
        held = await places.discover(
            polygon, destination_types, include_unnamed_peaks=include_unnamed_peaks
        )
        if held is not None:
            return held
        return await osm.query_osm(
            polygon,
            destination_types,
            on_status,
            include_unnamed_peaks=include_unnamed_peaks,
            deadline=deadline,
        )
    except NotImplementedError as e:
        raise ApiError(status_code=400, detail=str(e), code=ErrorCode.validation) from e
    except ratelimit.BudgetExhausted as e:
        raise ApiError(
            status_code=503,
            detail=e.message,
            code=ErrorCode.busy,
            headers={"Retry-After": str(e.retry_after_s)},
        ) from e
    except UpstreamError as e:
        raise ApiError(
            status_code=502, detail=e.message, code=ErrorCode.upstream_unavailable
        ) from e
    except Exception as e:
        log.exception("Destination search failed")
        raise ApiError(
            status_code=502,
            detail="OpenStreetMap is not available. Try again later.",
            code=ErrorCode.upstream_unavailable,
        ) from e
