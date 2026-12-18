import asyncio
import logging
import os
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app import (
    body_limit,
    cache_headers,
    db,
    log_redaction,
    ratelimit,
    security_headers,
    telemetry,
)
from app.db import refresh
from app.error_codes import (
    INTERNAL_DETAIL,
    ApiError,
    ErrorCode,
    api_error_handler,
    error_object,
    validation_error_handler,
)
from app.limits import MAX_REQUEST_BYTES
from app.routes.analyze import router
from app.routes.avalanche import router as avalanche_router
from app.routes.capabilities import router as capabilities_router
from app.routes.closures import router as closures_router
from app.routes.config import router as config_router
from app.routes.destinations import router as destinations_router
from app.routes.fire_activity import router as fire_activity_router
from app.routes.geocode import router as geocode_router
from app.routes.landmarks import router as landmarks_router
from app.routes.notfound import EDGE_PATH_PHRASE, not_found_body
from app.routes.notfound import router as notfound_router
from app.routes.reports import router as reports_router
from app.routes.smoke import router as smoke_router
from app.routes.snow_depth import router as snow_depth_router
from app.routes.version import router as version_router
from app.routes.wildfires import router as wildfires_router
from app.services import http as upstream_http
from app.services import snodas
from app.services.places import update as places_update  # noqa: F401  registers the daily update
from app.version import get_version

# ── Logging setup ─────────────────────────────────────────────────────────────

TRACE = 5
logging.addLevelName(TRACE, "TRACE")

def _trace(self: logging.Logger, msg: object, *args: object, **kwargs: Any) -> None:
    if self.isEnabledFor(TRACE):
        self._log(TRACE, msg, args, **kwargs)

# The stubs declare Logger's methods, and a level this app invents is not one of
# them. Attaching it at runtime is the documented way to add a level.
logging.Logger.trace = _trace  # type: ignore[attr-defined]

_LEVELS: dict[str, int] = {
    "TRACE":    TRACE,
    "DEBUG":    logging.DEBUG,
    "INFO":     logging.INFO,
    "WARNING":  logging.WARNING,
    "ERROR":    logging.ERROR,
    "CRITICAL": logging.CRITICAL,
}

_level_name = os.environ.get("LOG_LEVEL", "WARNING").upper()
_level = _LEVELS.get(_level_name, logging.WARNING)

# The one handler every record reaches, uvicorn's included (they propagate here,
# below). Its formatter masks a caller's key and escapes control characters in
# the whole formatted record, traceback and all: see log_redaction.
LOG_HANDLER = logging.StreamHandler()
LOG_HANDLER.setFormatter(
    log_redaction.RedactingFormatter(
        "%(asctime)s [%(levelname)-8s] %(name)s: %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%S",
    )
)
logging.basicConfig(level=_level, handlers=[LOG_HANDLER])

logging.getLogger(__name__).info("Log level set to %s", _level_name)

# Uvicorn installs its own bare handlers (the timestamp-less "INFO:  ..." lines).
# Clear them and let its records propagate to our root formatter instead, so
# every line — app, startup, shutdown — carries a timestamp and [LEVEL]. That
# is also what puts uvicorn's "Exception in ASGI application" traceback through
# the redacting formatter; a handler of its own would print it raw. Its
# per-request access log is silenced outright; the middleware below emits a
# cleaner one (real client IP, API calls only).
for _uv_name in ("uvicorn", "uvicorn.error"):
    _uv_logger = logging.getLogger(_uv_name)
    _uv_logger.handlers = []
    _uv_logger.propagate = True

_uvicorn_access = logging.getLogger("uvicorn.access")
_uvicorn_access.handlers = []
_uvicorn_access.propagate = False
_uvicorn_access.disabled = True

# httpx logs every outbound request at INFO with its full URL, query string
# included, and a keyed Open-Meteo request carries the caller's own key in that
# query string (`apikey=`). Holding this logger at WARNING is what keeps that
# line, and the key in it, out of the log at every LOG_LEVEL down to TRACE; it
# also spares the log a line per batch. `test_main.py` fails if it is lowered.
logging.getLogger("httpx").setLevel(logging.WARNING)

