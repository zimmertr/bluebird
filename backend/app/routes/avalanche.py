from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, Field

from app import ratelimit
from app.models import ErrorResponse
from app.services import avalanche as avalanche_service
from app.services.snapshot import snapshot_or_503

router = APIRouter()


class AvalancheCollection(BaseModel):
    """A GeoJSON FeatureCollection of avalanche forecast zones.

    Declared for the schema only: the handler returns pre-serialized text, since
    every caller gets the same whole-country answer.
    """

    type: Literal["FeatureCollection"] = Field(
        description="Always `FeatureCollection`, so the body drops straight into a map library."
    )
    fetched_at: int = Field(
        description=(
            "When Bluebird Forecast last fetched from avalanche.org, in epoch "
            "milliseconds. It does not say whether a rating still holds: read "
            "each zone's `valid_until` for that."
        )
    )
    features: list[dict[str, Any]] = Field(
        description=(
            "Forecast zones as `Polygon` or `MultiPolygon` features. "
            "`danger_level` is 1 (Low), 2 (Moderate), 3 (Considerable), 4 "
            "(High) or 5 (Extreme), the highest rating anywhere in the zone, "
            "and null where the center gives no rating. Null is never Low. "
            "`valid_from` and `valid_until` bound the rating in epoch "
            "milliseconds: stop showing it past `valid_until`. `zone` and "
            "`center` name the zone and the center that forecasts it, and "
            "`url` is that center's own forecast, which is the one to read."
        )
    )


@router.get(
    "/avalanche",
    tags=["avalanche"],
    summary="Avalanche danger ratings from avalanche.org",
    description=(
        "**Not for safety decisions.** These are copies of the danger ratings "
        "US avalanche centers publish through avalanche.org. They can be late, "
        "inaccurate or missing, and each one covers an entire zone, not a "
        "specific slope. Read the full forecast at each zone's `url` or at "
        "avalanche.org.\n\n"
        "The whole country comes back in one response and there is no bounding "
        "box to send.\n\n"
        "Bluebird Forecast fetches the file on a timer and serves it past its "
        "refresh deadline when avalanche.org is unreachable, so a rating can "
        "arrive after it has expired. It answers 503 when no fetch has "
        "completed yet, or when every refresh has failed for more than 24 "
        "hours since the last good one.\n\n"
        "Coverage is the parts of the United States an avalanche center "
        "forecasts for. Outside every zone means \"not covered\", never \"no "
        "danger\"."
    ),
    response_description="Every forecast zone, with its rating and when it expires.",
    response_model=AvalancheCollection,
    responses={
        429: {
            "model": ErrorResponse,
            "description": (
                "This client is requesting faster than the per-address limit. "
                "`Retry-After` says how many seconds to wait. "
                "`GET /api/capabilities` publishes the limit."
            ),
        },
        503: {
            "model": ErrorResponse,
            "description": (
                "No fetch from avalanche.org has completed yet, or every "
                "refresh has failed for more than 24 hours since the last good "
                "one, so there is nothing to serve. Transient; `Retry-After` "
                "says when to retry."
            ),
        },
    },
    dependencies=[Depends(ratelimit.avalanche_rate_limit)],
)
async def avalanche() -> Response:
    snapshot = await snapshot_or_503(avalanche_service.ZONES, event="avalanche_unavailable")
    return Response(content=snapshot.body, media_type="application/json")
