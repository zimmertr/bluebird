"""Per-client rate limits and upstream budgets (issue #75).

Every analysis fans out to shared free APIs (Overpass, Open-Meteo) and the
search box proxies Nominatim, all from one egress IP. These guards bound how
fast any one client can spend that shared quota and how much can be in flight
upstream at once, so an abusive client or an organic spike degrades into
clear 429/503 responses instead of getting the egress IP banned and breaking
the site for everyone.

Two mechanisms:

- ``RateLimiter``: per-client-address token buckets, enforced as route
  dependencies on the expensive endpoints only. Over the limit: 429 with a
  ``Retry-After`` header.
- ``UpstreamBudget`` / ``MinIntervalGate``: caps on in-flight calls (or call
  spacing) per upstream operator, shared by every concurrent request.
  Overpass gets one budget per mirror (built in osm/mirrors.py
  next to the mirror table, since each mirror is a separate operator with
  its own per-IP policy). Saturation queues briefly, then sheds with
  ``BudgetExhausted`` (surfaced as 503, or degraded to null for best-effort
  air quality).

Where the shared cache is available and writable (#760), the per-client
buckets, the Nominatim gate and the Open-Meteo weighted budgets count in it,
so each is one limit for the whole deployment. Everywhere else (no database,
a read-only preview, a call the database cannot answer) they count in the
pod's memory as they always have: with R replicas the effective ceiling is
about R times the configured value, and a restart forgets history. The
in-flight caps stay per pod either way. ``shared`` holds what the two modes
have in common. Every knob reads its env var once at import, mirroring how
LOG_LEVEL works.

The two live in ``client`` and ``upstream`` beside this file, and this file
re-exports them so ``ratelimit.X`` keeps working, with one exception: the seven
per-client limiters, and the per-client in-flight share beside them, are read
only as ``ratelimit.client.X``. The route
dependencies read them inside ``client``, so a limiter patched here would never
reach them, and leaving the name out makes that patch fail rather than pass
silently. The upstream budgets are the other way round: the services read them
through this file, so this file is where a test replaces one.
"""

from __future__ import annotations

from app.ratelimit.client import (
    RATE_LIMIT_ANALYZE_BURST,
    RATE_LIMIT_ANALYZE_PER_MINUTE,
    RATE_LIMIT_AVALANCHE_BURST,
    RATE_LIMIT_AVALANCHE_PER_MINUTE,
    RATE_LIMIT_CLOSURES_BURST,
    RATE_LIMIT_CLOSURES_PER_MINUTE,
    RATE_LIMIT_DESTINATIONS_BURST,
    RATE_LIMIT_DESTINATIONS_PER_MINUTE,
    RATE_LIMIT_FIRE_ACTIVITY_BURST,
    RATE_LIMIT_FIRE_ACTIVITY_PER_MINUTE,
    RATE_LIMIT_GEOCODE_BURST,
    RATE_LIMIT_GEOCODE_PER_MINUTE,
    RATE_LIMIT_LANDMARKS_BURST,
    RATE_LIMIT_LANDMARKS_PER_MINUTE,
    RATE_LIMIT_SMOKE_BURST,
    RATE_LIMIT_SMOKE_PER_MINUTE,
    RATE_LIMIT_SNOW_DEPTH_BURST,
    RATE_LIMIT_SNOW_DEPTH_PER_MINUTE,
    RATE_LIMIT_WILDFIRES_BURST,
    RATE_LIMIT_WILDFIRES_PER_MINUTE,
    InFlightLimiter,
    RateLimiter,
    _throttle,
    _TokenBucket,
    analyze_rate_limit,
    avalanche_rate_limit,
    bucket_key,
    client_address,
    client_key,
    closures_rate_limit,
    destinations_rate_limit,
    discovery_in_flight,
    fire_activity_rate_limit,
    geocode_rate_limit,
    landmarks_rate_limit,
    reports_rate_limit,
    smoke_rate_limit,
    snow_depth_rate_limit,
    wildfires_rate_limit,
)
from app.ratelimit.upstream import (
    AQI_BUDGET,
    AQI_WEIGHT,
    NOMINATIM_GATE,
    NOMINATIM_MIN_INTERVAL_MS,
    NOMINATIM_POD_MIN_INTERVAL_MS,
    SHED_RETRY_AFTER_S,
    UPSTREAM_BUDGET_WAIT_S,
    UPSTREAM_CONCURRENCY_AQI,
    UPSTREAM_CONCURRENCY_OVERPASS,
    UPSTREAM_CONCURRENCY_WEATHER,
    UPSTREAM_WEIGHT_MAX_WAIT_S,
    UPSTREAM_WEIGHT_PER_MINUTE_AQI,
    UPSTREAM_WEIGHT_PER_MINUTE_WEATHER,
    WEATHER_BUDGET,
    WEATHER_WEIGHT,
    BudgetExhausted,
    MinIntervalGate,
    UpstreamBudget,
    WeightedBudget,
)

