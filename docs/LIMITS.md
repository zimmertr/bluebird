# Limits

Bluebird Forecast caps eight things: the area of a search polygon, how many
points its ring may carry, how many destinations one analysis may forecast, how
many destinations it may forecast over how many hours, how many rows a response
returns, how far back in time a window may reach, how large a request body may
be, and how fast a single client may ask. Every one of those numbers is
published as JSON by
`GET /api/capabilities`, read from the same constants the validators enforce,
so it cannot drift from what the service actually does:

```bash
curl -s https://bluebirdforecast.com/api/capabilities | jq .limits
```

Read the values there rather than from this page. What follows is the part a
JSON payload cannot tell you: why each cap exists, and what you see on hitting
it.

The web app reads that endpoint too, and treats it the same way you should: it
draws its calendar, gates its Analyze button and classifies its windows from the
values the running deployment publishes. The numbers compiled into the browser
bundle are the fallback for the moments before that answer arrives, and for a
deployment where the request fails. So a self-hosted instance that changes one
of these does not need a matching frontend build for the app to respect it.

**Polygon area.** This bounds the map query, not the forecast work.
Overpass runs on donated hardware behind a shared dispatcher, and past a
certain box size it stops answering and returns a "too busy" error instead of
results. The ceiling was set by measuring where that begins against the
production peaks query, and `backend/app/limits.py` records those measurements
with their date so the next person tempted to raise it re-measures first. The
sidebar shows the estimated area as you draw and disables Analyze past the cap;
the backend validates it again and answers `422`, so a bypassed frontend gains
nothing. The figure shown is a bounding-box approximation rather than true
polygon area, so an irregular shape often queries less terrain than the number
suggests. A deployment with its database filled answers discovery from its own
copy of OpenStreetMap, where a ring at the cap reads in about 20 ms (#760,
measured 2026-10-18 on a table of the planet's size). The cap stays where
Overpass put it, because a deployment without that copy, or with one still
filling, asks Overpass, and so does a search the database drops.

**Points in a polygon.** The area cap measures only the box around a ring, and
every point of the ring is copied into each clause of the map query, so a dense
ring inside a small box would still send the donated Overpass servers an
enormous query from this deployment's one address. A ring with more points than
`limits.max_polygon_points` is refused with a `422` carrying Pydantic's own
message, and the count includes the closing repeat of the first point, as
GeoJSON writes a ring. A ring drawn by hand needs dozens, and the cap sits above
the most a shared link can carry through the edge's URL limit. In the web app
the draw tool stops placing points at the cap, and a shared link whose ring is
longer opens without its polygon, the way a malformed one does, with a line in
the Analyze button's messages saying the link's search area could not be
restored.

**Destinations per analysis.** Discovery is never sampled. Every named feature
inside the polygon gets a real forecast, which is what makes the winners the
genuine extremes of the area rather than the extremes of a sample. That
exactness is also the cost, so the candidate count, not the polygon, is what
actually bounds upstream spend. Past the cap an analysis refuses with a `400`
rather than truncating quietly. The sentence states only what is wrong; for an
API caller the remedies ride as fields on the body: an elevation floor computed
to bring the search back under, or an explicit opt-in to analyze the highest
candidates and say so in the response. The web app offers neither, so there the
way back under is a smaller ring or fewer kinds of destination. When it learns
the count depends on where discovery answers, which `discovery_source` says.
From the deployment's own copy of OpenStreetMap a count is free, so the browser
counts a ring once the ring and its kinds settle and greys Analyze over the cap
before you press it. From Overpass it is not, and the browser never spends the
donated service on a count, so an over-cap ring is refused once discovery
answers, before any forecast is fetched. Coordinates you paste yourself count
toward the same cap, because a pasted coordinate costs exactly what a
discovered one costs.

**Destinations times hours.** The candidate cap bounds how many forecasts an
analysis fetches, but not how much it holds: every candidate's hourly series is
kept until the response is built, so memory grows with the candidate count
times the window's hours. Since a window can reach a year back, the candidate
cap over the longest window would hold more than twice the production pod's
memory limit, so
`max_destination_hours` bounds the product. It applies with or without an
Open-Meteo key, since a key buys quota, not memory. Past it an analysis is
refused before any forecast is fetched, with the same `400` the pacer refusal
below answers: `found`, and `limit`, the most destinations that window can
take. The web app never meets it, because the browser fetches and holds its
own forecasts. An API caller asking for the candidate cap over a 16-day
forecast window sits well inside it; asking for it over the year the calendar
reaches back does not.
`backend/app/limits.py` records the measurement behind the number, with its
date.

**Rows returned.** The max-results knob trims the ranking after it is computed.
It never reduces the upstream work, which is why raising it costs nothing and
lowering it saves nothing. A shared link asking for more rows than the running
service allows opens at the allowed number rather than having the request
ignored, so the link still means what it says as far as the deployment permits.

**How far back a window may reach.** Two published numbers rather than one, and
the difference is which endpoint answers. `past_data_days` is where the forecast
endpoint's own data stops; past it a window is served from the archive endpoint
instead, and `archive_days` is how far back that reaches. The archive's real
depth is decades, so what bounds this is a deployment choice about how far a
calendar should page, not a limit of the data. `max_past_days` is the accept
bound the validator enforces, which carries slack above `archive_days` so an
edge window is never falsely refused. A window that starts older than
`past_data_days` and ends inside it belongs to both endpoints: each batch is
fetched twice and the hours are joined in order before anything is aggregated, so
it costs two upstream requests rather than one and refuses nothing.
[DATA.md](DATA.md#open-meteo) has what else is different about an archive
answer.

**Request body size.** The service has to read and parse a JSON body before
anything can look at it, its own per-address budget included, and the parse
costs many times the body's size in memory. So a body larger than
`limits.max_request_bytes` is answered `413` before a byte of it is read, or, if
it arrives chunked with no declared length, at the moment it passes the cap. The
cap sits above the largest request the schema accepts: the most custom
destinations, every name at its longest, every character one that needs four
bytes and written as escapes. Nothing a valid request can carry meets it. Every
list inside a request has its own maximum too, stated in the schema, so a body
under the size cap with an over-long list gets Pydantic's `422` naming the list.

**A long archive window without a key.** Not another published number, because
it is not one: it is what the deployment's weighted pacer can serve, and that
depends on both the window and the candidate count. A request costs more
weighted calls the longer its window, so over an archive window of a month or
more an unkeyed analysis of a couple of hundred destinations queues its own later
batches past the pacer's wait bound. Rather than spend its first batches and
then answer `503` on every retry, such an analysis is refused before any
forecast is fetched, with a `400` that carries `found` and `limit`, the most
destinations that window can take under this and the destination-hour bound
together. A forecast window never meets it, and a request carrying your own
Open-Meteo key never does either, because a keyed request skips the pacer. [API.md](API.md#when-a-search-finds-too-much) has the
body.

**What the browser spends in an hour.** The web app fetches every forecast
from your own address, on your share of Open-Meteo's free tier, which is
metered in weighted calls a minute, an hour and a day.
`limits.open_meteo_hourly_calls` publishes the hourly figure, and no pacing
finishes an analysis past it inside the hour. When the browser knows the count
before you press Analyze (a pasted list, or a ring counted from the
deployment's own copy of OpenStreetMap), it greys Analyze over an analysis
whose weighted cost is past the figure. Otherwise it refuses the run once
discovery answers, before any forecast is fetched. This is the browser's half
of the refusal above, and the same two things set the cost: the candidate count
and the window. Open-Meteo meters each host apart, so the cost is counted per
host, and an analysis is held when any one host passes the figure. The
forecast host carries the weather and the cloud column for every destination,
plus each compared model's weather for the rows the table shows. The archive
host carries the same for an archive window, and the air-quality host carries
air quality over the hours its forecast reaches. The candidate cap over sixteen
days fits on every host, but compare a model on every row of it and the
forecast host does not. A year-long archive window reaches the figure with a
small fraction of the destinations a forecast window takes. Only the minute
has been measured per host; the hour is assumed to be metered the same way.
The deployment does not enforce the figure on its own path, whose pacer meters
minutes.

**Request pacing.** Analyze, discovery, search, wildfire perimeters, fire
detections, smoke plumes, avalanche danger, closure orders, and the map's trailhead and crag markers hold separate per-address budgets, so a burst of map searches cannot
starve somebody's analysis. Past one you get a `429` with `Retry-After`. They are sized
so a person iterating on a map never meets them. Each is one budget for the
whole deployment while its database is up and writable, however many pods your
requests land on. Without the database each pod keeps its own, and the real
ceiling is roughly the published number times the replica count. An IPv6 address counts by its
/64, the smallest block an IPv6 connection is assigned, so the addresses inside
one block share one budget. Discovery also runs one at a time per address on each pod: a second
discovery from the same address waits for the first, and gets the same `429` if
it waits too long, while another address's goes ahead. A script should stay well under
them anyway, and can sidestep them entirely by running its own container, where
every limit is tunable or off.

An Open-Meteo key changes exactly one of these limits, and it is not one of
the eight. The deployment's weighted pacer, which spreads a large fan-out over
minutes so the shared free-tier quota is never exhausted, does not meter a
request that carries a caller's key: that request spends the key's quota, which
the pacer knows nothing about and cannot protect. Everything else still applies
to it. The per-address analyze budget above holds, and so does one discovery
at a time; the cap on in-flight upstream calls holds, and the candidate cap, the destination-hour cap, the
polygon cap, and the row cap are all unchanged. A key buys a quota, not an exemption.

The wildfire, fire detection, smoke, avalanche, closure and landmark budgets are the loosest, because the requests they pace
are the cheapest the service answers: all five come from a copy the instance
already holds, so a pan costs no upstream call at all. What those budgets
protect is this instance's own bandwidth, not the providers' quotas, which are
bounded instead by how often each snapshot refreshes. With the database up, one
pod refreshes each snapshot for every pod, so that cost does not grow with the
replica count.

The rain-radar and snow-depth overlays appear in none of this, and deliberately.
Their images go from Iowa Environmental Mesonet and from NOAA straight to the
browser rather than through this service, so there is no request here to pace and
no snapshot to hold. What bounds that traffic is the layers being off by default,
IEM's own five-minute edge cache, and (for snow, which refuses caching entirely)
a 512 px tile, which is four times less of NOAA's render time per screen. See
[DATA.md](DATA.md#rain-radar) and [DATA.md](DATA.md#snow-depth).

When a request fails rather than refuses, the status code says whose problem it
is and whether waiting helps:

| Status | What happened |
|---|---|
| `400` | The request is runnable in shape but not as asked. Past the candidate cap or the destination-hour cap it carries the remedies above; naming a regional forecast model for somewhere outside its grid is a second case, and there the fix is a different model rather than a smaller area. `GET /api/capabilities` publishes each regional model's grid as its `domain`, which the web app checks before Analyze. |
| `401` | The weather service refused the API key an analyze request carried. Nothing here can fix it and no retry helps. |
| `413` | The request body is larger than the published size cap, and was refused before it was read. Only a smaller body helps. |
| `422` | A field would not parse or failed a bound: a polygon over the area cap, a ring with too many points, a list longer than its maximum, a `limit` out of range, a window outside the horizon, a malformed `bbox`. Only the caller can change the outcome. |
| `429` | Either you are asking faster than your per-address budget, or the weather service rate-limited this deployment mid-analysis, or the edge rate rule in front of `bluebirdforecast.com` refused the request before the pod saw it (see [TRAFFIC.md](TRAFFIC.md)). `Retry-After` is honest in every case. |
| `502` | An upstream failed outright. Every Overpass mirror was unreachable, or the weather service did not answer. Transient, worth retrying. |
| `503` | This instance stayed at capacity long enough that it shed the request instead of queueing it forever. From `GET /api/wildfires`, `GET /api/fire-activity`, `GET /api/smoke`, `GET /api/avalanche` and `GET /api/closures` it means something narrower: no fetch of that dataset has completed yet, or every refresh has failed for more than 24 hours since the last good one, so there is nothing to serve, not even stale. From `GET /api/landmarks` it means the instance has no copy of OpenStreetMap to answer from: it runs without the database, or the first fill has not finished. Transient either way, and carries `Retry-After`. |

Each of these carries a machine-readable `error.code` beside the sentence, so a
program can tell a failure it caused from one worth retrying without reading
English. [API.md](API.md#branching-on-the-error) has the table.

A load problem is never answered with a `500`, and Bluebird Forecast itself never
returns a `504`. An upstream that times out on us surfaces as a `502`, since
the timeout was theirs. A gateway timeout you do see came from something in
front of Bluebird Forecast giving up on a slow analysis, which is the case
`POST /api/analyze/stream` exists to avoid.
