from __future__ import annotations

import asyncio
import json
import os
import subprocess
import sys
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path

import psycopg
import pytest
from conftest import dest, fake_response
from fastapi import Request
from fastapi.testclient import TestClient
from test_geocode import _patch_client

from app import db, ratelimit
from app.main import app
from app.ratelimit import shared
from app.routes import geocode as geocode_mod
from app.services import air_quality as aqi_mod
from app.services import osm as osm_mod
from app.services import weather as weather_mod

client = TestClient(app)


# ── Helpers ────────────────────────────────────────────────────────────────


class _Clock:
    """Injectable monotonic clock so refill math is tested without sleeping."""

    def __init__(self, t: float = 0.0):
        self.t = t

    def __call__(self) -> float:
        return self.t


def _request(headers: dict[str, str] | None = None, peer: tuple | None = ("198.51.100.7", 4242)) -> Request:
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/api/analyze",
        "query_string": b"",
        "headers": [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()],
        "client": peer,
    }
    return Request(scope)


def _window(inverted: bool = False) -> dict[str, str]:
    now = datetime.now(UTC)
    start, end = now, now + timedelta(days=1)
    if inverted:
        start, end = end, start
    return {"start_datetime": start.isoformat(), "end_datetime": end.isoformat()}


def _analyze_payload(inverted: bool = True) -> dict:
    # An inverted window fails with 400 inside the handler, past the rate-limit
    # dependency but before any upstream call — the cheapest real request.
    return {
        "destination_types": ["peak"],
        "polygon": {
            "type": "Polygon",
            "coordinates": [[[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1], [0, 0]]],
        },
        **_window(inverted=inverted),
    }


def _sse_events(text: str) -> list[dict]:
    events = []
    for block in text.split("\n\n"):
        for line in block.split("\n"):
            if line.startswith("data: "):
                events.append(json.loads(line[6:]))
    return events


class _AlwaysShed:
    """Budget stand-in whose slot always sheds."""

    def slot(self):
        return self

    async def __aenter__(self):
        raise ratelimit.BudgetExhausted("test provider")

    async def __aexit__(self, *exc):
        return False


# ── Token bucket / RateLimiter ─────────────────────────────────────────────


def test_bucket_allows_burst_then_denies():
    clock = _Clock()
    limiter = ratelimit.RateLimiter(60, 3, clock=clock)
    assert all(limiter.check("a")[0] for _ in range(3))
    allowed, retry_after = limiter.check("a")
    assert not allowed
    assert retry_after == 1.0  # 60/min = 1 token/s, bucket at exactly 0


def test_bucket_refills_over_time():
    clock = _Clock()
    limiter = ratelimit.RateLimiter(60, 1, clock=clock)
    assert limiter.check("a")[0]
    assert not limiter.check("a")[0]
    clock.t = 1.01
    assert limiter.check("a")[0]


def test_retry_after_shrinks_as_refill_progresses():
    clock = _Clock()
    limiter = ratelimit.RateLimiter(60, 1, clock=clock)
    limiter.check("a")
    _, at_zero = limiter.check("a")
    clock.t = 0.5
    _, at_half = limiter.check("a")
    assert at_half < at_zero


def test_disabled_limiter_always_allows():
    limiter = ratelimit.RateLimiter(0, 1)
    assert all(limiter.check("a")[0] for _ in range(100))


def test_keys_are_isolated():
    clock = _Clock()
    limiter = ratelimit.RateLimiter(60, 1, clock=clock)
    assert limiter.check("a")[0]
    assert not limiter.check("a")[0]
    assert limiter.check("b")[0]


def test_eviction_drops_full_buckets_first():
    clock = _Clock()
    limiter = ratelimit.RateLimiter(60, 1, max_keys=2, clock=clock)
    limiter.check("a")
    limiter.check("b")
    # Both refill to full; a full bucket carries no enforcement state, so both
    # are evictable and the new key gets a bucket without touching real state.
    clock.t = 2.0
    assert limiter.check("c")[0]
    assert set(limiter._buckets) == {"c"}


