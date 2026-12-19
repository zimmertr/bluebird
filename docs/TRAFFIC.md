# Traffic: how requests reach Bluebird Forecast, and what Bluebird Forecast calls

[`CICD.md`](CICD.md) covers how code becomes a running deployment. This page
covers the running deployment's traffic: the path a request takes from a
browser to a pod, every external API the system talks to, and the rate
limiting that protects the shared free services underneath. It exists because
half of this configuration (Cloudflare, upstream usage policies) lives outside
this repo, and undocumented edge config is unreproducible edge config.

## Inbound: browser to pod

```mermaid
flowchart LR
    U[Browser / API client] --> CF[Cloudflare proxy\nbluebirdforecast.com]
    CF --> T[Cloudflare Tunnel\ncloudflared in cluster]
    T --> IG[Istio ingress gateway]
    IG --> VS[VirtualService bluebird\ncanary weights]
    VS --> P1[pod]
    VS --> P2[pod]
    VS --> P3[pod]
```

- **Cloudflare** proxies the zone (orange-cloud DNS). It terminates the public
  TLS session, hides the origin IP, and is where the coarse edge rate rule
  lives (below). It answers a plain `http://` request itself with a `301` to
  the `https://` URL, and adds `Strict-Transport-Security` to every `https`
  answer (the zone settings are under "Security response headers" below). It
  sets `CF-Connecting-IP` on every forwarded request, and overwrites any value
  the client sent.