_access_log = logging.getLogger("bluebird_forecast.access")
_error_log = logging.getLogger("bluebird_forecast.errors")


def _client_ip(request: Request) -> str:
    """The client address for the access log.

    Read from the same headers rate limiting reads, so the log and enforcement
    agree on who sent a request. It is the whole address, where enforcement
    counts an IPv6 client by its /64: a throttle line prints both, which is
    what ties the two together.
    """
    return ratelimit.client_address(request)

# ── App ───────────────────────────────────────────────────────────────────────

# Resolved before the app is built because the docs route below needs to know
# whether the vendored Swagger UI assets shipped with this build.
static_dir = Path(__file__).parent.parent / "static"

_DESCRIPTION = """
Bluebird Forecast ranks outdoor destinations by their forecast weather.

Draw a polygon and every named destination inside it is discovered from
OpenStreetMap, given a real hourly forecast, and ranked. Or skip discovery
entirely and send your own coordinates.

The analyze routes require an Open-Meteo API key in the X-Open-Meteo-Key
header. Every other route takes no key and no authentication. A keyed request
spends the caller's Open-Meteo quota, never this deployment's.

Light per-address rate limits and an upstream budget protect the free, keyless
APIs underneath: requests past them receive 429 or 503 with a
`Retry-After` header, and `GET /api/capabilities` publishes the numbers. Please
stay considerate all the same: a single analysis can fan out to hundreds of
forecast requests.

Start with `GET /api/capabilities` to learn the limits this deployment enforces,
and `GET /api/version` to confirm which build you are talking to.
"""

_TAGS = [
    {
        "name": "analysis",
        "description": "Discover destinations and rank them by forecast weather.",
    },
    {
        "name": "metadata",
        "description": (
            "Build identity, enforced limits, and deployment configuration. "
            "These answer from memory, touch no upstream, and are safe to poll."
        ),
    },
    {
        "name": "search",
        "description": "Look up a place by name, proxied to Nominatim.",
    },
    {
        "name": "wildfires",
        "description": (
            "Active US wildfire perimeters, cached from NIFC. Served from this "
            "instance's snapshot rather than proxied per request, because the "
            "upstream quota is NIFC's and shared with every other consumer of "
            "the public dataset."
        ),
    },
    {
        "name": "fire activity",
        "description": (
            "Hot pixels the VIIRS and MODIS satellites flagged in the last 48 "
            "hours, worldwide, cached from NASA FIRMS's files every hour. A "
            "detection is where something was burning when a satellite passed, "
            "not a fire's outline."
        ),
    },
    {
        "name": "smoke",
        "description": (
            "Smoke plumes traced by NOAA analysts from satellite imagery, "
            "cached from their file server. Roughly two analyses land per day, "
            "so this is a picture of the smoke rather than a forecast of it."
        ),
    },
    {
        "name": "avalanche",
        "description": (
            "Avalanche danger ratings by forecast zone, cached from "
            "avalanche.org. Not for safety decisions: read the full forecast "
            "from the avalanche center each zone names."
        ),
    },
    {
        "name": "closures",
        "description": (
            "Closure orders cached from three US Forest Service regions: closed "
            "areas from Regions 3, 4 and 6, and closed trails, roads and sites "
            "from Region 6 (Oregon and Washington). "
            "Served from this instance's snapshot rather than proxied per "
            "request, because the upstream quota belongs to an ArcGIS "
            "organization and is shared with every other consumer."
        ),
    },
    {
        "name": "landmarks",
        "description": (
            "Every named trailhead and crag in OpenStreetMap, because the "
            "basemap's tiles carry no trailhead and cannot tell a crag from a "
            "route. Served from this instance's own copy of OpenStreetMap "
            "rather than asked of an upstream per map pan."
        ),
    },
    {
        "name": "snow depth",
        "description": (
            "Daily snow depth from the NOHRSC SNODAS analysis, a year of it at "
            "every place this instance knows inside the grid, read for an "
            "analysis window. Served from this instance's own copy rather than "
            "asked of NSIDC per request."
        ),
    },
]