__all__ = [
    "RATE_LIMIT_ANALYZE_PER_MINUTE",
    "RATE_LIMIT_ANALYZE_BURST",
    "RATE_LIMIT_DESTINATIONS_PER_MINUTE",
    "RATE_LIMIT_DESTINATIONS_BURST",
    "RATE_LIMIT_GEOCODE_PER_MINUTE",
    "RATE_LIMIT_GEOCODE_BURST",
    "RATE_LIMIT_WILDFIRES_PER_MINUTE",
    "RATE_LIMIT_WILDFIRES_BURST",
    "RATE_LIMIT_SMOKE_PER_MINUTE",
    "RATE_LIMIT_SMOKE_BURST",
    "RATE_LIMIT_AVALANCHE_PER_MINUTE",
    "RATE_LIMIT_AVALANCHE_BURST",
    "RATE_LIMIT_CLOSURES_PER_MINUTE",
    "RATE_LIMIT_CLOSURES_BURST",
    "RATE_LIMIT_LANDMARKS_PER_MINUTE",
    "RATE_LIMIT_LANDMARKS_BURST",
    "RATE_LIMIT_SNOW_DEPTH_PER_MINUTE",
    "RATE_LIMIT_SNOW_DEPTH_BURST",
    "RATE_LIMIT_FIRE_ACTIVITY_PER_MINUTE",
    "RATE_LIMIT_FIRE_ACTIVITY_BURST",
    "UPSTREAM_CONCURRENCY_WEATHER",
    "UPSTREAM_CONCURRENCY_AQI",
    "UPSTREAM_CONCURRENCY_OVERPASS",
    "NOMINATIM_MIN_INTERVAL_MS",
    "NOMINATIM_POD_MIN_INTERVAL_MS",
    "UPSTREAM_WEIGHT_PER_MINUTE_WEATHER",
    "UPSTREAM_WEIGHT_PER_MINUTE_AQI",
    "UPSTREAM_WEIGHT_MAX_WAIT_S",
    "UPSTREAM_BUDGET_WAIT_S",
    "SHED_RETRY_AFTER_S",
    "client_address",
    "bucket_key",
    "client_key",
    "_TokenBucket",
    "RateLimiter",
    "InFlightLimiter",
    "BudgetExhausted",
    "UpstreamBudget",
    "MinIntervalGate",
    "WeightedBudget",
    "WEATHER_BUDGET",
    "AQI_BUDGET",
    "WEATHER_WEIGHT",
    "AQI_WEIGHT",
    "NOMINATIM_GATE",
    "_throttle",
    "analyze_rate_limit",
    "destinations_rate_limit",
    "discovery_in_flight",
    "geocode_rate_limit",
    "wildfires_rate_limit",
    "smoke_rate_limit",
    "avalanche_rate_limit",
    "closures_rate_limit",
    "landmarks_rate_limit",
    "snow_depth_rate_limit",
    "reports_rate_limit",
    "fire_activity_rate_limit",
]
