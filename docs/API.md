# Using the Bluebird Forecast API

Everything the web app does, it does through this API. There are no accounts and
no authentication. Discovery, geocoding, the limits endpoint, the build
endpoint, and the cached map overlays are open to anyone. `/api/smoke` and
`/api/avalanche` take nothing but the request; `/api/wildfires` takes a bounding box, and
`/api/closures` takes a bounding box and the kind of closure.

Forecasts are the exception. On `bluebirdforecast.com` the two analyze routes
need an Open-Meteo API key in the `X-Open-Meteo-Key` header. One analysis can
spend more than a thousand weighted Open-Meteo calls, this deployment has a
single free-tier quota to answer every visitor from, and it does not spend that
quota on API callers. A keyed request spends the key's own quota instead: the
pod forwards the key to Open-Meteo, and it reaches no log line, no metric, and
no error message: every log record, a traceback included, passes a formatter
that masks it. Open-Meteo sells keys; the `api_key_header` field of
`GET /api/capabilities` names the header to put one in.

The web app needs no key, and stays free. The browser fetches its own forecasts
from Open-Meteo directly, so a visitor's analysis spends the visitor's address
and free-tier quota rather than the deployment's.

A self-hosted instance needs no key either. The requirement is enforced at the
public gateway rather than in the code, so your own instance answers an unkeyed
analyze request from its own free tier.