@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    # Metrics live on their own port (METRICS_PORT, default 9464), never on
    # this app: the public gateway allowlist filters /api/* only, so a
    # /metrics route here would be a public one (see telemetry.py).
    telemetry.init_canary_series(_app.openapi())
    telemetry.start_metrics_server()
    # The shared cache (#760) connects in the background, so a pod whose
    # database is down still starts and serves on its per-pod paths; the
    # refresh loop runs on every pod and does work only where it takes a lock.
    await db.start()
    refresh.start()
    # The snow grid, fetched behind startup rather than during it. A pod that
    # waited on NSIDC would be a pod one upstream outage keeps out of the load
    # balancer, and an analysis that runs before the grid lands simply reports
    # no snow depth (`snow_history.window_depths`). The task reference is held
    # because asyncio only weakly references running tasks.
    warm_snow = asyncio.create_task(snodas.warm_up())
    # The Open-Meteo client is built lazily on first use so it binds to this
    # loop; all we owe it is a close, so the pod's keep-alive connections go
    # away with the process rather than waiting on upstream's idle timeout.
    yield
    warm_snow.cancel()
    await refresh.stop()
    await db.stop()
    telemetry.stop_metrics_server()
    await upstream_http.aclose()


# FastAPI's own default, named here because the self-hosted /docs page below
# must point at it, and `app.openapi_url` is typed optional since None turns the
# schema route off.
_OPENAPI_URL = "/openapi.json"

app = FastAPI(
    title="Bluebird Forecast",
    lifespan=lifespan,
    # The real release, baked into the image at build time. A hardcoded value
    # here silently rots: it read 0.1.0 for the whole 0.x series.
    version=get_version(),
    summary="Map-based weather window finder for hikers and mountaineers.",
    description=_DESCRIPTION,
    openapi_tags=_TAGS,
    license_info={
        "name": "PolyForm-Noncommercial-1.0.0",
        "url": "https://polyformproject.org/licenses/noncommercial/1.0.0",
    },
    contact={"name": "Bluebird Forecast on GitHub", "url": "https://github.com/zimmertr/bluebird"},
    # Both must be disabled here rather than reassigned later: FastAPI.setup()
    # registers these routes at the end of __init__, so a post-hoc assignment
    # leaves the built-in route in place and a later @app.get("/docs") loses to
    # it. /docs is re-registered below with self-hosted assets; /redoc is
    # dropped outright, since a second renderer of the same document earns
    # nothing and it was the one pulling Google Fonts.
    docs_url=None,
    redoc_url=None,
    openapi_url=_OPENAPI_URL,
)
# `servers` is deliberately unset. FastAPI's default leaves Swagger UI's
# "Try it out" pointed at whatever origin served the page, which is what makes
# it work unchanged in local dev, a PR preview, and production. Pinning it to
# the production URL would make a local /docs fire real requests at the live
# site.