def test_eviction_keeps_depleted_buckets_when_possible():
    clock = _Clock()
    limiter = ratelimit.RateLimiter(60, 1, max_keys=2, clock=clock)
    limiter.check("hot")  # depleted: mid-refill, still enforcement-relevant
    clock.t = 1.5
    limiter.check("idle")  # brand-new at t=1.5
    clock.t = 1.6  # "hot" refilled (>=1s passed), "idle" is mid-refill
    assert limiter.check("new")[0]
    assert "idle" in limiter._buckets  # survived: only the full bucket was dropped
    assert "hot" not in limiter._buckets


def test_eviction_drops_the_least_recently_touched_half_when_no_bucket_is_full():
    # Every bucket is mid-refill, so the fallback drops the half touched
    # longest ago. "a" was created first and touched again since, so "b" is
    # the one to go: a spoofed-address flood cannot grow the dict, and an
    # address still knocking keeps its state.
    clock = _Clock()
    limiter = ratelimit.RateLimiter(60, 1, max_keys=2, clock=clock)
    limiter.check("a")
    clock.t = 0.2
    limiter.check("b")
    clock.t = 0.4
    limiter.check("a")
    clock.t = 0.5
    limiter.check("c")
    assert set(limiter._buckets) == {"a", "c"}


def test_a_clock_that_runs_backwards_moves_no_time():
    # Production reads a monotonic clock; the limiter takes any clock, and one
    # that stepped back must not credit the same seconds again on the way up.
    clock = _Clock(100.0)
    limiter = ratelimit.RateLimiter(60, 1, clock=clock)
    assert limiter.check("a")[0]
    clock.t = 90.0
    assert limiter.check("a") == (False, 1.0)
    clock.t = 100.0
    # Back at the instant it spent its token, and no time has passed since.
    assert limiter.check("a") == (False, 1.0)


def test_reset_clears_state():
    limiter = ratelimit.RateLimiter(60, 1)
    limiter.check("a")
    assert not limiter.check("a")[0]
    limiter.reset()
    assert limiter.check("a")[0]


# ── client_key ─────────────────────────────────────────────────────────────


