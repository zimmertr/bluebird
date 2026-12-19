"""Avalanche danger ratings, fetched by the server instead of once per visitor.

Most US avalanche centers publish through avalanche.org, whose map layer is one
GeoJSON file of every forecast zone with the day's danger rating (#1062). The
National Avalanche Center documents it for third-party use at
https://github.com/NationalAvalancheCenter/Avalanche.org-Public-API-Docs, and
asks one thing of a reader: do not change what a rating means, and stop showing
it when it expires. Three rules below come from that.

**A rating is a number from 1 to 5 or it is null.** Upstream spells "no rating"
as -1 and leaves the last word on an off-season zone, so both become null here,
once, where a client that compared numbers could have read -1 as under Low.

**Every zone carries its own validity.** The snapshot is served past its TTL
when avalanche.org is unreachable, so the file's age says nothing about a
rating. ``valid_until`` does, and the client stops showing a rating past it. A
rating with no readable end is null for the same reason: nothing could ever
expire it.

**One rating covers a zone, never a slope.** Upstream's ratings by elevation
band are on an endpoint the guide leaves out, so they are not read.

The whole country is 313 KB of JSON at four decimals and 78 KB gzipped
(measured 2026-12-18, 93 zones), so like the smoke there is no bounding box.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

import httpx

from app.db import refresh
from app.env import env_int
from app.services.errors import UpstreamError
from app.services.http import HEADERS
from app.services.snapshot import Shared, cache_factory

log = logging.getLogger(__name__)

PROVIDER = "avalanche.org (avalanche danger)"

MAP_LAYER_URL = "https://api.avalanche.org/v2/public/products/map-layer"

# The North American Public Avalanche Danger Scale, Low to Extreme.
DANGER_LEVELS = range(1, 6)

# ~11 m. A zone's edge is a forecaster's line across a mountain range, so a
# finer one would state a precision nobody drew.
GEOMETRY_PRECISION = 4

REQUEST_TIMEOUT_S = 30.0

# A rating ends the minute its center's next one starts, so a copy fetched
# before that minute has nothing to show after it: every zone of the center
# reads as unrated until the next fetch. All ten of the Northwest Avalanche
# Center's end at 02:00 UTC, and on 2026-12-19 all ten successors started that
# minute, while this fetched every 30 minutes and the Cascades stood grey. Five
# minutes bounds that gap, at 288 requests a day of 313 KB.
TTL_S = env_int("AVALANCHE_CACHE_TTL_S", 300)

# How long a failed refresh suppresses the next attempt, for the reason
# nifc.py's twin spells out.
RETRY_AFTER_FAILURE_S = env_int("AVALANCHE_RETRY_AFTER_FAILURE_S", 60)

UNREADABLE = "Avalanche data could not be read."


@dataclass(frozen=True)
class Snapshot:
    """Every zone's current rating, already serialized.

    ``body`` is the finished response text, because every caller wants the same
    whole-country answer.
    """

    fetched_at_ms: int
    zones: int
    body: str


def _epoch_ms(raw: object) -> int | None:
    """An upstream time as epoch milliseconds. It writes UTC with no offset."""
    if not isinstance(raw, str):
        return None
    try:
        stamp = datetime.fromisoformat(raw)
    except ValueError:
        return None
    if stamp.tzinfo is None:
        stamp = stamp.replace(tzinfo=UTC)
    return int(stamp.timestamp() * 1000)


def _text(raw: object) -> str | None:
    return raw.strip() or None if isinstance(raw, str) else None


def _web_url(*candidates: object) -> str | None:
    """The first http(s) address: the zone's forecast, else its center's site."""
    for raw in candidates:
        url = _text(raw)
        if url and url.lower().startswith(("https://", "http://")):
            return url
    return None


def _rounded(coordinates: Any) -> Any:
    if isinstance(coordinates[0], (int, float)):
        return [round(float(value), GEOMETRY_PRECISION) for value in coordinates[:2]]
    return [_rounded(part) for part in coordinates]


def _zone(feature: Any) -> dict[str, Any] | None:
    """One upstream zone as this API answers it, or None when it cannot be drawn."""
    try:
        properties = feature["properties"]
        geometry = feature["geometry"]
        if geometry["type"] not in ("Polygon", "MultiPolygon"):
            return None
        shape = {"type": geometry["type"], "coordinates": _rounded(geometry["coordinates"])}
        level = properties.get("danger_level")
        valid_until = _epoch_ms(properties.get("end_date"))
        rated = (
            type(level) is int
            and level in DANGER_LEVELS
            and properties.get("off_season") is not True
            and valid_until is not None
        )
        return {
            "type": "Feature",
            "properties": {
                "zone": _text(properties.get("name")),
                "center": _text(properties.get("center")),
                "danger_level": level if rated else None,
                "valid_from": _epoch_ms(properties.get("start_date")),
                "valid_until": valid_until,
                "url": _web_url(properties.get("link"), properties.get("center_link")),
            },
            "geometry": shape,
        }
    except (AttributeError, IndexError, KeyError, TypeError, ValueError):
        return None


def parse_zones(text: str) -> list[dict[str, Any]]:
    """Every drawable zone in the map layer.

    A zone that cannot be read is dropped and counted in the log. A file none
    of whose zones can be read is a failure, so a change of shape upstream
    keeps the last good snapshot rather than replacing it with an empty map,
    which would read as "no danger anywhere".
    """
    try:
        upstream = json.loads(text)["features"]
        zones = [zone for zone in map(_zone, upstream) if zone is not None]
    except (KeyError, TypeError, ValueError) as exc:
        raise UpstreamError(UNREADABLE) from exc
    if not zones:
        raise UpstreamError(UNREADABLE)
    if len(zones) < len(upstream):
        log.warning("avalanche.org sent %d zones that could not be read", len(upstream) - len(zones))
    return zones


def collection_json(fetched_at_ms: int, zones: list[dict[str, Any]]) -> str:
    """The response body: GeoJSON, plus when it was fetched as a foreign member."""
    payload = {"type": "FeatureCollection", "fetched_at": fetched_at_ms, "features": zones}
    return json.dumps(payload, separators=(",", ":"))


async def fetch_snapshot() -> Snapshot:
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_S, headers=HEADERS) as client:
        response = await client.get(MAP_LAYER_URL)
        response.raise_for_status()
    # Off the event loop, for the reason nifc.py states.
    zones = await asyncio.to_thread(parse_zones, response.text)
    fetched_at_ms = int(time.time() * 1000)
    return Snapshot(
        fetched_at_ms=fetched_at_ms,
        zones=len(zones),
        body=collection_json(fetched_at_ms, zones),
    )


def _encode(snapshot: Snapshot) -> dict[str, Any]:
    return {
        "fetched_at_ms": snapshot.fetched_at_ms,
        "zones": snapshot.zones,
        "body": snapshot.body,
    }


def _decode(data: dict[str, Any]) -> Snapshot:
    return Snapshot(
        fetched_at_ms=data["fetched_at_ms"],
        zones=data["zones"],
        body=data["body"],
    )


# The snapshot as the shared cache's `snapshots` row holds it (#760). Bump
# `format` whenever `_encode` changes shape.
#
# It fetches for itself while its row is absent, as the fire detections do
# (#799), for the same reason: production has no row until the release that adds
# this runs, and a PR preview reads production's. One small request a pod.
SHARED = Shared(source="avalanche", format=1, encode=_encode, decode=_decode, fetch_when_absent=True)

avalanche_cache = cache_factory(
    label=PROVIDER,
    fetch=fetch_snapshot,
    ttl_s=TTL_S,
    retry_after_failure_s=RETRY_AFTER_FAILURE_S,
    describe=lambda s: f"{s.zones} zones",
    shared=SHARED,
)

ZONES = avalanche_cache()

# With the shared cache on, the one fetch every pod reads (#760).
refresh.register(ZONES.source())