class EncodedSlashMiddleware:
    """Answers the gateway's own 404 to any path that spells a slash as `%2F`.

    The production gateway publishes `/api` by allowlist and matches paths as
    literal text, without decoding `%2F`; uvicorn decodes it before Starlette
    routes. So `/api%2Fanalyze` matched no edge rule, as a path outside `/api/`,
    and then ran the analyze route without a key on the pod's shared quota
    (#620). The chart refuses `/api%2F` too (bluebird-helm#302); this is the
    layer that also holds where there is no gateway, or where a later edge rule
    misses a shape.

    It reads `raw_path`, the path as sent, because `path` has already been
    decoded. Every path is covered, not only `/api`: no route here takes a path
    parameter, so no request this app serves needs an encoded slash. The body
    names the path with `EDGE_PATH_PHRASE`, as the gateway's does, so both
    layers say the same thing. Pure ASGI like the header middlewares, so it never buffers the
    analyze stream it passes through.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and b"%2f" in (scope.get("raw_path") or b"").lower():
            refusal = JSONResponse(status_code=404, content=not_found_body(EDGE_PATH_PHRASE))
            await refusal(scope, receive, send)
            return
        await self.app(scope, receive, send)


class InternalErrorMiddleware:
    """Answers an exception nothing else converted with the API's own 500.

    Starlette writes the 500 for an unhandled exception from
    `ServerErrorMiddleware`, which it always places outside every middleware
    the app adds, and an exception handler registered for `Exception` is run
    from that same layer. So that 500 left without the security, cache and
    CORS headers every other answer carries, and without an access-log line
    (#631). Answering it here, innermost, sends it out through all of them
    like any other error. The body is the `internal` failure the analyze
    stream already answers; the exception's own text goes to the log and
    never to the caller, since it is written for whoever reads the log.

    A response that has already started cannot be replaced, so that exception
    is raised on and the server ends the connection as before. Its headers
    left with the start of the response.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        started = False

        async def send_tracking(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, receive, send_tracking)
        except Exception:
            if started:
                raise
            # No server sees this exception any more, so its traceback is
            # logged here, through the same redacting root handler.
            _error_log.exception("Unhandled error in %s %s", scope["method"], scope["path"])
            answer = JSONResponse(
                status_code=500,
                content={"detail": INTERNAL_DETAIL, "error": error_object(ErrorCode.internal)},
            )
            await answer(scope, receive, send)


# Added first, so it sits innermost, next to the router: every middleware added
# below wraps the 500 it answers, which is what gives that answer the CORS,
# security and cache headers, a line in the access log, and a count in the
# metrics under its route.
app.add_middleware(InternalErrorMiddleware)

# Added next, so it sits just inside every other layer: every middleware added
# below wraps its answer, which is what gives it the CORS, security and cache
# headers the edge record holds, a line in the access log, and a count in the
# metrics (under `unmatched`, since no route claimed it).
app.add_middleware(EncodedSlashMiddleware)

# Added next, so it sits just outside the slash check and inside every other
# layer. None of those layers reads a request body, so it still refuses an
# oversized body before routing, any dependency or the JSON parse, and inside
# rather than outermost its refusal leaves the way every other 4xx does: with
# the CORS header a cross-origin caller needs to read it, the security headers,
# an access-log line and a metrics sample.
app.add_middleware(body_limit.BodySizeLimitMiddleware, max_bytes=MAX_REQUEST_BYTES)

# A national wildfire viewport is the largest body this API serves: ~1.5 MB of
# perimeter geometry. Everything else here is small enough that the 1 KB floor
# skips it, so this costs nothing on the common path.
#
# Starlette's default `compresslevel` is 9, which is the wrong end of the curve
# for JSON. Measured 2026-09-14 on the real national coarse body (1,550,397
# bytes) with this image's Python:
#
#     level 1: 495,122 B    7 ms       level 6: 412,821 B    37 ms
#     level 5: 415,668 B   21 ms       level 9: 411,260 B   161 ms
#
# Level 9 spends 124 ms more CPU per request than level 6 to save 1,561 bytes,
# which is 0.4%. Starlette compresses a body of 128 KiB or more on a worker
# thread (`thread_minimum_size`), so a body this size no longer holds the event
# loop (longest loop gap 7.4 ms through the middleware, measured in #653 on
# 2026-10-06), but that time is still the pod's CPU and still the response's
# latency. 6 is zlib's own default and is where this body stops gaining size
# and starts costing time. Re-measure on the same body before moving it; the
# shape of the curve belongs to the data.
app.add_middleware(GZipMiddleware, minimum_size=1024, compresslevel=6)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    # Without this a cross-origin caller can see a 429/503 but not read how
    # long Retry-After told it to back off.
    expose_headers=["Retry-After"],
)


