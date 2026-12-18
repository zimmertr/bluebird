"""The avalanche danger snapshot (#1062).

What is pinned here is what a rating must never become: a zone with no rating
must not read as a low one, and a rating must not arrive without the moment it
expires.
"""

from __future__ import annotations

import json
import logging
from datetime import UTC, datetime

import httpx
import pytest
from conftest import fake_response
from fastapi.testclient import TestClient

from app.main import app
from app.services import avalanche
from app.services.errors import UpstreamError

# One zone as the live map layer sent it on 2026-12-18, its ring cut to four points.
_RING = [[-121.18412, 47.60125], [-120.87, 47.73], [-121.03, 47.88], [-121.18412, 47.60125]]


def _zone(geometry: dict | None = None, **properties) -> dict:
    return {
        "type": "Feature",
        "id": 3024,
        "properties": {
            "name": "Stevens Pass",
            "center": "Northwest Avalanche Center",
            "center_link": "https://www.nwac.us/",
            "center_id": "NWAC",
            "off_season": False,
            "danger": "considerable",
            "danger_level": 3,
            "color": "#ff9933",
            "link": "https://nwac.us/avalanche-forecast/#/stevens-pass",
            "start_date": "2026-12-18T02:00:00",
            "end_date": "2026-12-19T02:00:00",
            **properties,
        },
        "geometry": geometry or {"type": "Polygon", "coordinates": [_RING]},
    }


def _layer(*zones: object) -> str:
    return json.dumps({"type": "FeatureCollection", "features": list(zones)})


def _only(zone: dict) -> dict:
    (parsed,) = avalanche.parse_zones(_layer(zone))
    return parsed["properties"]


def _ms(*parts: int) -> int:
    return int(datetime(*parts, tzinfo=UTC).timestamp() * 1000)


def test_a_rated_zone_keeps_its_level_its_validity_and_the_center_that_wrote_it():
    assert _only(_zone()) == {
        "zone": "Stevens Pass",
        "center": "Northwest Avalanche Center",
        "danger_level": 3,
        # Upstream writes UTC with no offset.
        "valid_from": _ms(2026, 12, 18, 2),
        "valid_until": _ms(2026, 12, 19, 2),
        "url": "https://nwac.us/avalanche-forecast/#/stevens-pass",
    }


@pytest.mark.parametrize("level", [1, 2, 3, 4, 5])
def test_every_level_on_the_danger_scale_passes(level):
    assert _only(_zone(danger_level=level))["danger_level"] == level


@pytest.mark.parametrize(
    "properties",
    [
        {"danger_level": -1},
        {"danger_level": 0},
        {"danger_level": 6},
        {"danger_level": None},
        {"danger_level": "3"},
        {"danger_level": True},
        {"off_season": True},
        # Nothing could ever expire these two.
        {"end_date": None},
        {"end_date": "tomorrow"},
    ],
    ids=str,
)
def test_a_zone_with_no_usable_rating_is_null_and_never_a_number(properties):
    assert _only(_zone(**properties))["danger_level"] is None


def test_the_link_falls_back_to_the_centers_site_and_is_never_a_script():
    assert _only(_zone(link=""))["url"] == "https://www.nwac.us/"
    assert _only(_zone(link="javascript:alert(1)", center_link=None))["url"] is None


def test_both_geometries_pass_rounded():
    many = _zone({"type": "MultiPolygon", "coordinates": [[_RING], [_RING]]})
    single, multi = avalanche.parse_zones(_layer(_zone(), many))
    assert single["geometry"]["coordinates"][0][0] == [-121.1841, 47.6013]
    assert multi["geometry"]["coordinates"][1][0][0] == [-121.1841, 47.6013]


def test_a_zone_that_cannot_be_drawn_is_dropped_and_logged(caplog):
    broken = [None, {}, _zone({"type": "Point", "coordinates": [0, 0]}), _zone({"type": "Polygon", "coordinates": []})]
    with caplog.at_level(logging.WARNING):
        assert len(avalanche.parse_zones(_layer(_zone(), *broken))) == 1
    assert "4 zones that could not be read" in caplog.text


@pytest.mark.parametrize("text", ["", "<html>", "[]", "{}", '{"features": null}', _layer(), _layer({})])
def test_a_file_with_no_readable_zone_is_a_failure_rather_than_an_empty_map(text):
    with pytest.raises(UpstreamError):
        avalanche.parse_zones(text)


async def test_the_fetch_asks_for_the_documented_map_layer(monkeypatch):
    asked = []

    async def get(self, url, **kwargs):
        asked.append(url)
        return fake_response(None, text=_layer(_zone()))

    monkeypatch.setattr(httpx.AsyncClient, "get", get)
    snapshot = await avalanche.fetch_snapshot()
    assert asked == ["https://api.avalanche.org/v2/public/products/map-layer"]
    assert snapshot.zones == 1
    body = json.loads(snapshot.body)
    assert body["type"] == "FeatureCollection"
    assert body["fetched_at"] == snapshot.fetched_at_ms


def test_the_route_serves_the_snapshot_as_held(monkeypatch):
    held = avalanche.Snapshot(1, 1, avalanche.collection_json(1, avalanche.parse_zones(_layer(_zone()))))

    async def fetch():
        return held

    monkeypatch.setattr(avalanche, "ZONES", avalanche.avalanche_cache(fetch=fetch))
    with TestClient(app) as client:
        response = client.get("/api/avalanche")
    assert response.status_code == 200
    assert response.text == held.body


def test_the_route_answers_503_before_any_fetch_has_landed():
    with TestClient(app) as client:
        response = client.get("/api/avalanche")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "snapshot_unavailable"
    assert int(response.headers["Retry-After"]) >= 1


def test_a_pod_asks_for_itself_while_no_row_is_written():
    """A PR preview reads production's database, which has no row until this ships."""
    assert avalanche.SHARED.source == "avalanche"
    assert avalanche.SHARED.fetch_when_absent is True