- **The tunnel** is a `cloudflared` deployment in the cluster that dials out to
  Cloudflare ([#148](https://github.com/zimmertr/bluebird/issues/148)). The
  origin holds no inbound port, so there is no direct-to-origin path from the
  internet: every public request reaches a pod only after passing Cloudflare,
  which is what makes `CF-Connecting-IP` trustworthy for public traffic (see
  "Client identity" below). The internal `*.sol.milkyway` name still resolves
  straight to the gateway on the LAN and never traverses the tunnel. cloudflared
  forwards each hostname to the shared Istio ingress gateway with the public
  hostname as SNI, so Istio serves the right certificate and routes by Host
  unchanged. The tunnel is remotely managed: cloudflared runs from
  `public/cloudflared/` in `Kubernetes-Manifests` with the tunnel's token and
  reads its ingress rules from Cloudflare, and the tunnel, those rules and the
  proxied CNAMEs are Terraform in `terraform/cloudflare/` in
  `zimmertr/yggdrasil` (Kubernetes-Manifests#1465, moved by
  zimmertr/yggdrasil#10). A public hostname exists because it is listed in
  `terraform.tfvars` there.
- **Istio** routes `bluebirdforecast.com` through the `bluebird`
  VirtualService to the stable/canary services managed by Argo Rollouts
  (autoscaled between 3 and 10 replicas; the canary adds one pod through its
  analysis steps and a full set at promotion).

When the pod or the tunnel is down, Cloudflare answers for it, with a `502`
or a `530` and a page of its own rather than the app's JSON `error` object. So
the browser reads a `502` or `530` without that object as Bluebird Forecast
being offline, and asks a ring's `POST /api/destinations` once more after it,
or after 22 seconds with no answer at all, before it gives up. However, a
`502` the pod wrote itself keeps its own sentence and is not asked again,
because the pod has already tried both of its sources behind it. Record:
[0343](architectural-decision-records/0343-discovery-fifteen-seconds-and-one-retry.md)

There is deliberately **no Envoy/Istio rate limiting layer**. Istio still has
no first-class rate-limit API; the mechanism is a raw `EnvoyFilter` wrapping
`envoy.filters.http.local_ratelimit`, which is per-pod (same imprecision as
the app's own limiter), can't key on client address without brittle descriptor
config, and is the most version-sensitive kind of YAML in the stack. Both jobs
it could do are already covered: Cloudflare rejects floods before they cross
the ocean, and the app enforces the precise per-client and per-upstream
limits. Decision recorded in
[#75](https://github.com/zimmertr/bluebird/issues/75).

## Edge rate rule (Cloudflare)

One zone rate-limiting rule backstops everything, at the only layer that sits
in front of the whole cluster:

| | |
| --- | --- |
| Ruleset | `Bluebird API rate limit` (phase `http_ratelimit`) |
| Expression | `(starts_with(http.request.uri.path, "/api/"))` |
| Threshold | 20 requests per 10 seconds, counted per `ip.src` + `cf.colo.id` |
| Action | Block for 10 seconds (the free-plan mitigation window), `429` + `Retry-After: 10` |

The rule is blunt on purpose: normal use (a page load, an analysis, a search)
is a handful of `/api` calls, so a client tripping it is hammering. The app's
own limits are the precise ones. A key buys nothing here: the rule matches on
path, so a keyed script that fans out is under the same 20-in-10-seconds
ceiling as anybody else, and the analyze bucket still applies to it too. This rule is configured via the Cloudflare
API, not in git; if it changes, change this table in the same breath.

> **Status:** applied and verified 2026-07-28, a 25-request burst passed ~20,
> then received edge `429`s with `Retry-After: 10`, recovered after the
> window, and left non-`/api/` paths untouched. Counting is per Cloudflare
> colo, so a client spread across colos can briefly exceed the nominal
> threshold; the app-layer limits below are the precise backstop.

## App-layer limits

Two mechanisms in `backend/app/ratelimit/`. While the database is up and
writable, the per-client buckets, the Nominatim gate and the Open-Meteo
weighted budgets count in it, so each is one limit for the whole deployment
([#760](https://github.com/zimmertr/bluebird/issues/760), which replaced
[#65](https://github.com/zimmertr/bluebird/issues/65)). Everywhere else they
count in each pod's memory as they always did: with no database, on a
read-only preview, and for any call the database does not answer within
0.5 s, after which that pod's guards leave the database alone for 30 s. A
connection the database cannot give or keep pauses every reader on the pod
for the same 30 s, the places table's included, and then one request tries it
again. Per pod, with
R replicas the effective ceiling is about R times the configured number, and
that slop is accepted (the goal is a bound, not precision). The discovery slot
and the in-flight caps stay per pod either way. Record:
[0181](architectural-decision-records/0181-shared-limits-and-nominatim-intervals.md) All knobs are env vars, documented in the
[CONFIGURATION.md table](CONFIGURATION.md#configuration); the per-client
buckets are also published to clients by `GET /api/capabilities`, under
`limits.rate`.

**Per-client token buckets** on the expensive routes only. Over the limit:
`429` + `Retry-After`.

| Bucket | Routes |
| --- | --- |
| analyze | `POST /api/analyze`, `POST /api/analyze/stream` |
| destinations | `POST /api/destinations` |
| geocode | `GET /api/geocode` |
| wildfires | `GET /api/wildfires` |
| smoke | `GET /api/smoke` |
| avalanche | `GET /api/avalanche` |
| closures | `GET /api/closures` |
| landmarks | `GET /api/landmarks` |
| snow depth | `POST /api/snow-depth` |
| reports | `POST /api/reports` |

Each bucket's rate and burst are published under `limits.rate`; the three
overlay buckets and the landmarks bucket are the loosest, because a pan costs
no upstream call. What a
pan does cost is the pod's CPU, and the largest answer is the whole country:
a box that takes in every wildfire perimeter, or every closure of a kind, gets
a gzipped copy built once per snapshot and held
(`app/services/held_body.py`, [#628](https://github.com/zimmertr/bluebird/issues/628)),
because gzipping the full-detail perimeters again for every request cost about
half a CPU-second each (445 ms for an 18 MB synthetic set, measured
2026-10-06). A smaller box is still filtered and compressed per request, which
is cheap because it is small.

Destinations is deliberately its own bucket (issue #180): discovery is one
map query with no forecasts, and sharing the analyze bucket let the browser
flow starve real analyses. The browser also spends it ahead of Analyze: where
`discovery_source` says `places`, it counts a finished ring once the ring and
its kinds have been still for 1.5 s, one count at a time and never two within
2 s, which is the bucket's refill interval, so a reader reshaping a ring cannot
drain the token the analysis then needs (#803, record
[0235](architectural-decision-records/0235-count-the-ring-and-price-the-spend-before-analyze.md)).
The analysis takes the counted field rather than asking again. On `overpass` it
counts nothing.

A bucket bounds how often an address starts a request, not how much of an
upstream budget it holds while the request runs, so two buckets are
sized against the budget behind them rather than against the request's own
cost ([#627](https://github.com/zimmertr/bluebird/issues/627), record
[0103](architectural-decision-records/0103-ipv6-by-64-and-one-discovery-per-address.md)):

- **Geocode** sits in front of the Nominatim gate, which every visitor shares
  and which sheds a search booked more than 5 s out. The bucket's
  first minute, its burst plus a minute's refill, books fewer gate slots than
  the gate opens in a minute, so one address can no longer keep the gate
  booked ahead and shed everybody else's search. That sum is the shared
  gate's. A pod that runs its own gate (no database, a preview, or a call the
  database failed) opens six slots a minute, which one address's first minute can fill on that pod: the price of
  the fallback staying under Nominatim's policy at ten replicas (#760). The
  search box searches on submit only, so a person never meets it.
- **Destinations** also holds one discovery in flight per address
  (`DISCOVERY_IN_FLIGHT_PER_CLIENT`, not an env knob), on each pod. The places
  table answers in milliseconds, but where it cannot, an Overpass query runs
  5 to 25 s against two slots per mirror that the whole pod shares, and an
  address inside its bucket could otherwise hold all of them. Everything the
  slot covers on `POST /api/destinations` shares one 20 s deadline, counted
  from when the slot is held, so a discovery from the same address waits at
  most that long for the one ahead of it. A second
  discovery from the same address waits for the first, up to
  `UPSTREAM_BUDGET_WAIT_S`, and then gets the bucket's own `429`; another
  address's discovery is never behind it. The web app sends at most one discovery per
  Analyze, so a person never has two. A cancelled Analyze leaves its request
  running on the pod, which is why the second one waits rather than being
  refused outright. The two analyze routes run the same discovery and take the
  same slot, so one address has one discovery in flight across all three
  routes ([#660](https://github.com/zimmertr/bluebird/issues/660)). On every
  route the slot covers discovery and the custom list's lookup and nothing
  else: the analyze routes let it go before the forecasts, because a keyed
  analysis spends the caller's own Open-Meteo quota, and holding it longer
  would make one address's analyses queue for no saving to the pod, and a
  destinations request that asks Overpass nothing (`elevation_lookup: false`
  and no polygon, which is what the web app's analysis of a list without a
  polygon sends since
  [#673](https://github.com/zimmertr/bluebird/issues/673)) takes no slot at
  all, so it is answered at once while that address's own
  elevation lookup waits on a busy map server. A wait that runs out is the same `429` on
  `POST /api/analyze`; the stream is already open by then, so it ends with an
  `error` event carrying the same sentence and `rate_limited` code.

The analyze bucket meters a route the internet reaches only with a key. The
Istio VirtualService publishes the API by allowlist
(`ingress.publicApiPrefixes` in the chart, #240): only the endpoints the web
app itself calls, plus `/api/version` for checking which build answers, are
forwarded (`/api/destinations`, `/api/capabilities`, `/api/version`,
`/api/geocode`, `/api/wildfires`, `/api/smoke`, `/api/closures`, `/api/config`, and
`/api/fire-activity` and `/api/avalanche` once the chart lists them, #799 and #1062), and every
other path under `/api/` answers the app's own JSON `404` at the edge. The gateway matches
those prefixes as literal text and does not decode `%2F`, while the pod does, so
on their own they let `/api%2Fanalyze` through to the analyze route without a key.
The chart's `-api-internal` route therefore also matches `/api%2F` in either case,
and the pod answers the same `404` to any path whose slash is written as `%2F`
(#620). The analyze routes are a second, narrower rule
(`ingress.keyedApiPrefixes`, #317): the gateway forwards them when the request
carries an `X-Open-Meteo-Key` header, and answers the same `404` when it does
not. The header is what makes the request affordable, because a keyed batch
goes to Open-Meteo's customer host and spends the key's quota rather than the
pod's shared one, and one analyze request can spend more than a thousand
weighted calls. The gateway checks only that the header is non-empty; whether
the key works is Open-Meteo's answer, which the pod returns as a `401`.

In-cluster callers bypass the gateway, so development against the Service
still reaches the unkeyed path and still lands in this bucket. So does a
self-hosted instance. The Argo Rollouts release probe bypasses the gateway too,
but since #787 it asks `POST /api/destinations` for discovery and calls no
analyze route. The allowlist has an off
switch, `ingress.publishFullApi`, which publishes the whole `/api` surface; PR
preview environments set it, so a preview's analyze routes need no key.

The pod has one other inbound surface, and it is deliberately outside all of
this: the Prometheus registry is served on its own port (`METRICS_PORT`, 9464)
from the lifespan, never as a route on 8000. The chart keeps that port off the
Service, so the gateway cannot reach it, and scrapes it in-cluster through a
PodMonitor. That placement is why the `/api` rules above, the literal
prefixes and the encoded-slash match together, are all the gateway needs: port
8000 serves nothing else that is not meant to be public.

**Pod-wide upstream budgets** capping what all concurrent requests may have
in flight against each provider. Saturation queues up to
`UPSTREAM_BUDGET_WAIT_S` (30s), then sheds: `503` + `Retry-After` (the SSE
stream reports it as an `error` event; best-effort AQI just degrades to
null). A `500` is never the answer to load.

### Client identity

Rate limiting keys on, in order: `CF-Connecting-IP` (Cloudflare overwrites
it, so proxied traffic can't rotate it), else the **rightmost**
`X-Forwarded-For` hop (each proxy appends to the right, so that's the peer
our edge actually saw; the leftmost hop is client-typed and rotating it must
not mint fresh buckets), else the socket peer. That address is then counted by its network rather
than as text: an IPv6 address is keyed on its /64, an IPv4 address written in
IPv6's mapped form on its IPv4 address, and every spelling of one address is
one key ([#627](https://github.com/zimmertr/bluebird/issues/627), record
[0103](architectural-decision-records/0103-ipv6-by-64-and-one-discovery-per-address.md)). The zone
serves IPv6, so an IPv6 visitor's whole address reaches the pod, and every
IPv6 client holds at least a /64 it can pick addresses from at will: a key per
address handed it a fresh, full bucket per request. A /64 groups a household,
which is how one IPv4 address behind its router is already counted. The
access log prints the whole address; a throttle line prints the address and
the key it was counted under, which is what ties the two together.

`CF-Connecting-IP` is trustworthy because the Cloudflare Tunnel
([#148](https://github.com/zimmertr/bluebird/issues/148)) is the only inbound
path from the internet: the origin holds no open port, so a request from
outside cannot reach a pod without passing Cloudflare, and Cloudflare
overwrites the header. Before the tunnel,
an inbound port-forward left a direct-to-origin path where a caller could
forge the header and defeat the per-client buckets
([#200](https://github.com/zimmertr/bluebird/issues/200)); the pod-wide
upstream budgets were the backstop then, and remain one now, because they do
not care who you claim to be. A caller already inside the cluster mesh can
still set the header, which is why the buckets are one layer of several, not
the whole defense.

The home network is the other path that never passes Cloudflare. The shared
Istio gateway is also a LAN address, and it serves the public
`bluebirdforecast.com` host there as well as the internal `*.sol.milkyway`
name, because the tunnel forwards to that same gateway. So a device on the home
network that sends its request straight to the gateway skips the tunnel, and
without the gateway rule below could set `CF-Connecting-IP` to any address it
likes and be counted against that address. Inside the cluster the reach is
wider than the mesh: no `PeerAuthentication` exists, so mutual TLS is permissive and a pod
outside the mesh reaches a bluebird pod's port directly, and the cluster runs
unrelated sites, so a compromise of any of them inherits that reach. A
`NetworkPolicy` closes neither today, because the cluster's CNI enforces none
([Kubernetes-Manifests#1310](https://github.com/zimmertr/Kubernetes-Manifests/issues/1310)).
The gateway now removes `CF-Connecting-IP` from every request whose peer is not
a cloudflared pod
([bluebird-helm#331](https://github.com/zimmertr/bluebird-helm/pull/331),
`ingress.tunnel.peerRegex`), so a device on the home network that sends its
request straight to the gateway is counted under the address the gateway saw,
not the one it claims
([#631](https://github.com/zimmertr/bluebird/issues/631)). Only a caller
inside the cluster, or a LAN device routed into the pod network itself, can
still set the header, and the pod-wide upstream budgets bound that path as
before.

## Request logs and how long they last

The access log above is where the pod writes a client address, and the
geocode route adds the place names it proxies; the database keeps its own
short-lived copies of both, covered at the end of this section. The privacy page promises those
lines are "deleted when the server is next updated, typically within days"
([#612](https://github.com/zimmertr/bluebird/issues/612)). Measured
2026-10-02, read-only:

- **Where they live.** Only in each container's log file on the node it runs
  on, under `/var/log/pods/`. Nothing ships them anywhere: no collector
  (Loki, Promtail, Fluent Bit, Vector, Alloy, an OpenTelemetry collector) runs
  in the cluster or is declared in `Kubernetes-Manifests` (the
  `observability/` tree holds kube-prometheus-stack and metrics-server, which
  scrape metrics, not logs), and Istio's access log is off (no
  `accessLogFile` in the mesh config, no `Telemetry` resource), so the sidecar
  writes nothing per request.
- **The size cap.** The kubelet keeps `containerLogMaxSize: 10Mi` and
  `containerLogMaxFiles: 5` (read from `/configz` on `k8s-node-1` and
  `k8s-node-3`), at most 50 MiB per container. These are the kubelet's
  defaults: the Talos machine config (`zimmertr/Bootstrap-Kubernetes-With-Talos`)
  sets neither.
- **The volume.** One production pod wrote 3,846 bytes to disk in its first 51
  minutes (26 lines over 16 API requests), about 4.6 KB an hour. At that rate a
  10 MiB file takes about 96 days to fill. The busiest pod-hour in Prometheus's
  last 30 days served 40 API requests; even if each wrote as much as a server
  analysis does (about 1.5 KB on disk, the heaviest request the pod logs), a
  10 MiB file would take a week of that hour held without a break, and all
  five files over a month. The size cap therefore never decides how long a line
  lasts.
- **What does.** A pod's log directory is deleted with the pod, and every
  release replaces every pod. `/var/log/pods/` on all three workers held only
  the current pods' directories, and the pod measured above was replaced by a
  release minutes later, its directory gone with it. The releases list has 349
  releases from 2026-07-02 to 2026-10-02. Over the last 90 days the median gap
  between two was about 20 minutes, 90% of gaps were under 9 hours, and the
  longest was 11 days (2026-08-23 to 2026-09-03); over the last 30 days the
  longest was 8.7 days. An autoscaler scale-down or a reschedule ends a pod
  sooner.

So "typically within days" holds today, and the privacy sentence names the
mechanism that makes it true: pod replacement at a release clears the logs, not
rotation. Nothing bounds it in time: with no release for a quarter, a pod's
oldest lines would still be on disk at the end of it, and the sentence would
need revisiting. It was "discarded by routine log rotation" until this
measurement showed rotation never fires at this volume.

**Cloudflare** keeps its own record of every proxied request, outside this
cluster. The zone is on the **Free** plan (read from the Cloudflare API on
2026-10-02). Cloudflare's documentation says Logpull, the API that hands a
zone owner raw request logs, is Enterprise only and retains nothing until it is
enabled; Instant Logs is Business and up; Logpush is listed for every plan but
only sends logs from the moment a job exists, and nothing in these repos
creates one. What Cloudflare keeps for itself is not stated as a period: its
[privacy policy](https://www.cloudflare.com/privacypolicy/) keeps personal
information as long as its business purposes need. **Not verified for this
zone:** the API token used here cannot list Logpush jobs or read the zone's
analytics retention, so whether a job exists and how far back the dashboard's
analytics reach are open.

**The database** keeps two more traces of a visitor while it is up (#760),
and the privacy page promises when each goes. A per-address bucket is a row
keyed by the address it counts (an IPv6 address by its /64), written each time
a request spends from it. The sweep deletes a bucket 45 minutes after the last
request it let through, and runs every nine minutes, so the row is gone within
the hour the page promises. A place search is a row keyed by the words
searched, holding Nominatim's answer and nothing about who asked, kept ten
minutes and deleted by the same sweep, so within the page's 20 minutes. A
sweep can start up to a refresh tick late, and both sums leave room for it;
`frontend/src/legal.test.ts` holds them to the page's words. Both tables are
unlogged, so neither row is written to the database's write-ahead log. A
read-only preview writes neither, keeping its counts in its own memory.

## Security response headers

Every response the pod sends carries the set below, added by
`backend/app/security_headers.py` outside every route, so a route, a static
file, a `404` and a `500` are all covered (the cache-header middleware sits
beside it, and the order between the two carries nothing)
([#132](https://github.com/zimmertr/bluebird/issues/132)). The `500` needs
help to get there. Starlette writes the answer to an exception nothing caught
from its outermost layer, outside every middleware the app adds, so that
answer used to leave with none of these headers, no CORS header and no
access-log line. The innermost layer in `backend/app/main.py` now answers it
first, as the API's `internal` error with the failure's own text kept in the
log, and it leaves through every layer like any other error
([#631](https://github.com/zimmertr/bluebird/issues/631), record
[0107](architectural-decision-records/0107-unhandled-exception-answered-innermost.md)). The one
answer still outside them is a failure inside one of those layers itself,
which Starlette answers with a plain-text `500` and no headers. The app owns them
rather than the mesh because the interesting one is a list of the hosts the
browser bundle fetches, and that list changes when a frontend overlay changes.
Edge-owned headers would drift away from the code that defines them.

One response never reaches the pod: the gateway's own `404` for an `/api` path
the chart does not publish, and for an analyze request without its key (above).
The chart sends a copy of the app's `404` body on it, naming the path as
`this path`. Nothing compares the copy with the app's since 2026-11-13: a
drift changes only the body a client gets for a path that has no endpoint
(record [0299](architectural-decision-records/0299-the-gateways-404-is-not-compared-with-the-apps.md)).

A CORS preflight for the keyed analyze routes passes the gateway without the
key, because a preflight cannot carry it: it names the headers the real request
will send in `Access-Control-Request-Headers` and sends none of them. The chart
forwards `OPTIONS` on the keyed prefixes when it carries an `Origin` and an
`Access-Control-Request-Method`, and the pod's CORS middleware answers it before
any route runs, echoing the requested headers and listing `POST` among the
methods. A keyless `POST` still gets the gateway's `404`.

| Header | Value | Why |
| --- | --- | --- |
| `X-Content-Type-Options` | `nosniff` | The static mount serves user-visible files by extension. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | The full URL to this origin, the bare origin to anybody else. A shared link carries the analysis in its query string. |
| `Permissions-Policy` | `geolocation=(self), camera=(), microphone=(), payment=()` | Geolocation is the one capability the app uses, for MapLibre's geolocate control. The rest are named rather than left to the default, so switching one on is a deliberate edit. |
| `Content-Security-Policy` | see below | |
| `Access-Control-Allow-Origin` | `*`, only on a request that carries `Origin` | Any page may call the API from a browser; methods and headers are open the same way. Starlette's `CORSMiddleware` (`backend/app/main.py`) adds it, and it adds nothing to a request without an `Origin`, so the app's own same-origin calls carry none. The two analyze routes still need `X-Open-Meteo-Key` at the edge, so a keyless cross-origin `POST` gets the gateway's `404`, which carries this header on every answer because it is a fixed copy. `Retry-After` is the one header exposed to a cross-origin reader, so a throttled caller can see how long to back off. |

**The app sends no `Strict-Transport-Security` header, on purpose. The
Cloudflare zone sends it.** Since 2026-10-01 the zone has two settings on:

- **Always Use HTTPS.** A plain `http://` request to either hostname gets a
  `301` to the same path on `https://` from the edge, and never reaches the
  tunnel. The chart's `ingress.httpsRedirect` cannot do this job: it is set on
  the gateway's port 80 server, and cloudflared dials the gateway on 443.
- **HSTS**, with `max-age=15552000` (180 days), no `includeSubDomains` and no
  `preload`.

Measured on 2026-10-01: `curl -sI http://bluebirdforecast.com/` answered
`301 Moved Permanently` with `Location: https://bluebirdforecast.com/`, and
`curl -sI https://bluebirdforecast.com/` carried
`strict-transport-security: max-age=15552000`; `www.bluebirdforecast.com`
answered the same way. Both are zone settings in the Cloudflare dashboard and
live in no repository, one of the cases
[#314](https://github.com/zimmertr/bluebird/issues/314) tracks
([#572](https://github.com/zimmertr/bluebird/issues/572)).

A browser cannot be told to forget a `max-age` it has already read. That is why
the value is six months and not the two years a preload list asks for, why no
subdomain is covered, and why the pod is not a second voice on the same claim:
a second source makes a wrong value harder to withdraw. Decision record
[0084](architectural-decision-records/0084-hsts-at-the-edge-six-months.md) has the reasoning. A
self-hosted instance that terminates its own TLS sets the header at whatever
terminates it, for the same reason. The zone's TLS floor, DNS records and WAF
state sit beside these settings, and are recorded under "Zone TLS, DNS and
WAF" below.

The policy for the app:

```
default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none';
form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
style-src-elem 'self'; style-src-attr 'unsafe-inline';
img-src 'self' data: blob: https://tiles.openfreemap.org https://mesonet.agron.iastate.edu
  https://mapservices.weather.noaa.gov https://tiles.mapterhorn.com https://basemap.nationalmap.gov
  https://tiles.maps.eox.at;
connect-src 'self' data: https://api.open-meteo.com https://air-quality-api.open-meteo.com
  https://archive-api.open-meteo.com https://tiles.openfreemap.org https://mesonet.agron.iastate.edu
  https://mapservices.weather.noaa.gov https://tiles.mapterhorn.com https://basemap.nationalmap.gov
  https://tiles.maps.eox.at;
worker-src 'self' blob:; child-src 'self' blob:
```

Five points in it are measurements rather than habits.

- **`connect-src` is the browser's third-party surface, and nothing else.**
  The nine origins are the ones in the "Outbound" table marked **browser**:
  Open-Meteo's three services (forecast, air quality, and the archive that
  answers the calendar's older windows), the basemap, the radar frames,
  NOAA's snow analysis, its renders and the point a click on it asks about,
  and the three ground layer hosts: Mapterhorn's elevation tiles and the two
  imagery services, USGS and EOX (#799). Overpass, Nominatim, NIFC, NASA
  FIRMS's fire detection files, the Forest Service's closure layers, avalanche.org and NOAA's
  HMS smoke files are absent because the pod fetches those, so for them the browser talks
  to this origin only. NOAA appears on both sides for that reason: the smoke
  files are the pod's fetch and the snow images are the browser's. The one origin covers every
  basemap request, checked against the served style document rather than
  assumed: the style JSON, its TileJSON, the vector tiles, the glyphs and the
  sprites all resolve to `tiles.openfreemap.org`.
- **`data:` in `connect-src` is the forecast grid.** MapLibre loads an image
  source by *fetching* its URL, and that overlay's raster is a canvas
  `data:` URL, so a strict `connect-src` blanks the layer. `blob:` in the
  worker directives is MapLibre's own worker, which it builds from a Blob.
- **`'unsafe-inline'` in `style-src` covers inline style attributes, not a
  `<style>` block.** It was set for the map's popups while they were HTML
  strings carrying `style` attributes. They are React since #1067, and React
  sets a style through script, which this directive does not govern, so the
  popups no longer need it. Whether MapLibre or another library still writes a
  `style` attribute has not been measured, so the allowance stays until it is.
  `style-src-attr` would carry it alone, but an engine that does not know that
  directive falls back to `style-src`. The script side stays strict,
  which is where the XSS boundary sits: the built pages carry no inline
  `<script>` at all, checked on the build output.
- **`style-src-elem` and `style-src-attr` narrow that on every engine that
  knows them** (#621): style attributes stay allowed, and an inline `<style>`
  element does not, while stylesheets still load from this origin. Nothing in
  the app or its bundle writes a `<style>` element, which the browser suite
  confirms: every test there fails on anything the served policy refused. The
  difference is reach. MapLibre positions a popup with a CSS transform, which
  makes the card the containing block for anything inside it, so a style
  attribute in a popup stays inside the card, where an element would restyle the
  whole page. `style-src` stays as it was, as the fallback for an engine that
  does not know the split.
- **`/docs` is the one path with its own policy**, and it is narrower
  everywhere except two directives: no third-party origin reaches `img-src` or
  `connect-src`, the page starts no worker, Swagger UI's inline init
  script is allowed by its SHA-256 hash, and the split style directives above
  are not sent, since that page is a third-party bundle that writes no markup
  from a link. The hash is taken from the rendered
  page rather than pinned, so a FastAPI upgrade that rewrites that script
  cannot silently blank the page. A source checkout has no vendored assets and
  falls back to a CDN for them, and the policy follows that fallback rather
  than leaving the fallback broken.

`backend/tests/test_security_headers.py` is what keeps the allowlist honest.
It reads `frontend/src` as text and fails on any host there that is neither in
`connect-src` nor in its list of link-only hosts, in both directions, so a new
overlay's host is a decision somebody has to make rather than one that happens
by omission. That check needs both trees, so it runs in CI and in any local run
that mounts the repository rather than `backend/` alone.

## Zone TLS, DNS and WAF

Everything in this section is a setting or record on the Cloudflare zone
`bluebirdforecast.com`, read and set through the Cloudflare API on 2026-10-06
([#636](https://github.com/zimmertr/bluebird/issues/636)). Like HSTS above, it
lives in no repository until
[#314](https://github.com/zimmertr/bluebird/issues/314) puts the zone in code,
so a change in the dashboard changes this table in the same breath.

| Setting | Value | Why |
| --- | --- | --- |
| Minimum TLS version | `1.2` (was `1.0` until 2026-10-06) | No current browser offers TLS 1.0 or 1.1, so the floor costs no visitor anything and drops the legacy protocols and their cipher suites. Cipher list is Cloudflare's default. |
| TLS 1.3 | on | |
| SSL/TLS mode | `full`, deliberately not `strict` | The mode governs how the edge checks an origin it reaches by address, and the zone has none: its only proxied records are the two CNAMEs to the tunnel. cloudflared verifies the gateway's Let's Encrypt certificate itself, sending each hostname as SNI (`origin_server_name` in the tunnel's ingress rules, `terraform/cloudflare/main.tf` in `Kubernetes-Manifests`). Switch to Full (strict) if a record that points at an address is ever added. |
| IPv6 | on, with Pseudo IPv4 off | The edge answers AAAA for both hostnames, so an IPv6 visitor's own address reaches the pod in `CF-Connecting-IP`. "Client identity" above is how the app keys those. |
| CAA | `issue` and `issuewild` for `letsencrypt.org`, `pki.goog; cansignhttpexchanges=yes`, `ssl.com` and `sectigo.com`; no `iodef` | Let's Encrypt is cert-manager's issuer for the gateway's certificate (DNS-01). The other three are the authorities Cloudflare's documentation names for Universal SSL and its backup certificates; the edge certificate served on 2026-10-06 is Google Trust Services'. Once any CAA record exists, Cloudflare also answers `comodoca.com` and `digicert.com` for the apex itself, so `dig CAA` shows six authorities while the API lists four. |
| Mail | Cloudflare Email Routing: three `route*.mx.cloudflare.net` MX records, SPF `v=spf1 include:_spf.mx.cloudflare.net ~all`, DKIM selector `cf2024-1` | The domain receives mail through Email Routing, so the MX and SPF records stay as Email Routing set them. |
| DMARC | `_dmarc` TXT `v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s`, no report address | Nothing sends mail as the domain (Email Routing only forwards, and forwarded mail keeps its own `From`), so a message claiming to be from it is forged and is refused outright (maintainer, 2026-10-07). Before anything ever sends as `@bluebirdforecast.com`, that sender needs SPF and DKIM here first, or its mail is refused too. |
| DNSSEC | on since 2026-10-06, ECDSA P-256 (algorithm 13), key tag `2371` | The domain is registered with Cloudflare Registrar, which publishes the DS record at `.com` itself. |
| WAF | the Cloudflare Managed Free Ruleset (31 rules, all Block), no custom rule; the one zone rule is the rate rule above | The free managed ruleset is always active on the plan and is deployed by Cloudflare rather than by a zone entrypoint, which is why `http_request_firewall_managed` is empty through the API while the dashboard (Security, Settings, Cloudflare managed ruleset) shows it on; read there 2026-10-06. Its rules cover Log4j, Shellshock and a set of WordPress exploits, none of which this stack runs. |
| Home network | no port forward reaches the gateway | OPNsense has no NAT rule targeting the gateway's LAN address (read 2026-10-06), so the tunnel is the only path in from the internet, as "Client identity" above assumes. |

## Cache headers

Every response the pod sends also carries a `Cache-Control`, added by
`backend/app/cache_headers.py`
([#354](https://github.com/zimmertr/bluebird/issues/354)). The app owns this
header for the reason it owns the security headers above: the rule follows the
layout of the build output, and only the code that defines that layout can
follow it. An edge rule would hold in production alone, and a PR preview or a
self-hosted instance would keep the defect.

| Path | Value | Why |
| --- | --- | --- |
| Everything outside `/assets/`: the document, the legal pages, `/docs`, `swagger-ui/`, the icons, `/api/*`, and errors | `no-cache` | Always revalidate. The document names the hashed chunks, so a stale one asks for files the new image does not hold. Starlette answers `If-None-Match` and `If-Modified-Since` with a `304` and no body, so the cost is one small round trip per page load. The unhashed files change with a version bump and need the same rule. |
| A response under `/assets/` with a status below 400 | `public, max-age=31536000, immutable` | The file name carries the content hash, so the URL never changes meaning. |
| An error under `/assets/` | `no-cache` | A cached `404` for a year outlasts the release that would have corrected it. |
| `GET /api/capabilities` | `public, max-age=60` | Every visitor fetches it once on load, and it answers the same bytes to all of them until a deploy changes a constant ([#337](https://github.com/zimmertr/bluebird/issues/337)). Staleness costs nothing: the numbers only bound what a client offers, the server enforces the real ones on every request, and a client that cannot fetch it at all falls back to compiled constants ([#152](https://github.com/zimmertr/bluebird/issues/152)). The browser gives each ask 5 seconds and asks twice before it falls back, so a hung pod holds a shared link for 10 seconds at most. |

`no-cache` fixes the next page load and nothing before it. A tab that loaded
the old document still asks for the old chunk names when it first reaches a
lazy surface (the chart, the tour, or the tour's demonstration report), and
the new image answers `404`. `frontend/src/staleChunk.ts` listens for the
event Vite raises on that failure and reloads the page once, so the tab picks
up the new document; the URL carries the inputs, so the reload loses only what
the URL does not. A session reloads at most once per build, so a build whose
own chunk is missing falls through to the error screen rather than reloading
forever. Record: [0087](architectural-decision-records/0087-stale-tab-reloads-once.md)

The middleware sets the header only where the response has none, so a route
keeps a value of its own. `GET /api/capabilities` is the one route that takes
that up. `GET /api/version` deliberately does not: the SPA never calls it, so
there is no round trip to save, and its one reader is a person asking which
build is live right now.

The edge is what made the defect visible, and it then took a zone change to let
the header reach a browser. Cloudflare's Browser Cache TTL is a floor, not a
fallback: the zone held 4 hours, and any shorter freshness the origin sent was
replaced on the cacheable extensions. `no-cache` is shorter, so `/favicon-32.png`,
`static/swagger-ui/`, and an error under `/assets/` all arrived as
`max-age=14400`, while the hashed bundles kept their year because a year is
longer. The document and `/docs` were never affected: they answer `DYNAMIC` at
the edge, which the browser TTL does not touch. The zone is now **Respect
Existing Headers**
([#357](https://github.com/zimmertr/bluebird/issues/357)), measured on
2026-09-14, so the table above holds end to end. That setting lives in the
Cloudflare dashboard and in no repository today, which is one of the cases
[#314](https://github.com/zimmertr/bluebird/issues/314) tracks.

Cloudflare also strips the `ETag` from HTML, so the document's revalidation
rides on `Last-Modified`, which survives. A response with a `Last-Modified` and no
freshness of its own is one a browser may reuse without asking (RFC 9111
§4.2.2, heuristic freshness). On 2026-09-14 a returning browser ran the
superseded bundle for exactly that reason while `/api/version` reported the new
release.

## Outbound: what calls what

| Provider | Called by | From | Policy | Governor |
| --- | --- | --- | --- | --- |
| [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) (`overpass-api.de`, `maps.mail.ru`) | backend (`services/osm/`), only while the places table cannot answer: no database, a first fill not finished, or a search the database dropped (#760). Then 1 query per discovery/analysis plus 1 to resolve a custom list's coordinates (batched, so one query covers a whole 100-row paste), on 2 mirrors. With the table, the daily update (`services/places/update.py`) sends at most 1 query an hour, naming by id every shape a day file could not place (up to 2,000; 1,147 that could have moved on day 5149, 2026-10-17), and a second only for an area made only of other areas. `POST /api/destinations` asks both mirrors at once inside its 20 s deadline and cancels the slower one when the first answers, holding a mirror that failed in the last 2 minutes back until the other has failed too, and each query asks the server for no more than the time left. That spends a slot at each operator per search where failover spent the second only when the first failed, and a cancelled query keeps the loser's server busy until its own timeout; it is accepted because Overpass is only the fallback for a search the table could not answer. The analyze routes' discovery fails over, giving each mirror its 25 s; the coordinate lookup splits its 24 s deadline, or what is left of the route's, evenly across the mirrors, so it asks the second one inside that deadline and each attempt asks the server for no more than its own share | cluster egress IP | ~2 slots per IP **per mirror operator** (overpass-api.de documents 2) | `UPSTREAM_CONCURRENCY_OVERPASS=2` per pod **per mirror**: one budget per endpoint, slot held only while that mirror's request is in flight, released before failover |
| [Open-Meteo forecast](https://open-meteo.com) | **browser** (`openMeteo.ts`) for the web app; backend (`weather.py`) only for unkeyed API callers | each visitor's own IP; cluster egress IP for the server path | **weighted calls** per IP: 600/min, 5,000/hr, 10,000/day (see accounting below), non-commercial; and at most 5 requests open per IP on each host, the sixth refused with a 429 `Too many concurrent requests` (measured 2026-10-21) | browser: a pacer that spends at most ~550 weighted calls in any 60 seconds on the visitor's own quota, at most 4 requests open on each host in one pool that the weather, cloud, forecast grid and model comparison fetches share, a 15-min per-location result cache, one automatic minutely-429 resume, one more ask a second after a `Too many concurrent requests` refusal, a weather or cloud batch that times out (12 s), finds no host or meets a 5xx asked again at once and then of the next published source (`open_meteo_sources` on `/api/capabilities`, the deployment's mirrors before these hosts), a second copy of a request still out after the host's measured 95th percentile (at most four a run, on the fifth slot the host admits, never queued behind the pacer), and once every source has failed one 30 s window per run with waits of 5, 10 and 15 s, counted down as `Open-Meteo is unavailable, retrying in Ns`, before the analysis fails (record [0345](architectural-decision-records/0345-weather-sources-hedged-under-one-run-window.md), superseding [0296](architectural-decision-records/0296-outlast-a-stuck-open-meteo-host.md)), and abort-on-first-failure so nothing spends after the outcome is decided. Before any of that, an analysis whose weighted cost on any one host is past the published hourly figure (`limits.open_meteo_hourly_calls`), priced per host like the minute bucket (the weather, the cloud column and every compared model on this host or the archive's, air quality on its own), is held at the Analyze button when its count is known and refused after discovery when it is not, so it never spends the hour and then fails on the hourly 429 (#803). Server path: `UPSTREAM_WEIGHT_PER_MINUTE_WEATHER=550`, held the same way to any 60 seconds, in one window for the whole deployment while the database holds it (#760). Without it each pod gets the full safe rate, not a per-replica share, because one analysis runs end to end on one pod and must cover its whole fan-out, so the cluster can exceed 550/min when several pods fetch at once; accepted, since this path is the exception and the per-minute pacer never bounded the hourly or daily quotas anyway + in-flight cap 4 per pod, shared by the weather and cloud batches, so one pod stays under the host's 5 + the same one-second resume after a concurrency refusal + the same cache |
| [Open-Meteo air quality](https://open-meteo.com/en/docs/air-quality-api) | same split, best-effort on both paths. The **browser** fetches AQI for the whole field alongside the weather, because air quality is metered as its own per-visitor quota (measured 2026-10-21) and an AQI ranking must be a live knob; the **server** path fetches it lazily, for the displayed rows only, unless the ranking key or a bound is an AQI metric | same split | same accounting, metered separately (measured 2026-10-21), and its own 5 open requests per IP | browser and server: same pacing shape (`UPSTREAM_WEIGHT_PER_MINUTE_AQI=550`, shared the same way, and undivided per pod without the database for the same reason), and the same 4 open requests, in a pool apart from the weather host's. Failures degrade to null. A concurrency refusal is asked once more a second later, and any other 429, or a second concurrency refusal, short-circuits the remaining AQI batches |
| [Open-Meteo archive](https://open-meteo.com/en/docs/historical-weather-api) (`archive-api.open-meteo.com`, and `customer-archive-api` for a keyed caller) | the same two callers as the row above, for a window older than `limits.past_data_days` (issue #123). A window that crosses that boundary is fetched from both, one request per endpoint per batch, so it costs two calls where an ordinary window costs one | same split | same weighted accounting, and the same quota the forecast endpoint spends | identical to the row above: the same pacer, the same in-flight cap (in the browser a pool of its own, because the archive host counts its open requests apart), and the same 15-min per-location cache, which keys on WHICH endpoint answered so the two cannot serve each other's rows |
| [Open-Meteo forecast, customer host](https://open-meteo.com) (`customer-api.open-meteo.com`) | backend (`weather.py`) for an API caller that sent `X-Open-Meteo-Key`, same batching and cache as the free host | cluster egress IP, but the quota owner is the **caller** | the key's own plan, whatever the caller bought | no weighted pacer, because the pod's budget meters the pod's quota and this spends the caller's. The in-flight cap of 4 and the per-client analyze bucket still apply, and so does the 15-min per-location cache, which is shared with the free-tier path |
| [Open-Meteo air quality, customer host](https://open-meteo.com/en/docs/air-quality-api) (`customer-air-quality-api.open-meteo.com`) | same, from `air_quality.py` | cluster egress IP, quota owner the **caller** | the key's own plan, metered separately from forecast | same as the row above; a refused key is the one AQI failure that does not degrade to null |
| [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) (`nominatim.openstreetmap.org`) | backend (`geocode.py`) proxying the search box | cluster egress IP | absolute ~1 req/s per service, real User-Agent required | `NOMINATIM_MIN_INTERVAL_MS=1200` spacing in one gate for the whole deployment while the database holds it, 50 a minute whatever the replica count, and `NOMINATIM_POD_MIN_INTERVAL_MS=10000` per pod when it does not, one a second at ten replicas (#760; the previous 3.5 s per pod went over the policy once the autoscaler passed 3) + a 10-min cache per query and limit, shared by every pod while the database is up, which the policy asks for and which answers a repeat before the gate + after a failed or refused search, nothing from that pod for a minute, doubling to an hour, or for Nominatim's `Retry-After` when longer, each search meanwhile answered with the failure's 502 (record [0301](architectural-decision-records/0301-a-failing-upstream-is-asked-less-and-less-often.md)) + per-client geocode bucket |
| [NIFC WFIGS](https://data-nifc.opendata.arcgis.com) (`services3.arcgis.com`; wildfire overlay and proximity warnings) | backend (`nifc.py`), 2 queries per refresh (full-resolution and simplified copies of the whole country): with the database, by one pod for every pod on a timer (below); without it, by each pod on demand and never when idle | cluster egress IP | per-minute request-unit quota belonging to **NIFC's** ArcGIS organization, shared with every other consumer of the public dataset | `WILDFIRE_CACHE_TTL_S=600`, for the deployment with the database and per pod without, one refresh at a time, refreshed behind the request rather than in front of it, last good snapshot served on failure for up to 24 hours, a deadline on the whole refresh (60 s on a pod's own, 120 s on the shared one, which nobody waits on), and `WILDFIRE_RETRY_AFTER_FAILURE_S=60` before a failed per-pod refresh is retried, doubling with each failure in a row to an hour, where the shared one backs off from a minute to an hour; either waits out a `Retry-After` the upstream sent when it is longer (record [0301](architectural-decision-records/0301-a-failing-upstream-is-asked-less-and-less-often.md)) + per-client wildfires bucket |
| [US Forest Service Regions 3, 4 and 6](https://www.fs.usda.gov/) (`services1.arcgis.com`; the two closure layers) | backend (`usfs_closures.py`), three feeds and 11 queries per refresh: Region 6's 5 (the closed sites once, and the closed trails and roads and the closed areas each at full resolution and simplified), and 3 for each of Regions 3 and 4 (every live order's attributes, then the geometry of the orders that close an area to entry, once per fidelity; none when no order passes), on demand and never when idle. Region 6's trail lines page, so today the 11 queries are 13 requests (1,536 lines at 1,000 a page, measured 2026-09-30). With the database, one pod refreshes for every pod on a timer instead (below) | cluster egress IP | per-minute request-unit quota belonging to the Forest Service's ArcGIS organization, shared with every other consumer of its public layers | `CLOSURE_CACHE_TTL_S=1800`, shared or per pod as for wildfires, one refresh at a time, refreshed behind the request, last good snapshot served on failure for up to 24 hours, the wildfire row's deadlines and backoff, `CLOSURE_RETRY_AFTER_FAILURE_S=60` before a failed per-pod refresh is retried, doubling as for wildfires + per-client closures bucket |
| [NASA FIRMS](https://earthdata.nasa.gov/firms) (`firms.modaps.eosdis.nasa.gov`; fire activity layer) | backend (`fire_activity.py`), 3 files per refresh, the Global 48-hour CSVs for NOAA-20, NOAA-21 and MODIS (13.3, 12.5 and 1.8 MB on 2026-10-27, about 2.5 s each), on demand and never when idle, or with the database by one pod for every pod on a timer (above). The browser never asks: the files carry no CORS header, so no CSP entry is needed | cluster egress IP | none published; keyless public files, rewritten every 60 minutes | a refresh every 60 minutes and never sooner, the files' own cadence, so no knob; one refresh at a time, refreshed behind the request, last good snapshot served on failure for up to 24 hours, the wildfire row's deadlines and backoff, 60 s before a failed per-pod refresh is retried, doubling as for wildfires + per-client fire activity bucket |
| [NOAA HMS](https://www.ospo.noaa.gov/Products/land/hms.html) (`satepsanone.nesdis.noaa.gov`; smoke overlay) | backend (`hms.py`), 1 file per refresh (the whole day's national analysis), on demand and never when idle, or with the database by one pod for every pod on a timer (below) | cluster egress IP | none published; a static file server with no quota to exhaust | `SMOKE_CACHE_TTL_S=1800`, shared or per pod as for wildfires, one refresh at a time, refreshed behind the request, last good snapshot served on failure for up to 24 hours, the wildfire row's deadlines and backoff, `SMOKE_RETRY_AFTER_FAILURE_S=60` before a failed per-pod refresh is retried, doubling as for wildfires + per-client smoke bucket |
| [avalanche.org](https://avalanche.org) (`api.avalanche.org`; avalanche danger layer and column) | backend (`avalanche.py`), 1 request per refresh (every zone in the country), on demand and never when idle, or with the database by one pod for every pod on a timer (below) | cluster egress IP | none published; keyless | `AVALANCHE_CACHE_TTL_S=1800`, shared or per pod as for wildfires, one refresh at a time, refreshed behind the request, last good snapshot served on failure for up to 24 hours, the wildfire row's deadlines and backoff, `AVALANCHE_RETRY_AFTER_FAILURE_S=60` before a failed per-pod refresh is retried, doubling as for wildfires + per-client avalanche bucket |
| [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/ogc/) (rain radar overlay) | **browser**, raster tiles per visible frame | visitor IP | none published; IEM asks that applications with thousands of simultaneous users self-host | off by default, one frame's tiles on toggle and the rest only as the loop reaches them, plus IEM's own `max-age=300` edge cache. The map loads its tiles through the app (`map/heldTileProtocol.ts`), which keeps a copy of each as it arrives, so a click on an echo, the pointer over one, and an open card following the player ask IEM for nothing (#737, #748) |
| [NSIDC SNODAS](https://nsidc.org/data/g02158) (`noaadata.apps.nsidc.org`; the snow depth column) | backend (`snodas.py` for today, `snow_history.py` for the year before it). The year is filled once, one pod at a time under the refresh lock: every 10 minutes it takes up to 5 days, newest month first, a `HEAD` and a `GET` each, so a fresh database downloads about 365 archives over about twelve hours, roughly 7.5 GB at about 20 MB each, and then asks one `HEAD` a run for the day not published yet. A day still 404 two days after it is recorded as missing and never asked again (#849). Today's grid is one archive a day: a check is a HEAD for today's tar and, before it lands, yesterday's, and a GET of that day's tar only when it is not the day already held, so a day costs one download and the rest of its checks are HEADs. Checked once at startup behind everything else, then at most hourly when a discovery or an analysis reads the grid, and never when idle | cluster egress IP | none published; a public file server with no key | `SNODAS_CACHE_TTL_S=3600` per pod, one refresh at a time, refreshed behind the request so no request waits for a grid, a 60 s deadline on the whole refresh, `SNODAS_RETRY_AFTER_FAILURE_S=300` before a failed refresh is retried, doubling with each failure in a row up to six hours. A history run that cannot reach NSIDC ends at the first day past the two-day grace and fails, and the refresh loop waits 10 minutes, doubling to six hours, shared by every pod. NSIDC refused the cluster's address outright on 2026-11-14, a day into the first backfill at 8 days every 5 minutes, and both retries kept knocking about 4,000 times a day until this (record [0301](architectural-decision-records/0301-a-failing-upstream-is-asked-less-and-less-often.md)). Each pod downloads its own copy, 6 to 48 MB a day, because the shared cache holds snapshots a pod loads whole and a 64 MiB array would be a new shape saving nothing (#849). The download is streamed and refused past `MAX_ARCHIVE_BYTES`, and the header and the grid inflate under `MAX_HEADER_BYTES` and `MAX_GRID_BYTES`, the grid's size checked against the header before a sample is read ([#629](https://github.com/zimmertr/bluebird/issues/629)). A refused file means no snow depth that day: every row reads null and no analysis date is named, and the day before is not served in its place (record [0104](architectural-decision-records/0104-refused-snow-file-is-no-grid.md)). An NSIDC that cannot be reached leaves the last good grid standing, dated |
| [NOAA NOHRSC](https://www.nohrsc.noaa.gov/nsa/) (`mapservices.weather.noaa.gov`; snow depth overlay) | **browser**, one server-side render per visible tile | visitor IP | none published; a public National Weather Service GIS endpoint with no key | off by default, and the service refuses caching (`max-age=0, must-revalidate`) so every pan re-renders. Bounded by a 512 px tile rather than 256, which is four times fewer renders per screen at the same ~0.46 s each; by the source's `bounds`, so nothing is requested outside the analysis extent; and by a zoom cap at the point the 1 km analysis has no more detail to give, past which MapLibre magnifies what it holds. The tiles load through the app, which keeps a copy of each, so the pointer over painted snow asks for nothing; a card opened over it, by a click on the snow or on a marker, a label or a dot standing on it, is one `identify` request of about 0.8 s, asked once more only after an ArcGIS error inside a 200 (#737, #832), plus, for the glacier check, the zoom-12 basemap tile under the card's point from `tiles.openfreemap.org`, one to four of them, kept for the next card nearby (#748) |
| [OpenStreetMap planet](https://planet.openstreetmap.org/) (`planet.openstreetmap.org/pbf/`) | the planet fill (`fill/fill.py`, a weekly CronJob), one download of the planet file (95.4 GB on 2026-10-15) and its `.md5` per fill: the first, and one per change to the rules. A run that finds the table current downloads nothing | cluster egress IP | none published; the planet is what OpenStreetMap offers bulk users in place of its API | one fill at a time (an advisory lock and `concurrencyPolicy: Forbid`), the digest checked, a dropped connection resumed where it stopped rather than started over |
| [OpenStreetMap replication](https://planet.openstreetmap.org/replication/day/) (`planet.openstreetmap.org/replication/day`) | backend (`services/places/update.py`), one pod for every pod: `state.txt` once an hour, and each new day file (about 110 MB) once. The fill reads `state.txt` once per fill | cluster egress IP | none published | one refresh an hour for the whole deployment, chosen by an advisory lock, and a shared backoff from a minute to an hour after a failure, never shorter than a `Retry-After` the server sent |
| [OpenFreeMap](https://openfreemap.org) (`tiles.openfreemap.org`; the basemap) | **browser**, through MapLibre: the style JSON, its TileJSON, the vector tiles for the view, the glyphs and the sprites, all from the one origin. The snow card's glacier check reads one to four zoom-12 tiles under a click (#748) | visitor IP | none published; keyless and free, with no registration | MapLibre's own tile cache and the browser's HTTP cache. Nothing is fetched beyond what the view needs |
| [Mapterhorn](https://mapterhorn.com) (`tiles.mapterhorn.com`; contours, shaded relief, slope angle, cloud deck and 3D terrain) | **browser**, Terrarium elevation tiles per visible tile (#799) | visitor IP | none published; keyless. Its privacy policy keeps each request's IP address, referrer and user agent for up to 30 days | the layers are off by default and fetch nothing until switched on; a card on the map reads one tile for the slope under its point |
| [USGS The National Map](https://www.usgs.gov/programs/national-geospatial-program/national-map) (`basemap.nationalmap.gov`; satellite) | **browser**, NAIP imagery tiles per visible tile over the United States, from zoom 13 to 16 and only inside a box from American Samoa to the Arctic and the Aleutians to the Virgin Islands (#799) | visitor IP | none published; keyless, and the imagery is in the public domain | off by default: nothing until the Satellite row is first switched on. MapLibre's tile cache, and the hidden layer keeps its tiles for the next switch-on. A tile outside its coverage is a 404, which MapLibre leaves empty rather than retrying |
| [EOX](https://s2maps.eu) (`tiles.maps.eox.at`; satellite) | **browser**, Sentinel-2 cloudless tiles per visible tile, under USGS's, to zoom 14 and stretched past it (#799) | visitor IP | keyless; the imagery is CC BY-NC-SA 4.0, so noncommercial use only | off by default, as for USGS. A failed tile from either host is asked again once per browser `online` event |
| Open-Meteo forecast + air quality (forecast grid overlay) | **browser** (`useForecastGrid.ts`), 1 lattice of ≤ 600 points per analysis while the layer is on, weather, the cloud column and AQI concurrently | visitor IP | same weighted accounting as the rows above, on the same per-visitor quota | off by default, and the toggle is the spend gate: nothing is fetched until it is on with an analysis held. Sequenced behind the ranked report by construction, so it can never delay a ranking; capped at 600 cells by coarsening the lattice; shares the ranked fetch's ~550 weighted/min pacer, its 4 open requests per host and its 15-min per-location cache, so a re-toggle or a second analysis over the same ground costs ~0, and a grid fetch beside an analysis waits its turn on the host rather than opening more |

Everything the browser fetches itself costs our egress IP nothing: that is
[#170](https://github.com/zimmertr/bluebird/issues/170): the web app calls
`POST /api/destinations` (one read of the places table, or one Overpass query
on a deployment without it) and attaches forecasts itself,
so a browser analysis spends the visitor's Open-Meteo quota, not ours. A
custom-CSV analysis makes that one call too, to resolve its coordinates
against OSM for the elevation a coordinate pair cannot carry
([#207](https://github.com/zimmertr/bluebird/issues/207)): cheap, cached per
coordinate set, and skipped entirely when every row already knows its
elevation, which is why a pins-only refresh still touches no server endpoint
at all (an accepted observability trade: those analyses do not appear in
server logs). The browser aggregation is pinned to the backend's by the shared
vectors in `weather_vectors.json`, and an Open-Meteo the browser cannot reach
fails the analysis rather than rerouting it through the pod's quota
([#240](https://github.com/zimmertr/bluebird/issues/240)).
Nominatim can never move client-side: its policy requires an identifying
`User-Agent`, which browsers refuse to set.

Wildfire perimeters went the other way, from the browser to the server
([#203](https://github.com/zimmertr/bluebird/issues/203)). Moving a fetch
client-side is only a win when the visitor gets their own quota, and NIFC's is
its ArcGIS organization's, shared with every other consumer of the public
dataset. Per-visitor requests were therefore not spreading load, they were
crowding one pool nobody involved could see, and losing at random. One pod-side
snapshot serves everyone, so the cost upstream is now a fixed handful of
requests per hour rather than a multiple of traffic.

With the database up (#760) that handful no longer grows with the replica
count either. Each of the five snapshots is fetched by one pod for every pod,
on its own interval, chosen by an advisory lock: wildfires every 10 minutes
at 2 queries a refresh, about 12 an hour; closures every 30 minutes at 13
requests a refresh, about 26 an hour; smoke every 30 minutes at 1 or 2
requests a refresh; avalanche danger every 30 minutes at 1 request, 2 an hour; and fire detections every 60 minutes at 3 file downloads
a refresh, about 28 MB an hour. The cadence no longer follows traffic, so an idle deployment
refreshes as often as a busy one. Every pod serves the row, and none calls the
upstream while the database answers. A new deployment answers each overlay's
`503` until its first refresh lands, which starts at the first refresh tick,
24 to 36 s after a pod starts. Avalanche danger and the fire detections are the
exceptions. While no avalanche row exists each pod makes the one request itself.
For the fire detections, while
no row exists, each pod downloads the three files itself, about 28 MB, and
holds them for an hour before it reads the row again, so a PR preview, which
reads production's row and writes none, fetches FIRMS once an hour per pod
until production has written one. Record: [0182](architectural-decision-records/0182-shared-snapshots.md),
[0246](architectural-decision-records/0246-fire-activity-from-firms-files.md)

The two overlays added in
[#121](https://github.com/zimmertr/bluebird/issues/121) split on that same
question, and land on opposite answers. **Smoke** goes through the pod: NOAA
publishes one dated file per day, so a per-visitor fetch would be thousands of
requests for one document, and the day's file does not exist before the first
analyst pass lands, which is date arithmetic nobody should do three times in
three timezones. **Radar** stays in the browser: its tiles are cached for five
minutes at IEM's own edge, a viewport is a different set of tiles for every
visitor so there is nothing shared to hold, and proxying would put a
continent's worth of raster through a pod to save nothing.

The closure layers ([#550](https://github.com/zimmertr/bluebird/issues/550),
[#551](https://github.com/zimmertr/bluebird/issues/551)) go through the pod for
the wildfire reason. The Forest Service publishes them as ArcGIS feature
services, three regions on one ArcGIS organization, so the quota belongs to
that organization and is shared with every other consumer. One pod-side
snapshot of all three regions serves both layers and every visitor.

Both Open-Meteo paths on the server share one process-wide HTTP client
(`services/http.py`), so the batches of an analysis ride a pooled keep-alive
connection instead of handshaking one apiece. Measured 2026-07-31 over a
residential link: 720 ms per request when each batch built its own client,
178 ms once the connection is warm, so roughly 540 ms of TCP and TLS setup per
batch. The saving lands once per wave of concurrent batches, not once per
batch, and is smaller from the cluster than from a home connection. It changes
nothing about what an analysis costs upstream: Open-Meteo meters locations,
not connections. The browser path never had the problem, because `fetch`
multiplexes over one HTTP/2 connection per origin already.

## Weighted-call accounting

Open-Meteo does not bill HTTP requests. Per their published accounting
(pricing page and the official multi-location post):

    weight = locations × max(1, days/14) × max(1, variables × models/10)

so a 50-location batch costs at least 50 calls, and the full 16-day window
makes it 57. The per-factor floor is inferred from observed enforcement, not
documented (issue #180 tracks the upstream confirmation); assuming it is the
conservative choice. The floor of one call a location is measured: on
2026-10-21 twelve 50-location requests for one variable over one day filled a
minute's 600 exactly. The model count multiplies the variable count because a
request naming several models returns one series per variable per model, and
Open-Meteo prices what comes back; their own call calculator on the pricing
page takes Models beside Variables and multiplies the two. Every request this
service makes today names one model, so that term is 1.

**The variable factor is no longer 1.** A weather request carries 15 variables
from the pod and 16 from the browser (the browser adds the wind bearing the
map's playback arrows read) so the factor is 1.5 and 1.6 respectively. Every
set before the five level temperatures
([#443](https://github.com/zimmertr/bluebird/issues/443)) rode inside the floor
of 1, which is why the numbers below rose by half then, and snowfall
([#678](https://github.com/zimmertr/bluebird/issues/678)) added a tenth more.
The same 50-location 16-day batch therefore costs 85.7 weighted calls from the
pod (50 × 16/14 × 1.5) and 91.4 from the browser (50 × 16/14 × 1.6), not 57. The air-quality
request is one variable and is unaffected. **Every capacity
number in this file is written in this unit**: the 2026-07-29 incident
happened because three layers of this system priced spend in HTTP requests
and were consistently wrong by the batch factor of 50.

## Worst-case math

One analysis at the candidate cap (`limits.max_destinations`; 1,500 when this
was written) over the full 16-day window costs ~2,740 weighted weather calls
from the browser (1,500 × 16/14 × 1.6), plus ~1,710 for the cloud column
(1,500 × 16/14 × 1: nine variables, so the variable factor stays 1), which
every analysis fetches on the same weather budget. Against a 600/minute/IP
budget that the browser paces at 550, that is **~8 minutes of paced fetching,
worst case**, narrated in the UI with a countdown. The browser keeps at most 4
requests open on each host, one under the 5 Open-Meteo admits per IP (measured
2026-10-21), so the cloud column takes turns with the weather on the forecast
host rather than adding four more. On the browser path a further ~1,500 weighted calls are spent on air
quality (1,500 × 1 × 1: one variable, so the variable factor stays 1, and the
request is clamped to the air-quality horizon, `limits.aqi_forecast_days`,
which is shorter than 14 days, so the day factor stays 1 as well), against the
air-quality quota, metered separately (measured 2026-10-21), fetched concurrently so the two waits
overlap rather than stack; on the server path AQI is lazy and costs at most the
`limit`. A repeat of the same analysis inside the cache TTL
costs ~0. For a browser analysis all of that lands on the visitor's own IP
and the server pays one read of the places table, or on a deployment without
one, 1 Overpass query (or 0, within the 10-minute discovery cache). The full
spend lands on the cluster egress IP only for a direct API caller, and then
only an unkeyed one, where the weighted budgets (550/min per service, for the
whole deployment while the database holds them and on every pod otherwise)
pace it. A keyed caller
spends its own quota, so its analysis leaves the egress IP unpaced and the
pod's budget untouched.

The forecast grid overlay adds at most one more fan-out to that, on the
visitor's own IP and only while the layer is on: 600 cells over the full
16-day window is ~1,100 weighted calls for weather (600 × 16/14 × 1.6), ~690 for
the cloud column (600 × 16/14 × 1) and ~600 for air quality, which the same
pacers spread over roughly a further three minutes *after* the
ranking has landed. It takes turns with any analysis on the same 4 open
requests per host. It is
never on the critical path (the fetch starts when the report commits) so
the worst case above is unchanged for the numbers a user is waiting on.
The overlay exists only in the browser, so it never lands on the cluster
egress IP at all. The
per-client buckets bound one address to the analyze and discovery rates
`limits.rate` publishes, across the deployment while the database holds them
and per pod otherwise; the in-flight caps (4+4+2-per-mirror) bound burst
concurrency per pod. With the database (#760) the buckets and the weighted
budgets are one figure for the cluster, and only the in-flight caps multiply
by replicas. Without it everything multiplies, and the replica count is
autoscaled (3 to 10) rather than fixed, on top of a canary roughly doubling it
for a rollout's duration, so the cluster ceiling is a range, not a number.
That looseness is why the budgets are full per-pod ceilings in that mode
rather than a rationed share. Re-derive this paragraph if any constant in it
changes.