# Registered for ApiError rather than HTTPException: Starlette resolves a
# handler by walking the exception's MRO, so this claims every coded error and
# leaves a plain HTTPException (the document pages' 404) on FastAPI's stock
# body.
#
# Starlette types every handler as taking a bare Exception, because it cannot
# relate the class it is keyed on to the handler's parameter. It only ever calls
# this one with an ApiError, so the narrower signature is the true one.
app.add_exception_handler(ApiError, api_error_handler)  # type: ignore[arg-type]
# FastAPI's own 422, kept in its shape; see `validation_error_handler`.
app.add_exception_handler(RequestValidationError, validation_error_handler)  # type: ignore[arg-type]


@app.middleware("http")
async def access_log(request: Request, call_next) -> Response:
    """One log line per request, with the real client IP.

    Only the API surface and errors are logged: the SPA/static assets and the
    Kubernetes probe hits to "/" are dropped so real browser activity isn't
    buried under health-check noise.
    """
    start = time.perf_counter()
    response = await call_next(request)
    path = request.url.path
    if path.startswith("/api/") or response.status_code >= 400:
        elapsed_ms = (time.perf_counter() - start) * 1000
        _access_log.info(
            "%s %s %d (%.0f ms) client=%s",
            request.method,
            path,
            response.status_code,
            elapsed_ms,
            _client_ip(request),
        )
    return response


# Registered after the access log so it wraps it (last added runs outermost):
# the duration observed includes every middleware below, and a request no
# route matched is still counted.
app.middleware("http")(telemetry.metrics_middleware)


app.include_router(router, prefix="/api")
app.include_router(destinations_router, prefix="/api")
app.include_router(config_router, prefix="/api")
app.include_router(geocode_router, prefix="/api")
app.include_router(version_router, prefix="/api")
app.include_router(capabilities_router, prefix="/api")
app.include_router(wildfires_router, prefix="/api")
app.include_router(smoke_router, prefix="/api")
app.include_router(avalanche_router, prefix="/api")
app.include_router(closures_router, prefix="/api")
app.include_router(landmarks_router, prefix="/api")
app.include_router(snow_depth_router, prefix="/api")
app.include_router(fire_activity_router, prefix="/api")
app.include_router(reports_router, prefix="/api")
# Must stay last of the /api routers: it matches every path under the prefix, so
# anything registered after it would be unreachable.
app.include_router(notfound_router, prefix="/api")


# Dedicated probe target: answers without touching the static mount (a probe
# shouldn't depend on the SPA build being present) and stays out of the access
# log above, which only records /api/* and errors.
@app.get("/healthz", tags=["metadata"], summary="Liveness probe")
async def healthz() -> dict[str, str]:
    return {"status": "ok"}


# Uptime monitors reach for HEAD by default, and FastAPI's APIRoute (unlike
# Starlette's plain Route) does not imply it from GET. Registered separately
# rather than as a second method on the route above, which would emit two
# operations sharing one operationId and make the generated schema invalid.
@app.head("/healthz", include_in_schema=False)
async def healthz_head() -> dict[str, str]:
    return {"status": "ok"}


# Swagger UI, served from assets baked into the image rather than a CDN, so the
# reference page makes no third-party requests: nothing to jsdelivr, nothing to
# Google Fonts, no visitor IP handed to either. That also keeps /docs working
# under a strict CSP. A source checkout has no build output, so local `uvicorn`
# falls back to the CDN rather than serving a blank page.
_swagger_dir = static_dir / "swagger-ui"
_swagger_base = (
    "/swagger-ui"
    if _swagger_dir.is_dir()
    else "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5"
)


# Rendered once at import rather than per request: the page is the same bytes
# every time, and its Content-Security-Policy is derived from those bytes (the
# init script FastAPI writes inline is allowed by hash), so the two cannot
# describe different pages.
#
# `body` is typed bytes or memoryview, since Starlette accepts either; this
# response always renders bytes, and bytes() of bytes is the same object's value.
_DOCS_HTML = bytes(
    get_swagger_ui_html(
        openapi_url=_OPENAPI_URL,
        title=f"{app.title} API reference",
        swagger_js_url=f"{_swagger_base}/swagger-ui-bundle.js",
        swagger_css_url=f"{_swagger_base}/swagger-ui.css",
        swagger_favicon_url="/favicon-32.png",
    ).body
).decode()