- **Interactive reference:** [bluebirdforecast.com/docs](https://bluebirdforecast.com/docs)
- **Machine-readable schema:** [bluebirdforecast.com/openapi.json](https://bluebirdforecast.com/openapi.json) (OpenAPI 3.1)

This page is the friendly tour. `/docs` is the authority: it is generated from
the running code, so it can never drift from what the service actually does. It
also has a "Try it out" button that sends real requests from your browser.

## A first request

Rank the peaks around Tiger Mountain by how dry it is right now:

```bash
curl -s https://bluebirdforecast.com/api/analyze \
  -H 'Content-Type: application/json' \
  -H "X-Open-Meteo-Key: $OPEN_METEO_KEY" \
  -d '{
    "polygon": {
      "type": "Polygon",
      "coordinates": [[
        [-122.03, 47.44], [-121.91, 47.44], [-121.91, 47.53],
        [-122.03, 47.53], [-122.03, 47.44]
      ]]
    },
    "destination_types": ["peak"],
    "forecast_mode": "current",
    "limit": 3
  }' | jq '.results[] | {name, precip_total_in, wind_avg_mph}'
```

Two things to notice. Polygon positions are `[longitude, latitude]`, which is
GeoJSON order and the reverse of how people usually say coordinates. And the
ring closes by repeating its first position. Each ring needs at least four
positions, and each position is a longitude from -180 to 180 and a latitude
from -90 to 90; anything else is a `422` naming the position that is wrong. A
third number in a position, an altitude, is accepted and ignored. A polygon
copied from a GeoJSON tool may carry its optional `bbox`; the API accepts it
and ignores it, and reads the area from `coordinates` alone.

One thing to know about the numbers: the wind fields report wind at each
destination's own elevation, interpolated from pressure-level winds and floored
at the surface value, not the bare 10 m wind most forecast APIs hand back. The
derivation and its limits are in [DATA.md](DATA.md#open-meteo); rows with no
`elevation_ft` carry the plain 10 m wind.

## Choosing a forecast window

`forecast_mode` says which of three questions you are asking, and determines
which timestamps the request needs:

| Mode | Timestamps | Question |
| --- | --- | --- |
| `current` | none | How is it right now? |
| `at` | `start_datetime` | How is it at one specific hour? |
| `window` | `start_datetime` and `end_datetime` | How is it across a span? |

```jsonc
{ "forecast_mode": "current" }

{ "forecast_mode": "at",
  "start_datetime": "$START" }

{ "forecast_mode": "window",
  "start_datetime": "$START",
  "end_datetime":   "$END" }
```

A fixed date in an example stops working once the clock moves past it, so the
examples on this page compute theirs with `jq`, which they already use to read
the response. Set these once in your shell:

```bash
# The next whole UTC hour, and twelve hours after it: inside every model's reach.
START=$(jq -nr 'now + 3600 | strftime("%Y-%m-%dT%H:00:00Z")')
END=$(jq -nr 'now + 13 * 3600 | strftime("%Y-%m-%dT%H:00:00Z")')
```

Timestamps are ISO 8601, and a timestamp means the instant it names:
`2026-08-01T07:00:00-07:00` and `2026-08-01T14:00:00Z` ask about the same hour
and get the same answer. A timestamp with no offset is read as UTC. Open-Meteo
answers in UTC hours, so the hour an `at` request samples, and the last hour a
`window` includes, is the UTC hour the instant falls in; under an offset that is
not a whole hour, such as `+05:30`, that is not the hour the local clock shows.

Sending a timestamp a mode does not use is a `422` rather than something the
server quietly ignores. `at` works for past hours too, not just future ones, and
reaches back a year: past `limits.past_data_days` the window is answered from
Open-Meteo's archive endpoint instead, which is described below.

Omitting `forecast_mode` still works and is inferred: both timestamps mean
`window`, neither means `current`. Sending exactly one without a mode is
refused, because it reads equally as `at` or as a `window` missing its end, and
guessing would turn a fat-fingered window into a one-hour sample without
telling you.

### Asking about a past day

A window older than `limits.past_data_days` is answered from Open-Meteo's
archive endpoint, back as far as `limits.archive_days`. Nothing in the request
says so and nothing in the response shape changes. This example asks about one
UTC day ninety days back, which falls between the two:

```bash
DAY=$(jq -nr 'now - 90 * 86400 | strftime("%Y-%m-%d")')
curl -s -X POST https://bluebirdforecast.com/api/analyze \
  -H 'Content-Type: application/json' \
  -H "X-Open-Meteo-Key: $OPEN_METEO_KEY" \
  -d @- <<EOF | jq '.results[0]'
{"destination_types": [],
 "custom_destinations": [{"name": "Mount Rainier",
                          "latitude": 46.8523, "longitude": -121.7603}],
 "start_datetime": "${DAY}T00:00:00Z",
 "end_datetime":   "${DAY}T23:59:00Z"}
EOF
```

Three things behave differently, all of them the archive's nature rather than a
limitation here. `forecast_model` is ignored, because the archive answers from a
reanalysis rather than from a forecast model. The wind columns report the
10 m wind rather than wind at the destination's elevation, because the archive
carries no pressure-level winds. And the three `freeze_*` fields and
`series.freeze_ft` are null, because the archive carries no freezing level
either. [DATA.md](DATA.md#open-meteo) has the detail.

A window that starts older than `limits.past_data_days` and ends inside it is
served by both endpoints, with one day of tolerance: a window that starts less
than a day before the boundary is served by the forecast endpoint alone, whose
tail is populated that far back. Nothing in the request or the response says so, and
there is no `400` to handle: each batch is fetched twice, the archive answering
the hours before the boundary and the forecast endpoint the hours from it on, and
each location's hourly arrays are joined in time order before the aggregation
runs. So the aggregates and the `series` describe one window, not two halves.

Three things follow from where the seam falls, and all three are the archive's
nature rather than a limitation here:

- The boundary is `now - limits.past_data_days`, floored to the UTC day. The
  archive answers through the hour before it; the forecast endpoint answers from
  it. No hour is fetched twice, so no hour is counted twice in
  `precip_total_in`.
- `forecast_model` applies to the later half only. The archive names no model, so
  its hours come from the reanalysis whatever the request asked for.
- Wind is the 10 m wind for the archive's hours and wind at the destination's
  elevation for the forecast endpoint's, because only the latter carries
  pressure-level winds. The freezing level is null for the archive's hours for
  the same reason. A window crossing the seam therefore mixes the two within
  one series.

Because the boundary moves with the clock, the same window asked about twice on
different days can be answered as one request or two.

## Choosing a forecast model

`forecast_model` names which weather model answers. It defaults to
`gfs_seamless` and never sends Open-Meteo's `best_match` blend, which picks per
location and does not report its pick.

```jsonc
{ "forecast_model": "gfs_hrrr",
  "forecast_mode": "window",
  "start_datetime": "$START",
  "end_datetime":   "$END" }
```

`forecast_models` in `GET /api/capabilities` is the list, **best first**. That
order is this deployment's editorial ranking for mountain terrain, not a sort on
any field in the response: it weights grid spacing over forecast length, so it
is roughly the reverse of ordering by `forecast_hours`. Render it as given.

Four more things follow from the choice, and the same endpoint publishes all of
them.

**Each model carries a `summary`** saying why to reach for it, written for
someone planning a trip rather than for a meteorologist: what it is best at,
then what it blends in. Six of the eight fold a fine regional grid into a coarse
global one for roughly two days, which is why `finest_grid_km` and
`forecast_hours` do not describe the same moment. Nothing here blends across
agencies, and the blend clause names only what is *added*, never the headline
model, since three of these labels are named after one of their own parts (NOAA
GFS is HRRR plus GFS, JMA GSM is MSM plus GSM, Meteo-France ARPEGE is AROME plus
ARPEGE).

Grid figures describe the variant this service requests, not the headline
national model: `ecmwf_ifs025` is the 0.25° open-data feed rather than ECMWF's
9 km HRES, and ECCC GEM reads as a 15 km global model unless you count the
2.5 km grid that is the reason to pick it here.

**Six of the eight are blends.** `blend: true` marks them. A blend serves a fine
regional grid for the first day or two and a coarse global one after that, so a
single series changes model partway along and two hours of one response can come
from two models. Read the flag rather than the `_seamless` suffix: the suffix is
Open-Meteo's naming habit rather than a contract, and a blended product added
under another name would read as a single model.

**Each model reaches a different distance.** `forecast_hours` says how far. It
is separate from `limits.max_future_days`, which is the hard edge the request
validator refuses past: inside that edge a model does not fail, it just returns
`null` for hours beyond its own reach, so a window reaching too far yields rows
with fewer hours behind them rather than an error.

**One model is regional.** `regional: true` marks it: today only `gfs_hrrr`,
run over the continental US and neighbouring parts of Canada and Mexico. A
request naming it is refused with `400` if *any* destination falls outside that
grid, including destinations you never named, since discovery happens
server-side. The message names the model; it cannot name the destination,
because the upstream refuses the whole batch without saying which location it
objected to. Switching to a global model is the fix.

To check before you send, read the model's `domain`: the grid as a GeoJSON
MultiPolygon in longitude and latitude, drawn through its outermost points, or
`null` for a global model. A destination inside it is one the model answers
for. The ring is long (HRRR's has more than a hundred vertices, because the
grid's edges curve on a lat/lon map), so ask for its size rather than printing
it:

```bash
curl -s https://bluebirdforecast.com/api/capabilities \
  | jq '.forecast_models[] | {id, regional, domain: (.domain | if . then {type, vertices: (.coordinates[0][0] | length)} else null end)}'
```

```jsonc
{ "id": "gfs_seamless", "regional": false, "domain": null }
// ...
{ "id": "gfs_hrrr", "regional": true, "domain": { "type": "MultiPolygon", "vertices": 117 } }
```

Any even-odd ray cast over `domain.coordinates[0][0]` answers whether a point
is inside, with no projection to undo.

An unsupported id is a `422`, never a silent fall back to the default: answering
with a model other than the one asked for is exactly what naming a model is
meant to prevent.

## The endpoints

| Endpoint | What it does |
| --- | --- |
| `POST /api/analyze` | Discover destinations, forecast each one, return a ranking. The main event. |
| `POST /api/analyze/stream` | The same analysis as Server-Sent Events, with progress while it runs. |
| `POST /api/destinations` | Discovery alone: the polygon's candidates with no forecasts attached. |
| `GET /api/capabilities` | Supported destination types, sort keys, and every limit enforced. |
| `GET /api/version` | Which build is running: version, commit, build time. |
| `GET /api/geocode` | Place lookup by name, proxied to Nominatim. |
| `GET /api/wildfires` | Active US wildfire perimeters in a bounding box, cached from NIFC. |
| `GET /api/fire-activity` | Satellite fire detections from the last 48 hours in a bounding box, worldwide, cached from NASA FIRMS. |
| `GET /api/smoke` | Smoke plumes over North America, cached from NOAA's Hazard Mapping System. |
| `GET /api/avalanche` | Avalanche danger ratings by forecast zone, cached from avalanche.org. |
| `GET /api/closures` | Forest Service closure orders in a bounding box: closed areas in Regions 3, 4 and 6, or closed trails, roads and sites in Region 6 (Oregon and Washington). |
| `GET /api/landmarks` | Named trailheads and crags in a bounding box, from the deployment's own copy of OpenStreetMap. |
| `POST /api/snow-depth` | Snow depth over a window at a list of coordinates, from the deployment's own year of NOHRSC analyses. |
| `POST /api/reports` | How one analysis or one map load ended in the browser, counted for the reliability targets. Internal to the web app. |
| `GET /api/config` | Deployment-specific UI settings. Internal to the web app. |
| `GET /healthz` | Liveness probe. Answers `GET` and `HEAD`. |

On `bluebirdforecast.com` the gateway publishes the API by **allowlist**
(#240): it forwards exactly the endpoints the web app itself calls, plus
`/api/version`, and any other `/api` path answers the same JSON `404` an
unknown path gets.

The two analyze endpoints are on that allowlist **only with the
`X-Open-Meteo-Key` header** (#317). Send the header and the gateway forwards
the request; leave it out and `/api/analyze` answers the same JSON `404`, at the
edge, before the deployment is asked to spend anything. The gateway tests only
that the header is there. Whether the key is any good is Open-Meteo's answer,
which comes back as a `401` (see the error table below).

A web page on another origin can make the keyed call too. Its browser sends a
CORS preflight first, and a preflight cannot carry the key, so the gateway
forwards an `OPTIONS` on the analyze routes that carries an `Origin` and an
`Access-Control-Request-Method` without asking for the header. The answer
allows `POST` and the headers the preflight names, `X-Open-Meteo-Key` and
`Content-Type` included, and the analyze responses, refusals included, expose
`Retry-After` to the page.

An unkeyed analyze request still works from inside the deployment's own network
and on a self-hosted instance, because the gate is the gateway rather than the
code.

### Place lookup

`GET /api/geocode?q=Mount%20Rainier` is a thin proxy to Nominatim. `q` is
required (1 to 200 characters) and `limit` takes 1 to 10, default 5. The
response is Nominatim's `jsonv2` list, verbatim: each row carries `lat`, `lon`,
`display_name`, and `extratags`, where a summit's `ele` lives. The proxy exists
because Nominatim's usage policy asks for a real User-Agent, which a browser
fetch cannot set. That policy also forbids autocomplete, so call it on an
explicit search action, never per keystroke. The deployment paces its calls to
Nominatim's rate, in one queue for every pod while its database is up; when
that queue is full the route answers `503` with `error.code` `busy`. A repeat
of the same `q`, `limit` and `bbox` within about ten minutes is answered from
the cache, which every pod shares while the database is up, and never joins
that queue.

`bbox` is optional and takes the map's view as `west,south,east,north`, the
same shape every other box in the API takes. It is forwarded to Nominatim as a
`viewbox` that prefers the places inside it without leaving out the rest. For
example - `GET /api/geocode?q=Sugarloaf%20Mountain&bbox=-109.06,36.99,-102.04,41.01`
lists Colorado's Sugarloafs before New York's. The pod rounds the box outward
to a tenth of a degree, so a small pan reuses the cached answer, and a box it
cannot read is a `422` with `error.code` `validation`. Without it the search is
the name alone.

### Which build is running

`GET /api/version` answers `{version, commit, built_at}`: the semantic version
of the release, the git SHA it was built from, and the ISO 8601 UTC build time.
All three read `"dev"` outside a released image.

### Discovery without forecasts

`destination_types` is a set, not a value. Ask for several and they come back
from **one** search rather than one per type, so peaks and lakes
together cost what peaks alone would, and every row is tagged with the type it
actually is rather than the type you asked for. Order and duplicates are
ignored. An empty set discovers nothing, which is how a request analyzes only
its `custom_destinations`; `custom` is not a discoverable type and is rejected
inside the list.

That search reads the deployment's own copy of OpenStreetMap (#760), which
answers a polygon of any size in milliseconds, and asks Overpass only when the
copy cannot answer: an instance without the database, one whose first fill has
not finished, or a search the database dropped. Either way the rules are the
same, and so are two consequences. Features of one kind and one name within
300 m come back as one row, the more specific one kept (a `highway=trailhead`
node over the parking lot named for it), while places that only share a name
are a row each. And from the copy, a place is inside the polygon when its
point is: a node's position, or the centre of a way's or relation's bounding
box. [DATA.md](DATA.md#openstreetmap-and-overpass) has the tags each type
matches and how far behind OpenStreetMap the copy runs.

`include_unnamed_peaks` widens the peak search to summits tagged with an
elevation but no name, returned as `Peak 5961`. It defaults to false and is
ignored unless `peak` is among the types: measured over one 8x10 km box, it
roughly triples the candidate count, and every candidate is a weighted upstream
call and a step closer to the analysis ceiling.

`POST /api/destinations` takes a `polygon`, a set of `destination_types`, and
the optional elevation band, and returns every named candidate inside: the same
never-sampled discovery an analysis starts with, under the same candidate
ceiling (with its own, cheaper rate-limit bucket), just without the weather. It exists so a
client can attach forecasts itself: the bundled web app calls it and then
fetches Open-Meteo **directly from the browser**, spending the visitor's own
free-tier quota instead of this deployment's. That is the web app's only
analysis path: since #240 it has no fallback through the server, so a browser
that cannot reach Open-Meteo gets an error rather than spending the shared
quota. If you are building a client and want ranked forecasts in one call,
`POST /api/analyze` remains the endpoint for that; if you want to do your own
ranking or your own weather, this one saves you a scrape.

### Wildfire perimeters

`GET /api/wildfires` returns active US wildfire perimeters intersecting a
bounding box, as GeoJSON that drops straight into a map library:

```bash
curl -s "https://bluebirdforecast.com/api/wildfires?bbox=-122.1,46.6,-121.4,47.0&detail=full"
```

```json
{
  "type": "FeatureCollection",
  "fetched_at": 1785495937012,
  "coverage": { "type": "MultiPolygon", "coordinates": ["…"] },
  "features": [
    {
      "type": "Feature",
      "properties": {
        "attr_IncidentName": "Dollar Lake",
        "poly_GISAcres": 1240.3,
        "attr_PercentContained": 35,
        "attr_ModifiedOnDateTime_dt": 1784926301250
      },
      "geometry": { "type": "Polygon", "coordinates": [[[-121.83, 46.79], "…"]] }
    }
  ]
}
```

`bbox` is `west,south,east,north` in decimal degrees. `detail` picks the
geometry fidelity: `coarse` (the default) simplifies perimeters to roughly 56
metres, which is finer than a map pixel at any zoom that fits a whole fire and
about a thirteenth of the bytes; `full` returns them as surveyed. The web app
itself uses `coarse` for drawing and for its proximity check alike (56 metres
cannot move a 10-mile answer) so `full` exists for callers who need the
surveyed shapes.

Two timestamps appear and they answer different questions. `fetched_at` is when
Bluebird Forecast last retrieved the dataset from NIFC. The per-feature
`attr_ModifiedOnDateTime_dt` is when NIFC last revised that particular
perimeter, which routinely runs days older and is a fact about the fire, not
about this service.

This endpoint exists because NIFC's quota belongs to NIFC's ArcGIS organization
and is shared with every other consumer of the public dataset, so calling them
per visitor competes with the rest of the internet for it. A deployment holds
one national snapshot, refreshed on a timer by one pod for all of them while
its database is up and by each instance otherwise, and serves it **past its refresh
deadline** when NIFC is unreachable, on the grounds that a perimeter mapped an
hour ago still answers a ten-mile proximity question, for up to 24 hours. Read
`fetched_at` if that matters to you. The route answers `503` when no fetch has
completed yet, or when every refresh has failed for more than 24 hours since
the last good one. A refresh that does not finish within 60 seconds counts as
failed, or within 120 seconds for the shared refresh, which no request waits
on.

Coverage is the United States only, so an empty result elsewhere means "not
covered", not "nothing burning". The `coverage` foreign member states this
machine-readably: a coarse (±50 km, biased outward) US outline as a GeoJSON
MultiPolygon, with Alaska split at the antimeridian so no ring wraps 180°.
Test your query area against it before reading an empty `features` array as
an all-clear: that test is exactly what the app does with it. Static per
release. See [DATA.md](DATA.md#wildfires).

### Fire detections

`GET /api/fire-activity` returns the hot pixels the VIIRS instruments on
NOAA-20 and NOAA-21 and the MODIS instruments on Terra and Aqua flagged in the
48 hours before the last fetch, inside a bounding box, anywhere in the world:

```bash
curl -s "https://bluebirdforecast.com/api/fire-activity?bbox=-117,45.5,-116,46.5"
```

```json
{
  "type": "FeatureCollection",
  "fetched_at": 1793155943000,
  "features": [
    {
      "type": "Feature",
      "geometry": { "type": "Point", "coordinates": [-116.47974, 46.09978] },
      "properties": {
        "acquired": "2026-10-25T10:13:00Z",
        "instrument": "VIIRS",
        "satellite": "N20",
        "confidence": "nominal",
        "frp": 2.33
      }
    }
  ]
}
```

`bbox` is `west,south,east,north` in decimal degrees, edges included. A west
greater than its east is a box across the antimeridian.

A detection is one pixel, 375 m across for VIIRS and 1 km for MODIS, that was
hot when the satellite passed. It is not a fire's outline: the perimeters
above are. `acquired` is when the satellite saw it, in ISO 8601 UTC to the
minute, rather than an age, because an age is wrong a minute later. FIRMS
publishes a detection about 3 hours after the pass. `satellite` is FIRMS's own
code: `N20` or `N21` for VIIRS, `T` (Terra) or `A` (Aqua) for MODIS.
`confidence` is FIRMS's too, and differs by instrument: `low`, `nominal` or
`high` for VIIRS, and a number from `0` to `100`, as text, for MODIS. Nothing
is dropped for its confidence. `frp` is the fire radiative power in megawatts,
or null when FIRMS gave none.

The browser cannot ask FIRMS itself: its files carry no CORS header. A
deployment fetches the three global files every 60 minutes, FIRMS's own
cadence, and serves a box's slice to everyone. The caching contract is the
perimeters': one snapshot per deployment (per instance without its database),
served **past its refresh deadline** when FIRMS is unreachable for up to 24
hours, and a `503` when no fetch has completed yet or the copy is older than
that. Read `fetched_at`: every detection was acquired within 48 hours of it.

A box over a busy burning season can hold tens of thousands of detections, and
the whole world about 200,000, some 40 MB of JSON before compression. Ask for
the area you will look at. The route is new in 1.x and additive under the
promise below. See [DATA.md](DATA.md#fire-activity).

### Smoke plumes

`GET /api/smoke` returns the current smoke analysis for North America. It takes
no parameters:

```bash
curl -s https://bluebirdforecast.com/api/smoke
```

```json
{
  "type": "FeatureCollection",
  "fetched_at": 1754347200000,
  "analysis_date": "2026-08-04",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "density": "Heavy",
        "satellite": "GOES-WEST",
        "observed_start": 1754308800000,
        "observed_end": 1754319600000
      },
      "geometry": { "type": "Polygon", "coordinates": [[[-123.18073, 41.42071], "..."]] }
    }
  ]
}
```

There is no bounding box because there is nothing to save by sending one: a busy
day measured under half a megabyte for the whole continent, where the wildfire
endpoint's 16.5 MB genuinely needed the filter.

`density` is `Light`, `Medium` or `Heavy`. HMS has changed that vocabulary once
already, so a value this service does not recognize comes back as `Light` with
the unrecognized string in `density_raw`, rather than being dropped: a plume
nobody can classify is still smoke somebody is standing in.

Two timestamps again, answering different questions. `fetched_at` is when
Bluebird Forecast last retrieved the file. `observed_start` and `observed_end` bound the
imagery each plume was traced from, which is the window the plume actually
describes, and they are null where HMS did not state them.

`analysis_date` is the one field worth reading before trusting the rest. HMS
publishes one dated file per day and its first analyst pass lands around late
morning Eastern, so before then this service falls back to yesterday's analysis
rather than reporting an outage: and this field is how you can tell. It is a
`YYYY-MM-DD` date in US Eastern time.

Perimeters and plumes share a caching contract: one national snapshot per
deployment (per instance without its database), refreshed on a timer, served
**past its refresh deadline** when the upstream is unreachable for up to 24
hours, and a `503` when no fetch has completed yet or the copy is older than
that. Coverage is North America, so an empty result elsewhere means
"not covered", not "clear air". See [DATA.md](DATA.md#smoke).

### Avalanche danger

`GET /api/avalanche` returns every avalanche forecast zone in the United States
with its current danger rating. **It is not safety advice.** Anyone you show a
rating to should be sent to the full forecast, which is why every zone carries
its `url`. The endpoint takes no parameters:

```bash
curl -s https://bluebirdforecast.com/api/avalanche
```

```json
{
  "type": "FeatureCollection",
  "fetched_at": 1797616800000,
  "features": [
    {
      "type": "Feature",
      "properties": {
        "zone": "Stevens Pass",
        "center": "Northwest Avalanche Center",
        "danger_level": 3,
        "valid_from": 1797616800000,
        "valid_until": 1797703200000,
        "url": "https://nwac.us/avalanche-forecast/#/stevens-pass"
      },
      "geometry": { "type": "MultiPolygon", "coordinates": [[[[-121.3, 47.9], "..."]]] }
    }
  ]
}
```

`danger_level` runs from `1` to `5`: Low, Moderate, Considerable, High and
Extreme. It is `null` where the center gives no rating, where the zone is out of
season, and where the rating carries no end. **Never show a `null` as Low.**

`valid_from` and `valid_until` are epoch milliseconds. Take a rating down at its
`valid_until`: this endpoint serves the copy it holds and does not edit it as
time passes, so a rating can end between two refreshes. `fetched_at` is when
Bluebird Forecast last asked avalanche.org. The caching contract is the one
perimeters and plumes share, above. See [DATA.md](DATA.md#avalanche-danger).

The rain-radar and snow-depth overlays have no endpoint here and never will:
those images go from [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/ogc/)
and from [NOAA NOHRSC](https://www.nohrsc.noaa.gov/nsa/) straight to the browser.
See [DATA.md](DATA.md#rain-radar) and [DATA.md](DATA.md#snow-depth) for how each
is addressed.

### Closure orders

`GET /api/closures` returns the US Forest Service's active closure orders that
intersect a bounding box. `kind` is required and picks the question: `area`
returns area closures as polygons from Regions 3, 4 and 6, and `trail` returns
closed trails and roads as lines together with closed trailheads and sites as
points, from Region 6 alone.

```bash
curl -s "https://bluebirdforecast.com/api/closures?bbox=-122.2,45.5,-121.8,45.7&kind=area"
```

```json
{
  "type": "FeatureCollection",
  "fetched_at": 1790791200000,
  "coverage": { "type": "MultiPolygon", "coordinates": ["…"] },
  "features": [
    {
      "type": "Feature",
      "id": 2602,
      "properties": {
        "OBJECTID": 2602,
        "ForestUnit": "Mt. Hood National Forest",
        "District": null,
        "FireName": " Eagle Creek",
        "ClosureOrderName": " Eagle Creek Area and Trail Closure",
        "ClosureOrderNumber": "06-22-01-25-02",
        "ClosureDescription": "Eagle Creek Area and Trail Closure",
        "ClosureStartDate": 1751907600000,
        "ClosureEndDate": 1783443600000,
        "ClosureURLlink": "https://www.fs.usda.gov/r06/mthood/alerts/eagle-creek-fire-area-closures-forest-order",
        "GIS_Acres": null,
        "ClosureSource": "R06",
        "ClosureType": null
      },
      "geometry": { "type": "Polygon", "coordinates": [[[-122.07488, 45.58972], "…"]] }
    }
  ]
}
```

`bbox` works as it does on `/api/wildfires`, and a malformed one answers the
same `422`. `detail` picks the geometry fidelity: `coarse` (the default)
simplifies lines and polygons to roughly 56 metres, the tolerance the wildfire
endpoint uses, and `full` returns them as the Forest Service drew them. Points
are the same at both.

The properties are Region 6's, passed through as it published them, leading
spaces included. Every feature carries the order's name, number and
description, its national forest and district, the fire it answers, and
`ClosureStartDate` and `ClosureEndDate` in epoch milliseconds. Lines add
`RouteName` and `RouteNum`, and polygons add `GIS_Acres`. Several fields are
often null: `ClosureURLlink` is missing on most trail segments, and some
polygons carry no acreage.

Two properties are this service's own, and every feature carries them.
`ClosureSource` is the region that published the order: `R03`, `R04` or
`R06`. `ClosureType` is that region's own type for the order, such as
`Safety Closure`, and is null on Region 6, which publishes fire closures alone.

Regions 3 and 4 publish under a schema of their own, and this service maps each
order onto Region 6's names so one feature shape serves all three. Their
`District` and `FireName` are always null. They publish every standing forest
order rather than closures, so an order from them is returned only when it
closes an area to entry: its legal citation names 36 CFR 261.52(e) or
261.53(e), or its name or description says entry is prohibited in a sentence
that names no permit as the way in, and its own words do not narrow it to
motor vehicles, posted sites, or a Stage 1 or 2 fire restriction. A Stage 3
fire closure counts by its type alone, unless its own words narrow it the same
way. They carry no
status either, so an order is live when nobody rescinded it, its start date
has come, and its end date, if it has one, is still ahead. See
[DATA.md](DATA.md#closures) for the counts and the test's limits.

A Region 6 order is returned when the Forest Service marks it active, and this
service trusts that status as sent. The status is maintained by hand, so an active
order can carry an end date that is already past. The example above is one:
its end date is 2026-07-07, and on 2026-09-30 the Forest Service still listed
it as active. Read the status as the Forest Service's statement, and the order
itself for the details.

The caching contract is the one perimeters and plumes share: one snapshot of
every region per deployment (per instance without its database), refreshed on
a timer, served **past its refresh deadline** when the Forest Service is
unreachable for up to 24 hours, and a `503` when no fetch has completed yet or
the copy is older than that. `fetched_at` says when the copy was last
fetched; the order's own dates are facts about the order.

Coverage differs by kind. `area` covers Arizona, New Mexico, Nevada, Utah,
southern Idaho, western Wyoming, Oregon and Washington. `trail` covers Oregon
and Washington only. An empty result outside the coverage for its kind means
"not covered", not "nothing closed". The `coverage` foreign member states this
machine-readably for the requested `kind`, as coarse outlines biased slightly
outward on land. When the last fetch from Region 3 or Region 4
failed, the other regions are still served and the `area` outline leaves the
failed region out, so an empty answer there still reads as "not covered". See
[DATA.md](DATA.md#closures).

### Trailheads and crags

`GET /api/landmarks` returns the named trailheads and crags inside a bounding
box, as GeoJSON points (#760). The web app draws its trailhead and crag
markers from it, because the basemap's tiles carry no trailhead and cannot
tell a crag from a single route.

```bash
curl -s "https://bluebirdforecast.com/api/landmarks?bbox=-121.6,47.8,-121.55,47.83"
```

```json
{
  "type": "FeatureCollection",
  "fetched_at": 1792304197282,
  "features": [
    {
      "type": "Feature",
      "geometry": { "type": "Point", "coordinates": [-121.574018, 47.8091085] },
      "properties": {
        "name": "Lake Serene Trailhead",
        "kind": "trailhead",
        "osm_id": "node/2322558097",
        "elevation_ft": null
      }
    },
    {
      "type": "Feature",
      "geometry": { "type": "Point", "coordinates": [-121.5713089, 47.818586] },
      "properties": {
        "name": "Lower Town Wall",
        "kind": "crag",
        "osm_id": "relation/19289461",
        "elevation_ft": null
      }
    },
    "…"
  ]
}
```

`bbox` works as it does on `/api/wildfires`, and a malformed one answers the
same `422`; a west edge east of the east edge crosses the antimeridian. A
trailhead is `highway=trailhead` or a parking lot named as one, and a crag is
a climbing crag, area or boulder, never a single route. Each feature carries
`name`, `kind` (`trailhead` or `crag`), `osm_id` and `elevation_ft`, a whole
number of feet or null, and stands at the OSM node's position or the centre of
a way or relation. Features of one kind and one name within 300 m are one
feature, as in a polygon search, so a marker is the row a polygon drawn around
it would return. There is no `detail` and no `coverage`: the copy is
worldwide.

`fetched_at` is when the deployment's copy of OpenStreetMap was last filled or
last took in a daily change file, whichever is later, in epoch milliseconds.
The copy lives in the deployment's database, so an instance without one, or
whose first fill has not finished, answers `503` with `error.code`
`snapshot_unavailable` and `Retry-After: 300`. No request here reaches an
upstream, so a map pan costs OpenStreetMap nothing. The route has a
per-address bucket of its own, published under `limits.rate` as
`landmarks_per_minute` and `landmarks_burst`.

### Snow depth over a window

`POST /api/snow-depth` is the same reading for coordinates you send, with the
depth of each day. It asks no upstream: the answer comes from this instance's
own copy, and it is how the web app reads the column, once per analysis.

```bash
curl -s https://bluebirdforecast.com/api/snow-depth \
  -H 'Content-Type: application/json' \
  -d '{
    "points": [
      { "latitude": 46.7860, "longitude": -121.7350 },
      { "latitude": 63.0700, "longitude": -151.0000 }
    ],
    "start_datetime": "2026-11-10T00:00:00Z",
    "end_datetime": "2026-11-14T23:00:00Z"
  }' | jq
```

```json
{
  "snow_analysis_date": "2026-11-12",
  "points": [
    {
      "avg_in": 3.78,
      "min_in": 1.97,
      "max_in": 4.33,
      "days": [
        { "day": "2026-11-10", "depth_in": 1.97 },
        { "day": "2026-11-11", "depth_in": 3.94 },
        { "day": "2026-11-12", "depth_in": 4.33 }
      ]
    },
    { "avg_in": null, "min_in": null, "max_in": null, "days": [] }
  ]
}
```

The answer is one entry per point, in the order sent. `days` runs from the
window's first UTC day to its last or the newest day analyzed, whichever comes
first, and stops there rather than repeating the newest depth; the aggregates
count the two days after it, the 13th and the 14th, as 4.33 each. A point
outside the grid reads `null` and no days. The server keeps days only at the
1 km cells its OpenStreetMap places sit in. A coordinate in a cell no place
shares reads the cell of the nearest place within 150 m, because a list's
coordinate for a summit can sit across a cell edge from OpenStreetMap's, and
one with no place that close reads the newest day alone. An instance without that copy reads
today's grid alone at every point: a window that reaches the newest day reads
its depth there and after it, and a window that ends before it reads `null`. A window takes the analyze routes' reach,
and a list takes up to the analysis cap; both are on
[`/api/capabilities`](#discovering-the-limits), with the route's per-address
limit under `limits.rate` as `snow_depth_per_minute` and `snow_depth_burst`.

### Resolving your own coordinates

The same endpoint also answers a second question: what does OpenStreetMap know
about coordinates you already have? Send `custom_destinations` and each one is
matched to a mapped peak, filling in the `elevation_ft` and `osm_id` a bare
coordinate pair cannot carry: the nearest within about 150 m, or, when that one
has no elevation or there is none, the nearest peak of the row's own name
within 300 m that has one. Send them without a polygon (leaving
`destination_types` empty) to resolve and discover nothing:

```json
{
  "destination_types": [],
  "custom_destinations": [
    { "name": "McClellan Butte", "latitude": 47.406905, "longitude": -121.622215 }
  ]
}
```

```json
{
  "destinations": [
    {
      "name": "McClellan Butte",
      "type": "custom",
      "latitude": 47.406905,
      "longitude": -121.622215,
      "elevation_ft": 5164.0,
      "osm_id": "node/3055500576"
    }
  ],
  "total": 1,
  "total_found": null,
  "truncated": false
}
```

Send them alongside a polygon to get both in one call, merged by the rule
below. Either way at least one of `polygon` or `custom_destinations` is
required; a request with neither is a `400`.

Four things worth knowing about resolution:

- **It never overwrites.** A row that arrives with its own `elevation_ft` is
  left exactly as sent, and is not looked up at all.
- **It is best-effort.** If neither the deployment's own copy of
  OpenStreetMap nor the public map service can answer, the rows come back
  as sent rather than failing the request, so a null elevation means "nobody
  could say", never "the request failed".
- **Not every point resolves.** A coordinate with no OSM peak beside it keeps
  a null elevation. That is a real answer about OSM's coverage, not an error.
- **You can ask for no lookup at all.** `"elevation_lookup": false` skips the
  lookup: every row comes back exactly as sent, in milliseconds, and a request that also discovers nothing takes no
  discovery slot, so it never waits behind a discovery of yours in flight.
  The bundled web app sends it from every analysis, because it has looked its
  rows up already, through this endpoint, as they were pasted. The default is
  `true`.

The same resolution runs inside `POST /api/analyze` and
`POST /api/analyze/stream`, so a custom row is ranked and filtered on the
elevation OSM knows even when you never call this endpoint yourself.

## Bringing your own destinations

You do not need a polygon. Send coordinates directly and skip discovery:

```json
{
  "destination_types": [],
  "forecast_mode": "current",
  "custom_destinations": [
    { "name": "Mt Rainier", "latitude": 46.8529, "longitude": -121.7604, "elevation_ft": 14411 },
    { "name": "Mt Adams",   "latitude": 46.2024, "longitude": -121.4909, "elevation_ft": 12281 }
  ]
}
```

Custom destinations can also accompany a polygon, in which case they are merged
into whatever discovery finds. A custom row at a discovered one's coordinates
to five decimals replaces it. A name alone claims nothing: a custom row and a
discovered one of the same name at different coordinates are two rows, one
`custom` and one typed as discovery found it. Two custom rows at the same
coordinates to five decimals are one destination: the first is kept and the
later ones are dropped.

The bundled web app goes one step further with the answer, in the browser: it
makes a row of the reader's and a discovered row of the same name within 300 m
one row, the reader's. The API does not, and a caller who wants that merge
does it the same way, on the rows `POST /api/destinations` returns.

`POST /api/destinations` does not lose the row a custom one replaced. Its
answer lists it under `also_found`, with the name, type and OSM id discovery
gave it, so you can tell the polygon found that place too. A row is listed
only while its custom row is in `destinations`, and the list is empty when
nothing collided. The analyze routes carry no such list.

Supplying `elevation_ft` is optional. Leave it out and the service resolves it
against OpenStreetMap for you (see [Resolving your own
coordinates](#resolving-your-own-coordinates)), which is what lets a row take
part in a `min_elevation_ft` / `max_elevation_ft` filter. Send it and your
value stands, untouched. Rows whose elevation is still unknown after all that
are never filtered out.

## Asking for only what you would actually go to

Ranking orders every candidate; it never removes one. `sort_by` accepts every
aggregate column a result row carries (the window's peak wind
(`wind_max_mph`) as readily as its average) and `sort_desc` picks the
direction. The accepted keys are published by `GET /api/capabilities` under
`sort_keys`.

To say "and nothing wetter than this", set bounds. Each is optional, each is a
number or omitted, and they combine as an AND:

| Field pair | Keeps a destination when |
| --- | --- |
| `min_precip_total_in` / `max_precip_total_in` | its `precip_total_in` is inside the range |
| `min_temp_f` / `max_temp_f` | its `temp_min_f` is at or above the floor **and** its `temp_max_f` at or below the ceiling |
| `min_wind_mph` / `max_wind_mph` | its `wind_min_mph` is at or above the floor **and** its `wind_max_mph` at or below the ceiling |
| `min_freeze_ft` / `max_freeze_ft` | its `freeze_min_ft` is at or above the floor **and** its `freeze_max_ft` at or below the ceiling |
| `min_snowfall_total_in` / `max_snowfall_total_in` | its `snowfall_total_in` is inside the range |
| `min_snow_depth_in` / `max_snow_depth_in` | its `snow_depth_min_in` is at or above the floor **and** its `snow_depth_max_in` at or below the ceiling |
| `min_aqi` / `max_aqi` | its `aqi_max` is inside the range |
| `min_cloud_deck_ft` / `max_cloud_deck_ft` | its `cloud_deck_min_ft` is at or above the floor **and** its `cloud_deck_max_ft` at or below the ceiling |

```bash
# $START and $END as set under "Choosing a forecast window".
curl -s https://bluebirdforecast.com/api/analyze \
  -H 'Content-Type: application/json' \
  -H "X-Open-Meteo-Key: $OPEN_METEO_KEY" \
  -d @- <<EOF | jq '{total_queried, total_matched, kept: [.results[].name]}'
{
  "destination_types": [],
  "forecast_mode": "window",
  "start_datetime": "$START",
  "end_datetime":   "$END",
  "max_precip_total_in": 0.1,
  "max_wind_mph": 20,
  "max_aqi": 100,
  "limit": 5,
  "custom_destinations": [
    { "name": "Mt Rainier", "latitude": 46.8529, "longitude": -121.7604 },
    { "name": "Mt Adams",   "latitude": 46.2024, "longitude": -121.4909 }
  ]
}
EOF
```

Five things are worth knowing before relying on them.

**A ceiling reads the worst hour, a floor the best.** `max_wind_mph: 20` does
not mean "averages under 20", it means "never exceeds 20", so a destination
that blows 45 at noon is gone. That is the only reading you can plan
against. The freezing level is the one family where neither end is the bad
one, and it reads straight: the floor asks that the level never dropped below
the value, the ceiling that it never rose above it. Precipitation and air
quality have no minimum aggregate to read, so both of their bounds compare one
field: the window total, and the worst hour.

**A floor above its ceiling is refused.** A pair that can match nothing answers
`422` rather than an empty ranking, with the two fields named in `msg`:
`min_wind_mph must not be above max_wind_mph.` An equal pair is allowed and
asks for exactly that value. `min_elevation_ft` and `max_elevation_ft` are
checked the same way, on both `POST /api/analyze` and `POST /api/destinations`.

**They run before the ranking and before `limit`.** So `limit: 10` with a wind
ceiling returns the ten driest destinations that stay calm, not whichever of
the ten driest happened to be calm.

**A null passes every bound.** Several fields can be null. `aqi_max` is null
whenever the window outruns the air-quality horizon (`limits.aqi_forecast_days`
in `GET /api/capabilities`) or the best-effort fetch failed. The three `freeze_*` fields are null under every
model that publishes no freezing level, which is most of them. An absent
number is not evidence of bad air, and a model that carries no freezing level
says nothing about the weather, so those rows are kept, exactly as an untagged
summit survives an elevation band. The cloud deck is null over archive hours,
and it passes for the same reason.

**An AQI bound costs more than the others.** Air quality is normally fetched
only for the rows being returned. Bounding it forces the fetch for every
candidate, since a bound cannot be applied to a value that was never fetched.
A cloud bound costs nothing extra: the cloud variables are fetched for every
candidate of every analysis (see below).

`total_matched` in the response is how many candidates satisfied the bounds
before `limit` cut the list; `total_queried` stays what it always was, how many
were analyzed. With no bound set they are equal, so a client can report "N of M
matching" without knowing whether anything filtered.

These are not the same kind of thing as `min_elevation_ft` /
`max_elevation_ft`. Elevation is known before any forecast exists, so it is
applied at discovery and a constrained analysis genuinely costs fewer upstream
calls. Nothing here can do that: a destination's precipitation is unknowable
until it has been fetched, so these shrink the answer, never the work.

## Reading only the summary

Every result row carries `series`: the hourly precipitation, temperature, wind,
freezing level and AQI behind its aggregates, aligned index-for-index to the
shared `times` grid. Those hours are nearly the whole body. One analysis at the candidate cap
across a 16-day window measured 12.92 MB with them and 0.61 MB without
(2026-09-13). A longer window costs proportionally more, up to the
destination-hour cap that `GET /api/capabilities` publishes as
`max_destination_hours`: an analysis at that cap measured 34 to 40 MB with
them, depending on how it splits into destinations and hours, and 0.93 MB
without (2026-10-06, synthetic hours with every column present).

Send `include_series: false` when you read only the aggregates:

```bash
# $START and $END as set under "Choosing a forecast window".
curl -s https://bluebirdforecast.com/api/analyze \
  -H 'Content-Type: application/json' \
  -H "X-Open-Meteo-Key: $OPEN_METEO_KEY" \
  -d @- <<EOF | jq '{hours: (.times | length), row: .results[0]}'
{
  "destination_types": [],
  "forecast_mode": "window",
  "start_datetime": "$START",
  "end_datetime":   "$END",
  "include_series": false,
  "custom_destinations": [
    { "name": "Mt Rainier", "latitude": 46.8529, "longitude": -121.7604 }
  ]
}
EOF
```

```json
{
  "hours": 13,
  "row": {
    "name": "Mt Rainier",
    "type": "custom",
    "latitude": 46.8529,
    "longitude": -121.7604,
    "elevation_ft": 14411,
    "osm_id": "node/12345678",
    "precip_total_in": 0.0157,
    "precip_avg_in_hr": 0.0012,
    "precip_min_in_hr": 0,
    "precip_max_in_hr": 0.0079,
    "temp_min_f": 18.3,
    "temp_max_f": 27.1,
    "temp_avg_f": 22.4,
    "wind_min_mph": 12.6,
    "wind_max_mph": 41.2,
    "wind_avg_mph": 24.8,
    "freeze_min_ft": 9800,
    "freeze_max_ft": 11400,
    "freeze_avg_ft": 10650,
    "aqi_avg": 31,
    "aqi_min": 18,
    "aqi_max": 47,
    "snowfall_total_in": 0.42,
    "snowfall_avg_in_hr": 0.0323,
    "snowfall_min_in_hr": 0,
    "snowfall_max_in_hr": 0.11,
    "snow_depth_avg_in": 1290.04,
    "snow_depth_min_in": 1290.04,
    "snow_depth_max_in": 1290.04,
    "cloud_deck_min_ft": 6200,
    "cloud_deck_avg_ft": 11850,
    "cloud_deck_max_ft": 30066,
    "series": null
  }
}
```

Only the hours go. The aggregates are reduced from exactly the same hours, the
forecast bounds and the ranking still read them, and air quality is still
fetched and summarized under the same best-effort terms. `times` is still sent,
and under this flag it is the only statement of which hours the aggregates
cover. `POST /api/analyze/stream` takes the flag identically, on the `result`
event's payload.

The default is `true`, so a caller that never sends the field sees the shape it
always saw. The other request defaults a caller may lean on: `limit` is 10,
`sort_by` is `precip_total_in`, and `sort_desc` is `false`, so an analysis with
no ranking fields returns the ten driest destinations.

## Cloud deck

Three more fields describe the sky: `cloud_deck_min_ft`, `cloud_deck_avg_ft`
and `cloud_deck_max_ft`, the lowest height in the model's air column over the
destination where the air is close to saturated, in feet above sea level. The
column is read from the 1000 hPa level up, so a deck below a summit reads below
its `elevation_ft`. A column with nothing saturated in it reads 30066, the
standard height of the 300 hPa level, rather than null, so a clear window ranks
as the highest deck. How the deck is worked out, and what it cannot tell you,
is in [DATA.md](DATA.md#cloud-deck).

Until #670 the response carried six other fields here, `cloud_base_*_ft` and
`cloud_cover_*_pct`, with `cloud_base_*`/`cloud_cover_*` sort keys and the
bounds `min_cloud_base_ft`, `max_cloud_base_ft`, `min_cloud_cover_pct` and
`max_cloud_cover_pct`. All of them are gone: a request that still sends one of
those bounds is refused with a `422` naming the field, and one of those sort
keys is refused the same way. The series fields `cloud_base_ft` and
`cloud_cover_pct` are now the one `cloud_deck_ft`.

They cost a second upstream request per location, and every analysis makes
it for every candidate, so every row carries them whatever the request ranks
or bounds by. They are null over archive hours, which carry no pressure levels
to read, and for a location the cloud request answered nothing for.

`include_clouds` is accepted and ignored. Through 0.98 the cloud variables were
fetched only for a cloud deck `sort_by`, a cloud deck bound, or the returned
rows of a request that set it; the field stays so such a request is still
accepted, and it will be removed in a major release.

```bash
# $START and $END as set under "Choosing a forecast window".
curl -s https://bluebirdforecast.com/api/analyze \
  -H 'Content-Type: application/json' \
  -H "X-Open-Meteo-Key: $OPEN_METEO_KEY" \
  -d @- <<EOF | jq '[.results[] | {name, elevation_ft, cloud_deck_min_ft}]'
{
  "destination_types": [],
  "forecast_mode": "window",
  "start_datetime": "$START",
  "end_datetime":   "$END",
  "sort_by": "cloud_deck_min_ft",
  "sort_desc": true,
  "min_cloud_deck_ft": 5000,
  "include_series": false,
  "custom_destinations": [
    { "name": "Mt Rainier", "latitude": 46.8529, "longitude": -121.7604 },
    { "name": "Mt Adams",   "latitude": 46.2024, "longitude": -121.4909 }
  ]
}
EOF
```

That ranks the destinations whose cloud came down least, among those whose
deck never fell below 5,000 ft. With series on, each row's `series` also
carries `cloud_deck_ft` and `cloud_top_ft`, the top of the same layer, both aligned to `times`. The cloud request is priced by Open-Meteo like any other:
nine hourly variables at one model, a weight of 1 per location against the
weather request's 1.5.

## The Bluebird score

The app ranks a report by the Bluebird score until the reader picks a metric.
The API returns no score: the browser works it out from each row's `series`
and the response's `times`, so you can apply the rule in
[Bluebird Score](BLUEBIRD_SCORE.md) to the same hours yourself. A share link
names the ranking as `rank=`: `score`, `score-lowest` for the lowest scores
first, or `metric`. `desc=` is the metric's direction alone: `desc=1` lists the
highest first and a link without it the lowest, whichever end that metric
opens on in the app. The link names the
score's trip length as `trip=`, in hours: 4, 8, 12 or 16, written only when it is not 8. Any other
`trip=` opens at 8.

## When a search finds too much

Every candidate gets a real forecast, so analyses are capped at a candidate
count that `GET /api/capabilities` publishes. An over-limit search refuses
with a `400` that carries remedies, not just
words: `found`, `limit`, and (when one exists) a computed
`suggested_min_elevation_ft` with `suggested_keeps`, the elevation floor
that would bring the search under the cap, alongside the `error` object with
`"code": "refusal"`. Prefer that filter: it keeps the ranking exact.

A second refusal shares that shape. Without an `X-Open-Meteo-Key`, an analysis
whose candidates over a long archive window cost more weighted calls than the
deployment can pace is refused before any forecast is fetched: a `400` with
`"code": "refusal"`, `found`, and `limit`, the most destinations that window can
take. A shorter window, fewer destinations, or your own key clears it; it never
applies to a forecast window, and never to a keyed request.

A third holds every request, keyed or not: the candidate count times the
window's hours may not pass `max_destination_hours`, which bounds the memory
one analysis holds while every candidate's hourly series waits for the
response. It answers with the same sentence and fields, and its `limit` is the
most destinations that window can take under both bounds at once, so sending
that many is never refused a second time. A shorter window or fewer
destinations clears it; a key does not. The body, for 300 peaks over a 60-day
archive window without a key (the `limit` depends on the deployment's pacer):

```json
{
  "detail": "This search covers 300 peaks over 60 days, which is too many for one analysis.",
  "error": { "code": "refusal", "retryable": false },
  "found": 300,
  "limit": 150
}
```

If you would rather cut than filter, opt in explicitly with
`"top_by_elevation": true` on `POST /api/analyze`, `/api/analyze/stream`, or
`/api/destinations`: the highest-elevation candidates up to the cap are
analyzed (rows with unknown elevation are dropped first), and the response
says so with `"truncated": true` and the pre-cut count in `total_found`.
Truncation never happens without that flag: an unasked-for cut would
misrepresent the ranking.

## Watching a long analysis

Discovery is never sampled. Every named destination inside the polygon gets a
real forecast, so a large polygon over dense terrain can take tens of seconds.
`POST /api/analyze/stream` takes an identical request body and streams progress:

```bash
curl -N https://bluebirdforecast.com/api/analyze/stream \
  -H 'Content-Type: application/json' \
  -H "X-Open-Meteo-Key: $OPEN_METEO_KEY" -d @request.json
```

```
data: {"type": "status", "message": "Searching for destinations…"}

data: {"type": "status", "message": "Searching for destinations…", "detail": "Trying backup map server 2 of 3…"}

data: {"type": "progress", "processed": 0, "total": 120, "percent": 0}

data: {"type": "progress", "processed": 50, "total": 120, "percent": 42, "batches_done": 1, "total_batches": 3, "message": "Retrieving forecasts: 50 of 120 peaks…"}

data: {"type": "result", "data": {"results": [...], "total_queried": 120, "total_matched": 120}}

data: {"type": "error", "message": "Open-Meteo is rate-limiting. Try again later.", "error": {"code": "upstream_rate_limited", "retryable": true}, "scope": "minutely", "retry_after_s": 60}
```

A `status` event may carry an optional `detail` line alongside `message`: a
fall-over to a backup map server, or a weather-quota pace wait with its resume
estimate ("Open-Meteo quota: resuming in about 34s"). The first `progress`
event carries the three counters alone; every per-batch one after it adds
`batches_done`, `total_batches`, and a `message` line. `message` stays the
stable phase heading, so a client can key its UI on it and show `detail` as
secondary text. During quiet stretches (a paced analysis can legitimately
wait most of a minute for quota) the stream emits `{"type": "keepalive"}`
events; ignore them. A terminal `error` event carries the same `error` object
the JSON routes answer with, since a stream that has already opened has no
status code left to fail with. It also carries the refusal remedy fields when
the search was over-limit, or `scope` and `retry_after_s` when an upstream rate
limit ended the analysis. A key Open-Meteo refuses ends it the same way, with
`Open-Meteo rejected the API key.` in `message`. So does a discovery that
waited too long behind another discovery from the same address: the stream is
open by the time discovery starts, so that `429` arrives as an `error` event
with the `rate_limited` code.

One important catch: **check the status code first, then the stream.** A request
that fails validation is rejected with a `422` before the stream opens, exactly
as on `POST /api/analyze`. But once the stream does open, the status stays `200`
for the rest of the exchange even if the analysis then fails, because the
connection is already streaming by the time an upstream problem surfaces. So a
`200` here means your request was accepted, not that it succeeded. Exactly one
`result` or one `error` event ends the stream.

## Discovering the limits

Rather than hardcoding constants from this page, ask the service:

```bash
curl -s https://bluebirdforecast.com/api/capabilities | jq
```

It reports the searchable destination types (narrower than the enum in the
schema, since not every modelled type is discoverable yet, and `custom` names
rows you supply rather than something to find), the sort keys, the
maximum polygon area and the most points its ring may carry
(`limits.max_polygon_points`), the largest request body read at all
(`limits.max_request_bytes`), the cap on destinations per analysis, the accepted `limit`
range, how far forward and back a window may reach, the selectable forecast
models with each one's reach and whether it blends two grids (under
`forecast_models`), how far ahead air quality reaches
(`limits.aqi_forecast_days`), the header an Open-Meteo key travels in
(`api_key_header`), the per-address request pacing behind `429` responses
(under `limits.rate`), where the three snapshot layers with an edge have
meaning (under `coverage`: `wildfires`, `area_closures` and `trail_closures`, each a
GeoJSON MultiPolygon, the same outlines that ride every `/api/wildfires` and
`/api/closures` response, so a client can tell before it fetches a layer
whether its view is somewhere the layer could draw anything), and the data
providers behind every answer (under `data_sources`, one `{name, url,
provides}` entry each). Those values are read from the same constants the
validators and limiters enforce, so they cannot drift.

Two more describe what a request will cost rather than what it may ask.
`discovery_source` says where discovery answers from right now: `places` while
the deployment's own copy of OpenStreetMap can answer, so a search costs no
upstream call, and `overpass` while it cannot, so every search asks the donated
Overpass API. It is checked about once a minute and one search can still fall
back if its connection drops, so read it as the likely answer rather than a
promise. The web app counts a ring ahead of Analyze only while it says
`places`. `limits.open_meteo_hourly_calls` is Open-Meteo's free-tier budget for
one hour from one address, in weighted calls. This deployment does not enforce
it, and a keyed request spends your key's quota instead, but an unkeyed client
fetching forecasts itself, as the web app does, cannot finish an analysis that
costs more inside the hour.

```bash
curl -s https://bluebirdforecast.com/api/capabilities \
  | jq '{discovery_source, open_meteo_hourly_calls: .limits.open_meteo_hourly_calls}'
```

```jsonc
// The hourly figure is elided here: read it from the endpoint.
{ "discovery_source": "places", "open_meteo_hourly_calls": … }
```

Three of the window limits look redundant and are not. `limits.max_past_days` is
how far back a request is *accepted*. `limits.past_data_days` is where the
forecast endpoint's own data stops, which is the boundary between the two weather
endpoints rather than a wall: past it a window is answered from the archive.
`limits.archive_days` is how far back that reaches, and it is the number worth
building a date picker against. The far end has the same split, between
`limits.max_future_days` and each model's `forecast_hours`.

Air quality deserves a note. Its horizon is far shorter than the weather
forecast, so `aqi_avg` and `aqi_max` come back `null` for hours beyond it. That
is expected, not an error, and an air-quality outage never fails an analysis.

So does the freezing level. `freeze_min_ft`, `freeze_avg_ft` and `freeze_max_ft`
are the window's freezing level in feet above sea level, and `series.freeze_ft`
carries it per hour. They are `null` for every row of an analysis run on a model
that does not publish the variable, which is five of the eight: only
`gfs_seamless`, `gfs_hrrr` and `icon_seamless` answer it (measured 2026-09-12).
Nothing else on the row is affected: the aggregation reduces it separately, so a
model with no freezing level still returns complete precipitation, temperature
and wind. A `0` is a value rather than a gap, meaning the freezing level reached
sea level. Ranking by one of these keys sorts `null` last in either direction,
exactly as the AQI keys do. [DATA.md's Open-Meteo
section](DATA.md#open-meteo) has what the number can and cannot say about an
overnight refreeze.

Two things about the value itself, for anyone rendering it. It is sampled from
a model grid measured in tens of kilometers, so nearby destinations often carry
identical numbers and none of them is a reading at that summit. And `us_aqi` is
the US EPA scale applied worldwide, not the index the surrounding country
publishes. [DATA.md's air quality section](DATA.md#air-quality) has
the reasoning, along with the equivalent caveats for the other providers.

Snowfall is read the way precipitation is. `snowfall_total_in` is the new snow
over the window in inches, and `snowfall_avg_in_hr`, `snowfall_min_in_hr` and
`snowfall_max_in_hr` are its hourly rate; `series.snowfall_in` carries it per
hour. It is inches of snow rather than of the water in it, and it says nothing
about the snow already on the ground. Every model and the archive publish it
(measured 2026-10-07), so a null means the hours were left blank, as a short
model leaves every variable past its reach, and the aggregation reduces it
apart from precipitation, temperature and wind, so a missing snowfall costs the
row nothing else. A null passes either bound and ranks last in either
direction, exactly as a null AQI does. Both bounds read `snowfall_total_in`,
and all four fields are accepted by `sort_by`. They replaced the snow depth
field, its date and its bounds in
[#678](https://github.com/zimmertr/bluebird/issues/678), and those came back
beside them in [#849](https://github.com/zimmertr/bluebird/issues/849).

```bash
# $START and $END as set under "Choosing a forecast window".
curl -s https://bluebirdforecast.com/api/analyze \
  -H 'Content-Type: application/json' \
  -H "X-Open-Meteo-Key: $OPEN_METEO_KEY" \
  -d @- <<EOF | jq '[.results[] | {name, snowfall_total_in, snowfall_max_in_hr}]'
{
  "destination_types": [],
  "forecast_mode": "window",
  "start_datetime": "$START",
  "end_datetime": "$END",
  "sort_by": "snowfall_total_in",
  "sort_desc": true,
  "min_snowfall_total_in": 2,
  "custom_destinations": [
    { "name": "Mt Rainier", "latitude": 46.8529, "longitude": -121.7604 },
    { "name": "Mt Baker",   "latitude": 48.7768, "longitude": -121.8145 }
  ]
}
EOF
```

That ranks the destinations expecting the most new snow, among those expecting
at least two inches over the window.

Snow depth is the one metric on a row that is not a forecast.
`snow_depth_avg_in`, `snow_depth_min_in` and `snow_depth_max_in` are the
average, the shallowest and the deepest snow on the ground over the window's
UTC days, in inches, read from the NOHRSC SNODAS 1 km analyses this server
keeps for the last year. Each day up to the newest day analyzed reads its own
depth, and every later day counts as that newest depth, because no forecast of
snow depth is worth ranking on ([DATA.md](DATA.md#the-snow-depth-on-a-row)).
`snow_analysis_date` on the response names that newest day, as `YYYY-MM-DD`;
NSIDC publishes each day's grid around 13:15 UTC, and before that the newest is
yesterday. `series` carries no snow depth; `POST /api/snow-depth`
([Snow depth over a window](#snow-depth-over-a-window)) has the days. All three fields are accepted by `sort_by`, `min_snow_depth_in` reads the
minimum and `max_snow_depth_in` the maximum. They were one field for today
until [#849](https://github.com/zimmertr/bluebird/issues/849), `snow_depth_in`,
which a share link still reads as `snow_depth_max_in`.

They are `null` when the destination is outside the grid, which covers the
contiguous United States, southern Canada and northern Mexico, or when this
instance holds no day of the window. Neither is a statement about the ground,
so a null passes either bound and ranks last in either direction, exactly as a
null AQI does, and a missing grid never fails an analysis.

**Over permanent ice, read the number as ice, and `1290.04` as a ceiling.**
SNODAS does not melt permanent snow and ice out, so the depth there accumulates
year over year. The source file carries depth as 16-bit integer millimetres, so
`1290.04` (32,767 mm) is the largest value it can hold and the model's own
answer over deep ice is higher: a row at that number holds at least that much
and is permanent ice rather than a season's snow. It is the worked example
above. The API answers that plain number; the web app prints `≥1,290` in
its place, which is a display decision rather than a contract.
[DATA.md's snow depth section](DATA.md#snow-depth) has the rest.

`POST /api/destinations` also answers `elevation_lookup_complete`. A
`custom_destinations` row sent without an `elevation_ft` is matched to the
nearest OSM peak, and a row with no peak beside it comes back with a null
elevation. So does a row the lookup never reached, because the map server was
busy or unreachable and the server stopped waiting, and the rows alone cannot
tell the two apart. The flag can: `true` means every such row was looked up and
a null is the answer; `false` means the lookup gave up, those rows came back
exactly as sent, and asking again later may place them. A row that carries its
own `elevation_ft` is never looked up and never counts against the flag, which
is how a client that already knows an elevation gets an answer in milliseconds.
A request sent with `"elevation_lookup": false` made no lookup, so its flag is
`true` only when no row needed one: the same statement, read the same way.

## When something goes wrong

| Status | `error.code` | Meaning |
| --- | --- | --- |
| `400` | `validation`, `model_coverage`, `refusal` | The request parsed but does not describe a runnable analysis. Inverted window, neither `destination_types` nor `custom_destinations`, `destination_types` without a `polygon`, a regional `forecast_model` asked about somewhere outside its grid, or too many candidates: the over-limit case carries the structured remedy fields described above. |
| `401` | `invalid_api_key` | Open-Meteo refused the `X-Open-Meteo-Key` this analyze request carried. Only `POST /api/analyze` answers it as a status; on the stream the same failure arrives as a terminal `error` event. No retry helps. |
| `404` | `not_found` | No such endpoint. The body names the path and points at `/docs`. On `bluebirdforecast.com` an analyze request with no `X-Open-Meteo-Key` header gets this from the gateway, so a `404` on a path that exists means the header was missing. The gateway's body says "this path" where the app's names it, because a fixed answer at the edge cannot repeat the request; the `error` object and the headers are the same. |
| `405` | `method_not_allowed` | Right path, wrong method. The `Allow` header lists what the path accepts. |
| `413` | `validation` | The request body is larger than `limits.max_request_bytes`. It is refused before it is read, whether it declares a `Content-Length` or arrives chunked: `"Request body is too large. Maximum is {limits.max_request_bytes} bytes."`, the number written with thousands separators. |
| `422` | `validation`, or absent | Request validation failed. Polygon too large, a ring with more points than `limits.max_polygon_points`, a list longer than the maximum the schema states, `limit` out of range, a window outside the servable horizon, a minimum above its maximum, or a field the request body does not declare. |
| `429` | `rate_limited`, `upstream_rate_limited` | Either this client is sending faster than the per-address limit, or the upstream weather service rate-limited the quota the analysis was spending mid-analysis: the deployment's own, or your key's when the request carries `X-Open-Meteo-Key`. The `Retry-After` header says how many seconds to wait in both cases. Analyze (both analyze routes share one), destinations, geocode, wildfires, fire activity, smoke, closures and landmarks each have their own per-address bucket; `GET /api/capabilities` publishes them under `limits.rate`. Each is the whole deployment's while its database is up. An IPv6 address counts by its /64. Discovery also runs one at a time per address, whether `POST /api/destinations` or either analyze route asks for it: a second waits for the first and gets this `429` if it waits too long. On the analyze routes only the discovery waits, not the forecast fetch after it. |
| `500` | `internal` | The service failed in a way none of the other statuses describes. The body has the same `{detail, error}` shape as every other error and never carries the failure's own text. On the stream the same failure arrives as a terminal `error` event. |
| `502` | `upstream_unavailable` | An upstream failed. Every Overpass mirror was unreachable, or the weather API did not answer. Transient, and worth retrying. |
| `503` | `busy`, `snapshot_unavailable` | The instance is at capacity, or a national overlay has nothing cached yet: a budget of in-flight upstream calls stayed saturated too long and the request was shed rather than queued forever, or no fetch from NIFC, NOAA or the Forest Service has completed (or none in 24 hours), or, from `GET /api/landmarks`, the instance has no copy of OpenStreetMap to answer from. Transient by nature; `Retry-After` says when a retry is worthwhile. |

A `422` carries Pydantic's per-field `detail` list. Where one of the service's
own checks refused a field, that entry's `msg` is the sentence the check wrote,
with no `Value error, ` prefix in front of it. Every other error carries a
single plain-language `detail` string, written to be shown to a person as-is.

That table is exhaustive: nothing else is emitted deliberately, and in
particular a slow upstream surfaces as `502` rather than `504`. So a `504` or a
`524` reaching your client came from a proxy in front of the deployment, not
from Bluebird Forecast, and means the analysis outran that proxy's patience. Retrying it
identically will usually outrun it again; use `POST /api/analyze/stream`, whose
progress and keepalive events hold the connection open, or narrow the search.

On `POST /api/analyze/stream`, a `413` or a `429` arrives as a plain HTTP
response because the size cap and rate limiting both run before the stream
opens. A capacity problem discovered
mid-analysis, though, arrives as an `error` event on the already-open `200`
stream, exactly like any other upstream failure. A refused API key is one of
those: the key is only tested when the first forecast batch goes out, which is
after the stream has opened, so it arrives as
`{"type": "error", "message": "Open-Meteo rejected the API key.", "error":
{"code": "invalid_api_key", "retryable": false}}` rather than as the `401` the
JSON route answers.

### Branching on the error

`detail` is written for a person and may be reworded at any time. Beside it
every error but Pydantic's own `422` carries an `error` object that is
contract:

```json
{
  "detail": "OpenStreetMap is not available. Try again later.",
  "error": { "code": "upstream_unavailable", "retryable": true }
}
```

Branch on `code`, and read `retryable` for the one question worth asking of a
failure: `true` means the identical request can succeed later, and on a `429`
or `503` the `Retry-After` header says when. `false` means only you can change
the outcome, so a retry loop will spin forever.

| `error.code` | Status | `retryable` | Raised when |
| --- | --- | --- | --- |
| `validation` | `400`, `413`, `422` | `false` | The request does not describe runnable work: an inverted window, a polygon missing beside `destination_types`, a `bbox` that will not parse, a body over the size cap. |
| `refusal` | `400` | `false` | The search covers more candidates than the analysis cap allows, or, without a key, more than a long archive window can take. Carries the remedy fields above. |
| `model_coverage` | `400` | `false` | A regional `forecast_model` was asked about somewhere outside its grid. |
| `invalid_api_key` | `401` | `false` | Open-Meteo refused the key in `X-Open-Meteo-Key`. |
| `not_found` | `404` | `false` | No endpoint at that path. |
| `method_not_allowed` | `405` | `false` | Right path, wrong verb. `Allow` lists the verbs it takes. |
| `rate_limited` | `429` | `true` | This address is sending faster than the per-address bucket allows. |
| `upstream_rate_limited` | `429` | `true` | Open-Meteo rate-limited the quota the analysis was spending mid-analysis: the deployment's, or your key's on a keyed request. |
| `upstream_unavailable` | `502` | `true` | An upstream failed or could not be reached. |
| `busy` | `503` | `true` | An in-flight upstream budget stayed saturated, so the request was shed. |
| `snapshot_unavailable` | `503` | `true` | No fetch of the wildfire, fire activity, smoke, avalanche or closure snapshot has completed yet, or every refresh has failed for more than 24 hours since the last good one, so there is nothing to serve; or, from `GET /api/landmarks`, the instance has no copy of OpenStreetMap: no database, or a first fill not finished. |
| `internal` | `500` | `true` | An unexpected failure in the server: an exception no route turned into one of the codes above, or one that ended an SSE analysis, where it arrives on the `error` event. |

Pydantic's `422` is the one exception, and deliberately: its `detail` is a list
of per-field objects rather than a sentence, and the field paths in it are
already machine-readable. The `bbox` parameter on `GET /api/wildfires`,
`GET /api/closures` and `GET /api/landmarks` is parsed by hand, so its `422`
does carry `validation`.

## What version 1.0 promises

From version 1.0, the version number follows
[Semantic Versioning](https://semver.org/) for two things: this HTTP API and the
app's share links. A change that would break a working caller or an old link
waits for a major release.

The promise covers:

- The documented routes: each path, its method, and the statuses it declares.
- Every request and response field in the schema: its name, its type, and what
  it means.
- The `error` object on a failure, and what each `code` in the table above
  means.
- The URL parameters of a share link. A link that any 1.x release made opens in
  every later 1.x release. A parameter the app stops reading parses to nothing
  rather than failing, the way the old elevation band's `minel` and `maxel`
  already do.

It does not cover the wording of `detail` and `message`, which is written for a
person and may change in any release; the numbers `GET /api/capabilities`
publishes, which each deployment sets for itself; the forecasts, which change
whenever Open-Meteo's models do; the order of fields in a body; or anything the
schema does not document.

A request body may carry only the fields the schema declares, at any depth.
Anything else answers `422` rather than being ignored, so a typo cannot pass for
a filter. This is the answer to `"max_wind": 20` where `max_wind_mph` was meant:

```json
{
  "detail": [
    {
      "type": "extra_forbidden",
      "loc": ["body", "max_wind"],
      "msg": "Extra inputs are not permitted",
      "input": 20
    }
  ]
}
```

The other direction is additive. A minor release can add a field to a response
or to a stream event, so read the fields you know and ignore the rest. It can
also add a new `error.code`: branch on the codes you know, and fall back on
`retryable` for any other. It can
also add an optional request field; a body that leaves it out gets the default,
so every body a 1.x release accepted is still accepted. A self-hosted instance
running an older release refuses a field it does not have yet.

## Generating a client

The schema is OpenAPI 3.1, so the usual generators work without special
handling:

```bash
npx openapi-typescript https://bluebirdforecast.com/openapi.json -o bluebird-forecast.d.ts
```

A copy of the schema is committed at [`backend/openapi.json`](../backend/openapi.json)
and checked in CI, so it always matches the code in the same commit. The app
generates its own types from that copy the same way, and CI fails a stale one,
so the command above is a path this repository exercises on every pull request.

## Please be considerate

Every upstream Bluebird Forecast depends on (Overpass, Open-Meteo, Nominatim, OpenStreetMap's own servers) is run by
people paying for it, and the two that answer without a key are free: and
Open-Meteo meters weighted calls (each location in a batch counts), so a single
large analysis can spend over a thousand of them. That is what a key buys: an
analyze request that carries one spends its own quota rather than anybody
else's, which is the whole reason the route is public again. Light per-address
rate limits and an upstream budget enforce a floor of good
behavior: past them you get a `429` or `503` with `Retry-After` instead of
service, key or no key. The numbers are published by `GET /api/capabilities`
under `limits.rate`, and the full picture of what calls what lives in
[`TRAFFIC.md`](TRAFFIC.md).

The limits are sized so a person iterating on a map never meets them. Scripts
should stay well under them anyway: keep polygons no larger than you need,
prefer one wide window over many narrow ones, and cache results you intend to
reuse. If you want to run something heavy, the whole stack is one container and
runs locally in a single command (see the [README](../README.md)), with every
limit tunable or off via environment variables
([CONFIGURATION.md](CONFIGURATION.md)).