def test_client_key_prefers_cf_connecting_ip():
    req = _request({"cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "10.0.0.1, 172.16.0.1"})
    assert ratelimit.client_key(req) == "203.0.113.9"


def test_client_key_takes_rightmost_xff_hop():
    # The leftmost hop is client-typed; rotating it must not mint new buckets.
    spoof_a = _request({"x-forwarded-for": "1.1.1.1, 198.51.100.99"})
    spoof_b = _request({"x-forwarded-for": "2.2.2.2, 198.51.100.99"})
    assert ratelimit.client_key(spoof_a) == "198.51.100.99"
    assert ratelimit.client_key(spoof_a) == ratelimit.client_key(spoof_b)


def test_client_key_falls_back_to_socket_peer():
    assert ratelimit.client_key(_request()) == "198.51.100.7"


def test_client_key_dash_without_peer():
    assert ratelimit.client_key(_request(peer=None)) == "-"


def _key_for(address: str) -> str:
    return ratelimit.client_key(_request({"cf-connecting-ip": address}))


def test_ipv6_addresses_in_one_slash_64_share_a_key():
    # Every IPv6 client holds at least a /64, so a key per address let one
    # client mint a fresh bucket per request from its own block (#627).
    assert _key_for("2001:db8::1") == _key_for("2001:db8::ffff:2")
    assert _key_for("2001:db8::1") == _key_for("2001:db8:0:0:abcd:ef01:2345:6789")
    assert _key_for("2001:db8::1") != _key_for("2001:db8:0:1::1")


def test_two_spellings_of_one_ipv6_address_are_one_key():
    assert _key_for("2001:DB8::1") == _key_for("2001:db8:0::1")


def test_ipv4_keys_stay_whole_addresses():
    assert _key_for("203.0.113.9") != _key_for("203.0.113.10")
    # An IPv4 client written in IPv6's mapped form is the same client.
    assert _key_for("::ffff:203.0.113.9") == _key_for("203.0.113.9")


def test_ipv6_addresses_in_one_slash_64_share_one_bucket(monkeypatch):
    monkeypatch.setattr(ratelimit.client, "GEOCODE_LIMITER", ratelimit.RateLimiter(60, 1))

    _patch_client(monkeypatch, fake_response([]))

    def search(address: str, q: str) -> int:
        return client.get(
            "/api/geocode", params={"q": q}, headers={"cf-connecting-ip": address}
        ).status_code

    assert search("2001:db8::1", "a1") == 200
    # The next address in the same /64 finds the bucket the first one emptied.
    assert search("2001:db8::2", "a2") == 429
    # A different /64 is a different client.
    assert search("2001:db8:0:1::1", "a3") == 200


def test_the_geocode_bucket_books_the_gate_no_faster_than_it_serves():
    # One address must not be able to keep the pod-wide Nominatim gate booked
    # ahead and shed every other visitor's search (#627). Over its first
    # minute a bucket spends its burst plus a minute's refill, which has to fit
    # in the slots the gate opens in that minute. Read off the defaults, since
    # conftest swaps the live limiter and gate for disabled ones.
    gate_per_minute = 60_000 / ratelimit.upstream.NOMINATIM_MIN_INTERVAL_MS
    first_minute = (
        ratelimit.client.RATE_LIMIT_GEOCODE_PER_MINUTE + ratelimit.client.RATE_LIMIT_GEOCODE_BURST
    )
    assert first_minute <= gate_per_minute


# ── Route enforcement: 429 ─────────────────────────────────────────────────


def test_analyze_429_after_burst(monkeypatch):
    monkeypatch.setattr(ratelimit.client, "ANALYZE_LIMITER", ratelimit.RateLimiter(60, 1))
    assert client.post("/api/analyze", json=_analyze_payload()).status_code == 400
    resp = client.post("/api/analyze", json=_analyze_payload())
    assert resp.status_code == 429
    assert int(resp.headers["retry-after"]) >= 1
    assert resp.json()["detail"] == "Too many requests from this connection. Try again later."
    assert resp.json()["error"] == {"code": "rate_limited", "retryable": True}


def test_stream_shares_analyze_bucket_and_429_is_plain_http(monkeypatch):
    monkeypatch.setattr(ratelimit.client, "ANALYZE_LIMITER", ratelimit.RateLimiter(60, 1))
    assert client.post("/api/analyze", json=_analyze_payload()).status_code == 400
    # The second request lands on the stream endpoint: same bucket, and the
    # refusal is a plain 429 JSON response, not an SSE error event.
    resp = client.post("/api/analyze/stream", json=_analyze_payload())
    assert resp.status_code == 429
    assert resp.headers["retry-after"]
    assert resp.json()["detail"].startswith("Too many requests")
    # A per-address refusal is the client's own bucket, distinct from the
    # upstream's 429 an analysis can hit mid-flight.
    assert resp.json()["error"] == {"code": "rate_limited", "retryable": True}


def test_geocode_bucket_independent_of_analyze(monkeypatch):
    monkeypatch.setattr(ratelimit.client, "ANALYZE_LIMITER", ratelimit.RateLimiter(60, 1))
    monkeypatch.setattr(ratelimit.client, "GEOCODE_LIMITER", ratelimit.RateLimiter(60, 1))

    _patch_client(monkeypatch, fake_response([]))

    # Drain the analyze bucket; geocode must still have its own token.
    assert client.post("/api/analyze", json=_analyze_payload()).status_code == 400
    assert client.get("/api/geocode", params={"q": "Rainier"}).status_code == 200
    resp = client.get("/api/geocode", params={"q": "Rainier"})
    assert resp.status_code == 429
    assert resp.headers["retry-after"]
    assert resp.json()["error"] == {"code": "rate_limited", "retryable": True}


# ── Route enforcement: 503 shed ────────────────────────────────────────────


def test_analyze_503_when_overpass_budget_sheds(monkeypatch):
    async def shed(*args, **kwargs):
        raise ratelimit.BudgetExhausted("OpenStreetMap (Overpass)")

    monkeypatch.setattr(osm_mod, "query_osm", shed)
    resp = client.post("/api/analyze", json=_analyze_payload(inverted=False))
    assert resp.status_code == 503
    assert resp.headers["retry-after"] == str(ratelimit.SHED_RETRY_AFTER_S)
    assert "busy" in resp.json()["detail"]
    assert resp.json()["error"] == {"code": "busy", "retryable": True}


def test_analyze_503_when_weather_budget_sheds(monkeypatch):
    async def one_peak(*args, **kwargs):
        return [dest(0.05, 0.05, name="Peak", elevation_ft=None, osm_id=None)]

    async def shed(*args, **kwargs):
        raise ratelimit.BudgetExhausted("Open-Meteo (weather service)")

    async def no_aqi(destinations, *args, **kwargs):
        return [None] * len(destinations)

    monkeypatch.setattr(osm_mod, "query_osm", one_peak)
    monkeypatch.setattr(weather_mod, "fetch_weather_batch", shed)
    monkeypatch.setattr(weather_mod, "fetch_cloud_batch", no_aqi)
    monkeypatch.setattr(aqi_mod, "fetch_aqi_batch", no_aqi)
    resp = client.post("/api/analyze", json=_analyze_payload(inverted=False))
    assert resp.status_code == 503
    assert resp.headers["retry-after"] == str(ratelimit.SHED_RETRY_AFTER_S)
    assert resp.json()["error"] == {"code": "busy", "retryable": True}


def test_stream_budget_shed_arrives_as_error_event(monkeypatch):
    async def shed(*args, **kwargs):
        raise ratelimit.BudgetExhausted("OpenStreetMap (Overpass)")

    monkeypatch.setattr(osm_mod, "query_osm", shed)
    resp = client.post("/api/analyze/stream", json=_analyze_payload(inverted=False))
    assert resp.status_code == 200  # stream already open; failure is an event
    events = _sse_events(resp.text)
    assert events[-1]["type"] == "error"
    assert "busy" in events[-1]["message"]
    # The stream has no status code to carry the failure, so the same coded
    # member rides the event.
    assert events[-1]["error"] == {"code": "busy", "retryable": True}


def test_aqi_budget_shed_degrades_to_none(monkeypatch):
    monkeypatch.setattr(ratelimit, "AQI_BUDGET", _AlwaysShed())
    dests = [dest(0.0, 0.0) for _ in range(3)]
    now = datetime.now(UTC)
    out = asyncio.run(aqi_mod.fetch_aqi_batch(dests, now, now + timedelta(days=1)))
    assert out == [None, None, None]


def test_geocode_503_when_gate_queue_is_full(monkeypatch):
    gate = ratelimit.MinIntervalGate("Nominatim (place search)", 10.0, max_wait_s=0.0)
    monkeypatch.setattr(ratelimit, "NOMINATIM_GATE", gate)

    _patch_client(monkeypatch, fake_response([]))

    assert client.get("/api/geocode", params={"q": "Baker"}).status_code == 200
    # A different place, because a repeat of the first is answered from the
    # geocode cache without reaching the gate.
    resp = client.get("/api/geocode", params={"q": "Rainier"})
    assert resp.status_code == 503
    assert int(resp.headers["retry-after"]) >= 1
    assert resp.json()["error"] == {"code": "busy", "retryable": True}


# ── UpstreamBudget ─────────────────────────────────────────────────────────


def test_budget_caps_concurrency():
    async def scenario():
        budget = ratelimit.UpstreamBudget("test", 2, wait_s=5.0)
        active = 0
        peak = 0

        async def worker():
            nonlocal active, peak
            async with budget.slot():
                active += 1
                peak = max(peak, active)
                await asyncio.sleep(0.01)
                active -= 1

        await asyncio.gather(*(worker() for _ in range(6)))
        return peak

    assert asyncio.run(scenario()) == 2


def test_budget_sheds_after_bounded_wait():
    async def scenario():
        budget = ratelimit.UpstreamBudget("test", 1, wait_s=0.02)

        async def holder():
            async with budget.slot():
                await asyncio.sleep(0.2)

        hold = asyncio.create_task(holder())
        await asyncio.sleep(0.01)
        try:
            async with budget.slot():
                return None
        except ratelimit.BudgetExhausted as exc:
            return exc
        finally:
            hold.cancel()

    exc = asyncio.run(scenario())
    assert isinstance(exc, ratelimit.BudgetExhausted)
    assert exc.retry_after_s == ratelimit.SHED_RETRY_AFTER_S
    assert "busy" in exc.message


def test_budget_releases_slot_on_exception():
    async def scenario():
        budget = ratelimit.UpstreamBudget("test", 1, wait_s=0.05)
        try:
            async with budget.slot():
                raise RuntimeError("boom")
        except RuntimeError:
            pass
        async with budget.slot():
            return True

    assert asyncio.run(scenario())


# ── MinIntervalGate ────────────────────────────────────────────────────────


def test_gate_spaces_consecutive_calls():
    async def scenario():
        gate = ratelimit.MinIntervalGate("test", 0.05)
        loop = asyncio.get_running_loop()
        t0 = loop.time()
        await gate.acquire()
        await gate.acquire()
        return loop.time() - t0

    assert asyncio.run(scenario()) >= 0.05


def test_gate_sheds_when_queue_exceeds_max_wait():
    async def scenario():
        gate = ratelimit.MinIntervalGate("test", 10.0, max_wait_s=0.05)
        await gate.acquire()
        try:
            await gate.acquire()
        except ratelimit.BudgetExhausted as exc:
            return exc
        return None

    exc = asyncio.run(scenario())
    assert isinstance(exc, ratelimit.BudgetExhausted)
    assert exc.retry_after_s == 10


def test_a_gate_without_the_shared_cache_spaces_calls_by_its_pod_interval():
    # Per pod, every replica runs a gate of its own, so the spacing that keeps
    # the deployment under Nominatim's policy is the pod's, not the shared one.
    async def scenario():
        gate = ratelimit.MinIntervalGate("test", 0.01, pod_interval_s=10.0, max_wait_s=0.05)
        await gate.acquire()
        try:
            await gate.acquire()
        except ratelimit.BudgetExhausted as exc:
            return exc
        return None

    exc = asyncio.run(scenario())
    assert isinstance(exc, ratelimit.BudgetExhausted)
    assert exc.retry_after_s == 10


def test_the_nominatim_gate_stays_under_the_policy_either_way():
    # 1 a second is the policy; the per-pod spacing has to cover the most
    # replicas the production autoscaler runs (maxReplicas 10, 2026-10-18).
    assert ratelimit.upstream.NOMINATIM_MIN_INTERVAL_MS >= 1000
    assert ratelimit.upstream.NOMINATIM_POD_MIN_INTERVAL_MS >= 10 * 1000


def test_gate_zero_interval_is_a_noop():
    async def scenario():
        gate = ratelimit.MinIntervalGate("test", 0.0)
        for _ in range(50):
            await gate.acquire()
        return True

    assert asyncio.run(scenario())


# ── Capabilities contract ──────────────────────────────────────────────────


def test_capabilities_publishes_live_limiter_values(monkeypatch):
    monkeypatch.setattr(ratelimit.client, "ANALYZE_LIMITER", ratelimit.RateLimiter(12, 6))
    monkeypatch.setattr(ratelimit.client, "DESTINATIONS_LIMITER", ratelimit.RateLimiter(30, 10))
    monkeypatch.setattr(ratelimit.client, "GEOCODE_LIMITER", ratelimit.RateLimiter(30, 10))
    monkeypatch.setattr(ratelimit.client, "WILDFIRES_LIMITER", ratelimit.RateLimiter(90, 30))
    monkeypatch.setattr(ratelimit.client, "SMOKE_LIMITER", ratelimit.RateLimiter(90, 30))
    monkeypatch.setattr(ratelimit.client, "AVALANCHE_LIMITER", ratelimit.RateLimiter(90, 30))
    monkeypatch.setattr(ratelimit.client, "CLOSURES_LIMITER", ratelimit.RateLimiter(90, 30))
    monkeypatch.setattr(ratelimit.client, "LANDMARKS_LIMITER", ratelimit.RateLimiter(90, 30))
    monkeypatch.setattr(ratelimit.client, "SNOW_DEPTH_LIMITER", ratelimit.RateLimiter(30, 10))
    monkeypatch.setattr(ratelimit.client, "FIRE_ACTIVITY_LIMITER", ratelimit.RateLimiter(90, 30))
    monkeypatch.setattr(ratelimit.client, "REPORTS_LIMITER", ratelimit.RateLimiter(30, 10))
    rate = client.get("/api/capabilities").json()["limits"]["rate"]
    assert rate == {
        "analyze_per_minute": 12,
        "analyze_burst": 6,
        "destinations_per_minute": 30,
        "destinations_burst": 10,
        "geocode_per_minute": 30,
        "geocode_burst": 10,
        "wildfires_per_minute": 90,
        "wildfires_burst": 30,
        "smoke_per_minute": 90,
        "smoke_burst": 30,
        "avalanche_per_minute": 90,
        "avalanche_burst": 30,
        "closures_per_minute": 90,
        "closures_burst": 30,
        "landmarks_per_minute": 90,
        "landmarks_burst": 30,
        "snow_depth_per_minute": 30,
        "snow_depth_burst": 10,
        "fire_activity_per_minute": 90,
        "fire_activity_burst": 30,
        "reports_per_minute": 30,
        "reports_burst": 10,
    }


# ── Env config ─────────────────────────────────────────────────────────────


def test_env_overrides_and_bad_values_fall_back():
    # The knobs are read at import, so a fresh interpreter reads them the way
    # a starting pod does. Reloading the package in this process instead would
    # swap every class it defines (BudgetExhausted among them) under the tests
    # that built instances of the one before, and fail them by run order.
    probe = (
        "import json\n"
        "from app import ratelimit\n"
        "print(json.dumps([\n"
        "    ratelimit.RATE_LIMIT_ANALYZE_PER_MINUTE,\n"
        "    ratelimit.client.ANALYZE_LIMITER.per_minute,\n"
        "    ratelimit.UPSTREAM_CONCURRENCY_OVERPASS,\n"
        "]))\n"
    )
    env = {
        **os.environ,
        "RATE_LIMIT_ANALYZE_PER_MINUTE": "99",
        "UPSTREAM_CONCURRENCY_OVERPASS": "not-a-number",
    }
    ran = subprocess.run(
        [sys.executable, "-c", probe],
        cwd=Path(__file__).resolve().parents[1],
        env=env,
        capture_output=True,
        text=True,
        check=True,
    )
    per_minute, limiter_per_minute, overpass = json.loads(ran.stdout.splitlines()[-1])
    assert per_minute == 99
    assert limiter_per_minute == 99
    assert overpass == 2  # default kept


# ── The shared cache's fallbacks (#760) ────────────────────────────────────
#
# The shared path itself is tested against a real database in
# test_ratelimit_shared.py. These hold what needs none: when a guard must not
# ask the database at all, and what it does when the database cannot answer.


@pytest.fixture
def shared_cache_down(monkeypatch):
    """A writable shared cache whose every connection fails; yields the attempts."""
    attempts: list[str] = []

    @asynccontextmanager
    async def down():
        attempts.append("connect")
        raise db.DatabaseUnavailable("the shared cache is down")
        yield  # never reached; makes this a generator

    monkeypatch.setattr(db, "writable", lambda: True)
    monkeypatch.setattr(db, "connection", down)
    shared.reset()
    yield attempts
    shared.reset()


@pytest.fixture
def shared_cache_forbidden(monkeypatch):
    """A writable shared cache that fails the test if anything connects to it."""

    @asynccontextmanager
    async def forbidden():
        raise AssertionError("a guard asked the database when it must not")
        yield  # never reached; makes this a generator

    monkeypatch.setattr(db, "writable", lambda: True)
    monkeypatch.setattr(db, "connection", forbidden)
    shared.reset()
    yield
    shared.reset()


async def test_disabled_guards_never_ask_the_database(shared_cache_forbidden):
    # The suite's autouse fixture disables every guard this way, so a database
    # call here would put one on every route test that has a database.
    assert await ratelimit.RateLimiter(0, 1).take("a") == (True, 0.0)
    await ratelimit.MinIntervalGate("test", 0.0).acquire()
    await ratelimit.WeightedBudget("test", 0).acquire(10_000)


async def test_a_read_only_pod_counts_on_its_own(monkeypatch):
    @asynccontextmanager
    async def forbidden():
        raise AssertionError("a read-only pod asked to write a counter")
        yield  # never reached; makes this a generator

    monkeypatch.setattr(db, "writable", lambda: False)
    monkeypatch.setattr(db, "connection", forbidden)
    limiter = ratelimit.RateLimiter(60, 1)
    assert (await limiter.take("a"))[0]
    assert not (await limiter.take("a"))[0]


async def test_an_unanswerable_database_falls_back_to_the_pods_own_bucket(shared_cache_down):
    limiter = ratelimit.RateLimiter(60, 1, name="test")
    assert await limiter.take("a") == (True, 0.0)
    allowed, retry_after = await limiter.take("a")
    assert not allowed and retry_after > 0
    # The first failure pauses the shared path, so an outage costs one
    # request the wait rather than every request.
    assert shared_cache_down == ["connect"]


def test_an_unanswerable_database_never_answers_500(shared_cache_down, monkeypatch):
    monkeypatch.setattr(ratelimit.client, "ANALYZE_LIMITER", ratelimit.RateLimiter(60, 1))
    assert client.post("/api/analyze", json=_analyze_payload()).status_code == 400
    assert client.post("/api/analyze", json=_analyze_payload()).status_code == 429


async def test_a_statement_the_database_refuses_falls_back(monkeypatch):
    class _Refusing:
        async def execute(self, *args, **kwargs):
            raise psycopg.errors.UndefinedTable('relation "rate_buckets" does not exist')

    @asynccontextmanager
    async def refusing():
        yield _Refusing()

    monkeypatch.setattr(db, "writable", lambda: True)
    monkeypatch.setattr(db, "connection", refusing)
    shared.reset()
    try:
        assert (await ratelimit.RateLimiter(60, 1).take("a"))[0]
    finally:
        shared.reset()


async def test_a_slow_database_falls_back_within_the_bound(monkeypatch):
    @asynccontextmanager
    async def hanging():
        await asyncio.sleep(10)
        yield None

    monkeypatch.setattr(db, "writable", lambda: True)
    monkeypatch.setattr(db, "connection", hanging)
    monkeypatch.setattr(shared, "TIMEOUT_S", 0.01)
    shared.reset()
    try:
        assert (await ratelimit.RateLimiter(60, 1).take("a"))[0]
    finally:
        shared.reset()


async def test_the_gate_falls_back_to_this_pods_spacing(shared_cache_down):
    gate = ratelimit.MinIntervalGate("test", 10.0, max_wait_s=0.0)
    await gate.acquire()
    with pytest.raises(ratelimit.BudgetExhausted) as exc:
        await gate.acquire()
    assert exc.value.retry_after_s == 10


async def test_the_budget_falls_back_to_this_pods_window(shared_cache_down):
    clock = _Clock()
    budget = ratelimit.WeightedBudget("test", 60, max_wait_s=15, clock=clock)
    await budget.acquire(60)
    with pytest.raises(ratelimit.BudgetExhausted) as exc:
        await budget.acquire(30)
    assert exc.value.retry_after_s == 60


def test_geocode_falls_back_to_this_pods_cache(shared_cache_down, monkeypatch):
    calls: list[str] = []

    class _FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        async def get(self, url, params=None, headers=None):
            calls.append(params["q"])
            return fake_response([{"display_name": "Mount Baker"}])

    monkeypatch.setattr(geocode_mod.httpx, "AsyncClient", lambda *a, **k: _FakeClient())
    first = client.get("/api/geocode", params={"q": "Baker"})
    second = client.get("/api/geocode", params={"q": "Baker"})
    assert first.status_code == second.status_code == 200
    assert second.json() == [{"display_name": "Mount Baker"}]
    assert calls == ["Baker"]