DOCS_PATH = "/docs"

# Only the CDN fallback above needs an entry here: the shipped image serves
# both assets from this origin, which 'self' already covers.
_DOCS_ASSET_ORIGINS = () if _swagger_dir.is_dir() else ("https://cdn.jsdelivr.net",)


@app.get(DOCS_PATH, include_in_schema=False)
async def swagger_ui() -> HTMLResponse:
    return HTMLResponse(_DOCS_HTML)


# Added after every route, so it wraps them all and every response leaves with
# these headers — a route's, a static file's, and one an inner middleware
# produced without reaching a route at all. The cache-header middleware below
# is added after this one and so sits outside it; the two read different
# headers, so the order between them carries nothing.
app.add_middleware(
    security_headers.SecurityHeadersMiddleware,
    csp_by_path={DOCS_PATH: security_headers.docs_csp(_DOCS_HTML, _DOCS_ASSET_ORIGINS)},
)


# Beside the security headers, and for the same reason: the rule follows the
# build output layout, so the app owns it. The two read different headers, so
# the order between them carries nothing.
app.add_middleware(cache_headers.CacheHeadersMiddleware)


# The public document pages, each built as its own SPA entry so a shared link
# is a real document with its own title and unfurl rather than app state.
#
# Two pages rather than one covering both, because that is how they get asked
# for: app stores, payment processors and data providers want a privacy link
# and a terms link separately, and a "Terms" label pointing at /privacy is a
# small lie told in the URL bar.
#
# The static mount below would already serve these files as directory indexes,
# but only at /privacy/ and /terms/, 307ing the bare paths to the trailing
# slash first. These routes exist so the canonical URL is the one people
# actually type and paste. Both spellings work; only these avoid the redirect.
#
# Registered unconditionally and 404ing on a missing file, rather than being
# skipped when the build output is absent: a route that disappears in a source
# checkout is a route the tests cannot describe.
#
# HEAD is named explicitly for the reason /healthz above spells out, and it
# matters more here: link checkers and unfurlers reach for HEAD, and without it
# the canonical URLs these routes exist to protect would hand exactly those
# clients the 307 they were added to avoid. Both methods fit on one route
# because include_in_schema=False keeps the pair out of the schema entirely, so
# the duplicate-operationId problem that forced /healthz into two handlers
# cannot arise.
#
# The paths stay module-level names rather than closure variables so the tests
# can point them at a tmp_path and exercise both the present and absent cases.
_privacy_page = static_dir / "privacy" / "index.html"
_terms_page = static_dir / "terms" / "index.html"
# How the Bluebird score is worked out (record 0366), linked from the card's
# info popup and the panel's footer, and built the way the two above are.
_scoring_page = static_dir / "scoring" / "index.html"


def _document_response(page: Path) -> FileResponse:
    if not page.is_file():
        raise HTTPException(status_code=404)
    return FileResponse(page)


@app.api_route("/privacy", methods=["GET", "HEAD"], include_in_schema=False)
async def privacy_page() -> FileResponse:
    return _document_response(_privacy_page)


@app.api_route("/terms", methods=["GET", "HEAD"], include_in_schema=False)
async def terms_page() -> FileResponse:
    return _document_response(_terms_page)


@app.api_route("/scoring", methods=["GET", "HEAD"], include_in_schema=False)
async def scoring_page() -> FileResponse:
    return _document_response(_scoring_page)


# The app itself at a second path: a link to /tutorial opens it with the
# guided tutorial running (#536), the way a link to /privacy opens that page.
# The document is the app's own index.html and the browser reads the path
# (`TUTORIAL_PATH` in `frontend/src/utils/tourSteps.ts`, whose test reads this
# file). Without the route the static mount, finding no such directory, would
# answer 404.html.
_app_page = static_dir / "index.html"


@app.api_route("/tutorial", methods=["GET", "HEAD"], include_in_schema=False)
async def tutorial_page() -> FileResponse:
    return _document_response(_app_page)


if static_dir.exists():
    app.mount("/", StaticFiles(directory=static_dir, html=True), name="static")
