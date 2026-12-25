# Data Sources

| Source | Usage | Cost | Auth |
|---|---|---|---|
| [OpenStreetMap](https://www.openstreetmap.org), from the server's own copy, or via [Overpass API](https://overpass-api.de) without one | Destination names, coordinates, elevation | Free | None |
| [Open-Meteo](https://open-meteo.com) | Hourly precipitation, temperature, wind, freezing level, the humidity column behind the cloud deck, and (in the browser only) the wind bearing the map's playback arrows draw | Free (non-commercial) | None, or a caller's own key |
| [Open-Meteo Historical Weather](https://open-meteo.com/en/docs/historical-weather-api) (reanalysis) | Hourly precipitation, 2 m temperature and 10 m wind for windows older than the forecast endpoint's own history | Free (non-commercial) | None, or a caller's own key |
| [Open-Meteo Air Quality](https://open-meteo.com/en/docs/air-quality-api) ([CAMS](https://atmosphere.copernicus.eu/) data) | Hourly US AQI | Free (non-commercial) | None, or a caller's own key |
| [OpenFreeMap](https://openfreemap.org) | Vector map tiles, and the glaciers the snow card names | Free | None |
| [Mapterhorn](https://mapterhorn.com/attribution) | Elevation tiles for the contours, shaded relief, slope angle, cloud deck and 3D terrain, worldwide | Free | None |
| [USGS The National Map](https://www.usgs.gov/programs/national-geospatial-program/national-map) | Aerial imagery for the satellite layer, United States and its territories | Free (public domain) | None |
| [EOX Sentinel-2 cloudless](https://s2maps.eu) | Aerial imagery for the satellite layer everywhere USGS has none | Free (non-commercial) | None |
| [Nominatim](https://nominatim.org) | Search by name place lookup | Free (1 req/s max, no autocomplete) | None |
| [NIFC WFIGS](https://data-nifc.opendata.arcgis.com) | Active wildfire perimeters, United States only | Free (quota shared across all consumers) | None |
| [NASA FIRMS](https://earthdata.nasa.gov/firms) | Satellite fire detections from VIIRS and MODIS, worldwide, the last 48 hours | Free (public files, no quota) | None |
| [NOAA HMS](https://www.ospo.noaa.gov/Products/land/hms.html) | Analyst-traced smoke plumes, North America | Free (public-domain files, no quota) | None |
| [avalanche.org](https://avalanche.org) | Avalanche danger ratings by forecast zone, from the avalanche centers of the United States | Free (keyless; documented by the National Avalanche Center) | None |
| [US Forest Service](https://www.fs.usda.gov/) | Closure orders: closed areas in Regions 3, 4 and 6 (Arizona, New Mexico, Nevada, Utah, southern Idaho, western Wyoming, Oregon and Washington), and closed trails, roads and sites in Region 6 alone | Free (public domain; quota shared across all consumers) | None |
| [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/ogc/) | NEXRAD radar mosaic tiles, continental United States | Free | None |
| [NOAA NOHRSC](https://www.nohrsc.noaa.gov/nsa/) | Snow depth from the National Snow Analysis, coterminous United States | Free | None |
| [NOAA NOHRSC SNODAS at NSIDC](https://nsidc.org/data/g02158) | The same analysis as a daily grid, read for the snow depth on each destination | Free | None |

Every one of these is free and paid for by somebody else, and Bluebird Forecast
sends a key to none of them on its own behalf. The one exception is an API
caller's own Open-Meteo key, described below. The table says what each one
provides. It cannot say what the numbers coming back actually mean, or what
each provider asks of Bluebird Forecast in return, so the rest of
this section does: what every source can tell you, what it cannot, and why
Bluebird Forecast calls it the way it does. The licenses and credits each provider
requires are collected in [NOTICES.md](../NOTICES.md). A downloaded CSV
carries its own copy of the Open-Meteo and OpenStreetMap credits below the
data: CC BY 4.0 and ODbL both ask the credit to travel with every copy, and
a file is read detached from the screen that shows them, plus a NOAA NOHRSC
credit, with a link to its snow analysis in place of a license, whenever the
file carries the snow depth column, the NIFC credit whenever the wildfire
check answered, and a US Forest Service credit, with a link to the Forest
Service in place of a license, whenever the closure check answered.

## A forecast is not a measurement

Nothing in the results table was observed. Open-Meteo serves the output of a
national weather model, and those models re-run on their own schedules, ranging
from hourly to a few times a day. The value
against a given hour was therefore computed some time before you asked for it,
and the same hour can read differently tomorrow. Bluebird Forecast caches each location
briefly on top of that, a far smaller effect than the model cadence but not
zero. For conditions at a place right now, read an instrument. Bluebird Forecast
answers a different question, which models are good at: how do these places
compare to each other over the same hours?

Bluebird Forecast is a planning aid, not a safety tool. Verify anything you are betting
on against official sources such as [weather.gov](https://www.weather.gov)
before committing to backcountry travel.

## OpenStreetMap and Overpass

A destination exists in Bluebird Forecast only if a volunteer mapped it and gave it a
name. Unnamed summits are invisible to discovery, elevations come from the OSM
`ele` tag and are absent or wrong wherever the tag is, and coverage is uneven
by region in exactly the way volunteer mapping is uneven.
[Coordinates](USAGE.md#e-coordinates) exists for that gap:
whatever OSM does not know, you can paste.

A drawn area is searched in Bluebird Forecast's own copy of OpenStreetMap
rather than asked of Overpass (#760). The server keeps a table of every place
discovery can find, worldwide, filled from OpenStreetMap's planet file and kept
current from its daily change files, so a search of any size answers in
milliseconds whether Overpass is up or not. Filled from Washington's extract on
2026-10-18, the table matched Overpass place for place, every position 0.0 m
apart: 3,349 peaks, 2,031 lakes, 1,136 trailheads and 188 crags. The
selectors and the classifier live in one module,
`backend/app/services/osm/rules.py`, which the fill, the daily update and the
Overpass query all read, so a deployment without the table, or with one still
filling, asks Overpass for exactly what the table would hold. Record:
[0176](architectural-decision-records/0176-places-from-the-planet-and-daily-changes.md)

Three things differ from asking Overpass:

- **The copy trails OpenStreetMap by up to a day.** The change files come
  daily, so an edit made today reaches a search tomorrow, or later while the
  files cannot be fetched, and a missed day is applied, in order, the next
  time one can be. A shape whose edit arrives without the points needed to
  place it keeps its old point until OpenStreetMap's API sends it whole,
  usually the same day (below).
- **A place is inside a ring when its point is.** Each place stands at one
  point: a node's position, or the centre of a way's or relation's bounding
  box, which is where Overpass's `out center` puts it. Overpass asks whether
  any part of a shape touches the ring, so a lake whose shore crosses the edge
  while its centre stays outside was a row there and is not one here, which is
  also where its marker would have stood.
- **One kind and one name within 300 m is one place.** OSM maps a summit
  twice, or a trailhead as a node beside the parking lot named for it, and
  those are one destination, the node kept over its lot. Places that only
  share a name are a row each, so a search of Washington lists every Lost
  Lake, where before #760 a search kept one row per kind and name across the
  whole ring. Measured over Washington's extract on 2026-10-18, 105 same-named
  trailhead pairs stood within 300 m, 70 of them a node beside its lot, and
  the next nearest were 342 m apart; lakes, peaks and crags added 40, 5 and 4
  pairs. Record: [0177](architectural-decision-records/0177-one-place-per-kind-and-name-within-300-m.md)

A lake is `natural=water` with `water=lake`, in the app as through the API.
Until #760 the app read a ring's lakes from the basemap's tiles, which carry
tarns, ponds and reservoirs under the one class `lake`, so it found every
named water body; it now finds the lakes alone. A lake with no `ele` tag shows
the terrain height in its Elevation cell, marked
([record 0116](architectural-decision-records/0116-no-recorded-elevation-shows-terrain-height-marked.md)).
A trailhead is `highway=trailhead`, or a named parking lot whose name says it
is one, because much of the US maps the lot and never adds the node: in a box
around Issaquah on 2026-10-17, 2 of 14 named trailhead features carried the
tag.

A crag is `sport=climbing` with `climbing=crag`, `climbing=area` or
`climbing=boulder`, or a climbable stone (`natural=stone` with
`sport=climbing` and no `climbing=` tag). Since #760 it is also a
`climbing=crag`, `area` or `boulder` with no `sport` tag (Hag Crag), a
`natural=cliff`, `bare_rock` or `rock` with `sport=climbing` (Ozone Wall,
Icicle Buttress), or a climbing site relation (`type=site` with
`sport=climbing`, as K Cliff and Ozone are). Those wider rules take nothing
tagged `leisure`, `building`, `shop`, `club`, `amenity` or `tourism`, which in
Washington were 40 climbing gyms and attractions, and none of them takes a
bare `sport=climbing`, which is often a single route. Over Washington's
extract on 2026-10-18 they added 37 crags to the 188, a fifth more. Record:
[0178](architectural-decision-records/0178-crag-rule-widened.md) Climbers tag
every route `sport=climbing` too: measured 2026-10-15 over 47.0 to 48.0 N,
121.8 to 120.8 W, 183 named features carried it, of which 82 were crags, 22
areas and 4 boulders, and 67 routes and 5 route bottoms would each have been a
row of their own. Boulders are in even though a boulder field can add dozens of
rows a few metres apart, and a boulder mapped as a bare stone counts too
(Midnite Boulder at Index is one). Areas are in
because some places are mapped only as one, and an area holds the crags inside
it, so a ring can list both: Index is an area, and Lower Town Wall inside it is
a crag. An area stands at the centre of its own crags and outlines, where
Overpass puts it. One made only of other areas (Leavenworth, Snoqualmie Pass,
the Inner Walls at Index; 27 in Washington) gets no position from Overpass at
all, so the table places it at the centre of the areas it holds, following the
nesting down; on the Overpass path such an area is still missing. Record:
[0179](architectural-decision-records/0179-relations-stand-at-their-own-points.md) The basemap's
tiles cannot stand in for the query: they carry `sport=climbing` points with
no `climbing=` subtype, and crags mapped as relations are missing, so in the
zoom-14 tile over Index, measured 2026-10-15, 33 of OSM's 36 named routes
were there and 3 of its 12 crags. A
crag named for the peak it stands on is its own row beside the peak,
typed Crag: 6 of the 104 in that box share a name with a peak. None of the 104 in that box carried an `ele` tag, so a crag reads the
plain near-ground values the way a lake or trailhead with no elevation does.
And coverage follows where climbers have mapped: the well-known areas are
there, and an obscure crag may not be
([record 0159](architectural-decision-records/0159-crags-destination-type.md)).

OSM is also what gives a pasted coordinate its elevation. A CSV row carries a
name and a point and nothing else, so the server matches each one to a mapped
summit and takes that summit's `ele` tag: the nearest within about 150 metres,
or, when that one has no elevation or there is none, the nearest summit of the
row's own name within 300 metres that has one. The name match is there because
a guidebook's coordinate and OSM's node for one summit can sit a few hundred
metres apart: Buck Mountain's node stands 174 m from its listed coordinate
(2026-10-07), and a 500 m reach took the wrong Reynolds Peak, 514 m away. It
reads names without case, punctuation or a leading list number. The server
asks its own copy of OpenStreetMap first, which answers in milliseconds, and
Overpass only when the copy cannot answer, and one rule picks from either
answer. Until #760 the browser read the basemap's tiles first and kept the
name match to itself; the web app and a direct API caller now get the same
lookup. Three things follow from that, all of them visible in the Elevation
column:

- **A point with no mapped peak beside it shows the terrain height, marked.**
  Against the bundled 100-peak Washington lists the match rate is 97%; the
  misses are summits no volunteer has mapped as a node, not failures of the
  lookup. The app forecasts such a point at the terrain height Open-Meteo
  reports for its coordinate, as it does a peak with no elevation, and the
  Elevation column shows that height with a dagger and one note under the
  table saying it is estimated from the terrain, because that height is the
  model's ground, not the peak's
  ([record 0116](architectural-decision-records/0116-no-recorded-elevation-shows-terrain-height-marked.md)).
- **The number is OSM's, not your guidebook's.** Where the two disagree, the
  column shows what OSM says, which is the same figure a polygon search shows
  for that peak. Agreement between the two ways of asking is the point;
  agreement with any particular book is not on offer. The copy follows OSM a
  day behind, so an `ele` tag edited today reaches a pasted row tomorrow.
- **It is best-effort.** If neither source can be reached the rows simply
  keep a blank elevation and the analysis runs regardless, so a blank means
  "nobody could say" rather than "something broke". The server's response
  says which it was: `elevation_lookup_complete` is false when its lookup
  gave up, so the app asks once more a little later, and true when a blank
  means no peak within the radius. On the Overpass path that lookup stops
  waiting at a deadline, split evenly between the two mirrors described below, so a busy first mirror
  leaves the second its turn rather than the whole wait. No row waits on
  either source: the app asks as soon as the coordinates box holds rows, an
  analysis sends the server the elevations it has learned and asks it for no
  lookup of its own, the table lands when the forecasts do, and until a row's
  answer arrives its Elevation cell and the cells read at that elevation tick,
  the way the Wildfire column does while its check runs. The deadline is
  therefore how long those cells may tick, and it gives each mirror the time a
  busy one was measured to need (9 to 15 s on 2026-10-06) rather than a slice
  neither met. The Overpass metrics count the lookup's attempts apart from
  discovery's, so the share can be re-measured.

An elevation you supply yourself in the API's `elevation_ft` is never
overwritten by this.

Overpass is the query service in front of OSM, run by volunteers on donated
hardware, and its operators publish a per-address concurrency policy that
Bluebird Forecast holds itself to separately for each mirror. Two public mirrors are
tried in order, and the order is not arbitrary: `backend/app/services/osm/mirrors.py`
carries a dated table of measured success rates and response times behind it,
and each query asks the server to give up at the same moment the app stops
waiting, so a query nobody is waiting for never holds one of the operator's
slots. That moment is a total for the whole attempt, not a limit on the gap
between bytes, so a mirror that trickles its answer is given up on at the same
time as one that sends nothing. A mirror that has just failed, or that was
still working when the elevation lookup ran out of time, is asked last for the next two minutes and
leads again after its first success, so a busy spell costs one slow attempt
rather than one per analysis, and no mirror is ever skipped outright.
`POST /api/destinations` is the exception to the order: its whole discovery
has one 20 s deadline, shorter than two attempts in turn, so it asks both
mirrors at once and stops waiting on the slower one when the first answers.
That breaks the rule above for the loser: the pod has stopped waiting, but the
server keeps the query, and one of the operator's slots, until its own
timeout, which is never longer than the time the deadline had left. A mirror
that has just failed is still held back until the other one has failed too.
The cost is accepted because Overpass only answers a ring the places table
could not. Discovery
results are cached for several minutes, and a resolved coordinate set is cached
the same way. Each server pod holds its own cache, so redrawing the same polygon
or re-analyzing a pasted list at window after window asks Overpass at most once
per pod while the entry lasts, not once per analysis. A lookup that gave up is
not cached, so the next analysis asks again.

The public mirrors fail together. Between 02:12 and 02:16 UTC on 2026-10-16
all three free instances with worldwide data were at capacity, timing out or
answering errors at once, so a third mirror would not have saved anything.
That is why the server keeps its own copy: once it is filled, an Overpass
outage costs a search nothing. A deployment without the copy, or one still
filling it, fails a search whole when the mirrors do, in the app and through
the API's `POST /api/destinations` and `POST /api/analyze` alike.

Keeping the copy costs OpenStreetMap's own servers two things. The planet
file, 95.4 GB on 2026-10-15 and republished weekly, is downloaded once per
fill: the first, and again only when a rule changes what the table keeps
([ARCHITECTURE.md](ARCHITECTURE.md#the-planet-fill) has the fill). The day
change files, 100 to 116 MB each, are read once a day by one pod for the whole
deployment.

A day file edits some ways and relations without the points needed to place
them: on day 5149 (2026-10-17), 1,510 shapes, 1,147 of them moved. The update
does not ask OpenStreetMap's own API for those. Its
[usage policy](https://operations.osmfoundation.org/policies/api/) says the API
is there to edit the map, not for read-only projects (read 2026-10-18), and it
points read-only users at Overpass. So each hourly run sends Overpass one query
naming every waiting shape by id, with `out center`. That is the point the fill
would give them, since Overpass boxes a relation around its own nodes and ways
as the fill does. An area made only of other areas has no centre there, and a
second query brings the areas inside it. A run Overpass does not answer leaves
the shapes at their old points for the next. Two other options were declined:
fetching nothing, which leaves a redrawn lake at its old centre until the next
fill, and keeping a copy of every point on the planet, about 4 GB by estimate
and a second dataset to keep in step. Record:
[0185](architectural-decision-records/0185-redrawn-shapes-from-overpass-by-id.md)

## Open-Meteo

The free tier is for non-commercial use, needs no key, and meters **weighted
calls** rather than HTTP requests: each location inside a batched request counts
as its own call. A single large analysis can spend over a thousand of them,
which is why both the browser and the server pace their fetches against a
rolling budget instead of firing everything at once. Open-Meteo's terms reserve
the right to block abusive addresses without notice, and because the web app
fetches from *your* browser, the address at stake is yours. Pacing is courtesy
on the server path and self-defense on the browser path. Open-Meteo also lets
one address hold only five requests open on each of its hosts (measured
2026-10-21). The app keeps four open per host, and a request refused as the
sixth is asked once more a second later, which costs nothing because Open-Meteo
refuses it before counting it.

Pacing is visible rather than hidden. When an analysis is large enough to spend
its budget, the progress line says it is waiting on quota and counts down to
when it resumes, instead of appearing to hang. If Open-Meteo rate-limits us
anyway, a short block resumes on its own once the window passes, and a longer
one stops the analysis and says so rather than retrying into the wall.
The browser gives each batch 20 seconds to answer and asks a silent one once
more before the analysis fails with a message and a retry, instead of waiting
until you cancel. The server path gives each request 60 seconds from the first
byte sent to the last byte received, a total rather than a gap between bytes,
so an answer that keeps arriving slowly cannot hold one of the server's few
request slots past it. An answer that arrives but is not the API's JSON (an
error page from something in front of Open-Meteo, say) is treated like any
other failed request: the weather fails the analysis, and air quality reads
blank.

An API caller can bring its own Open-Meteo key, and a keyed request reads the
same models from the same data: it goes to Open-Meteo's customer hosts
(`customer-api.open-meteo.com`, `customer-archive-api.open-meteo.com` and
`customer-air-quality-api.open-meteo.com`),
which answer the same models, the same variables, and the same response shape
as the free hosts. Nothing about the aggregation or the numbers changes. What
changes is whose quota pays, which is why the deployment's weighted pacer does
not meter a keyed request. [API.md](API.md) has the caller's side of this.

Bluebird Forecast's own [PolyForm Noncommercial license](../LICENSE) lines up with that
tier deliberately. A commercial deployment would need an arrangement with
Open-Meteo as well as one here.

**Wind is reported at the destination's own elevation.** Open-Meteo's
`wind_speed_10m` measures 10 meters above the *model's* terrain, which is
smoothed to the model's grid and sits inside the friction layer: on a summit
it understates what a person feels, and during a measured November storm the
100 m wind ran more than twice the 10 m value over Cascade summits
([#257](https://github.com/zimmertr/bluebird/issues/257)). So each hourly
fetch also carries the free-air wind at five pressure levels (925 / 850 /
700 / 600 / 500 hPa), and every wind number interpolates between the two
levels bracketing the destination's elevation, floored at the 10 m value:
free air can only add exposure, never shelter. Destinations below the lowest
level (~762 m: a valley really is sheltered) report the plain 10 m wind.
Destinations above the highest level, 500 hPa (~5,574 m, 18,287 ft), take the
500 hPa wind as it stands rather than interpolating: no higher level is
fetched for wind or temperature, so the number is the air at that level
however far the summit rises above it. No summit in the contiguous United
States reaches it. With
no known elevation, the app reads a peak or a pasted point at the terrain
height Open-Meteo reports for its coordinate, as the grid below is read,
because a summit stands above the model's terrain; a lake, a trailhead, a crag
or a searched town sits on that terrain, so it keeps the plain 10 m wind, which is
the real near-ground air there, whether it was found in a ring or clicked on
the map, and the API keeps the 10 m wind for all of them. The level heights are the standard atmosphere's,
fixed rather than fetched, and that is the larger error here: measured
2026-10-01 at Rainier on GFS Seamless, the 600 hPa surface stood 127 to 192 m
above its standard height over three days, where Open-Meteo's terrain height
sat 12 m under the summit. Read at the summit, the fixed heights put the
temperature 0.7 to 1.3 °C (1.3 to 2.3 °F) cold. Fetching the real heights
would add five variables to every request and raise its weight factor from
1.5 to 2.0. Two caveats. This is still
a model's free-air wind, not a gust or a summit anemometer (the app carries no
gust, [0124](architectural-decision-records/0124-no-wind-gust.md)), and local
funneling can exceed it. And the map's forecast-grid overlay adjusts each
sample (wind and temperature alike) to the terrain height Open-Meteo resolves
for that coordinate (its ~90 m elevation model, reported on every response)
rather than to any destination's claimed height. So high ground paints its real
numbers. The square a destination stands in is the exception: it paints that
destination's own forecast, which the report already holds, so a marker and its
own square agree. A summit marker can still read windier and warmer than the
squares around it, because their height is the ground at their own sample
points, not the peak. Measured 2026-09-16 over Dome Peak, before a destination's
square took its forecast: the nearest lattice point resolves
to a terrain height of 2,624 m and its window minimum reads 38.7 °F, where the
marker at 8,921 ft (2,719 m) reads 38.5 °F. The gap is small here and is not
always: the same cell's plain `temperature_2m` minimum is 23.9 °F, which is
what neither surface shows.

**Temperature is reported at the destination's own elevation, too.**
Open-Meteo's `temperature_2m` is the model's 2 m reading over its grid cell's
mean terrain, lapsed by a standard rate to the height of a 90 m elevation model
at the coordinate. Nothing in the app sends `elevation=`, so every request gets
that default, on the archive endpoint as on the forecast one. That height sits
close to a summit (measured 2026-09-22: 12 m under Rainier, 94 m under Glacier
Peak, 95 m under Dome Peak and 155 m under Mount Stuart, where the grid-cell
means sat 700 to 900 m under), so the number stands at the destination's
elevation. What it carries up with it is the surface layer of the cell's
ground: at Dome Peak (8,921 ft) that ground stands at 6,617 ft, and on a clear
night it radiates its heat away and the air just over it freezes, while the
summit stands in free air well above the cold layer. The table therefore
showed a peak below freezing
while its own freezing level sat thousands of feet higher
([#443](https://github.com/zimmertr/bluebird/issues/443): measured over
2026-09-18 to 2026-09-21, `temperature_2m` read a minimum of 25.7 °F where the
free air at summit height held near 43 °F).

So each hourly fetch also carries the free-air temperature at the same five
pressure levels the wind uses, and every temperature number interpolates
between the two levels bracketing the destination's elevation. Two things
differ from the wind. There is **no floor**: a summit can be colder than the
free air on a calm clear night and warmer than it under an inversion, so a
clamp in either direction would report a number no model produced. And the
fallback is the 2 m value rather than the 10 m one: a destination below the
lowest level (~762 m) or in an archive window reports the surface temperature
exactly as it did before, and one with no known elevation follows the wind's
rule above: a peak or pasted point at the terrain height, a lake, trailhead or
crag at the surface. Above the 500 hPa height the temperature takes that level's
value as the wind does, which reads warm by the lapse over the remaining height: at the
standard rate, about 4 °C (7 °F) at Denali's 6,190 m.

No column header says which method produced a number
([#457](https://github.com/zimmertr/bluebird/issues/457)). The wind and
temperature headers carried `at elevation` and `at 2 meters` until the
measurement above showed that every metric column stands at the destination's
elevation: precipitation and air quality are the grid cell's surface values at
that point (neither has a pressure-level variant; a request for
`precipitation_925hPa` or `pm2_5_925hPa` answers `400`), the freezing level is
a height of its own, and the surface temperature is lapsed to the destination's
height. A datum on two of the metric columns read as a difference in place where the
difference is the method, so the method lives here, as the grid's
terrain-height caveat below does.

The radiative caveat under the freezing level below applies to this number as
well, and from the other side: free air is what the model resolves, and a calm,
clear, snow-covered summit can sit a few degrees below it. This method does not
model that.

The map's forecast-grid overlay reads the same free air, at the terrain height
Open-Meteo resolves for each lattice point rather than at any destination's own
height, except in a square a destination stands in, which paints that
destination's forecast. The grid caveat under the wind above therefore covers both metrics: the
field and the marker standing on it are answering the same question at two
different elevations.

**The freezing level is an air temperature, not a snow surface.** Each hourly
fetch carries Open-Meteo's `freezing_level_height`, the height at which the
free-air temperature crosses freezing, and the table reports its minimum,
average and maximum over the window in feet above sea level: the same unit and
datum as the **Elevation (ft)** column, because the reading is the comparison
between the two. Open-Meteo quotes the height in whatever unit
`precipitation_unit` selects, and names that unit on every response, so a
request asking for inches (as every request here does) gets the height in feet
rather than meters, and the aggregation reads the declared unit instead of
assuming one. Three things bound what it can tell you.

First, it is a height in the air. On a clear, calm night the snow surface loses
heat by radiation and refreezes well *above* the freezing level, sometimes by
thousands of feet; under cloud, or in wind, it may not refreeze even below it.
So the number tells you where the air supported a refreeze, which is a
proxy for the crust you will walk on rather than a measurement of it. Read it
with the same window's cloud and wind in mind.

Second, zero is a reading. Open-Meteo clamps the value to 0 when the whole
column is below freezing, so a zero means the freezing level reached sea level,
not that no answer came back.

Third, only three of the eight models publish it at all: NOAA GFS, NOAA HRRR
and DWD ICON. The other five answer the request with a column of nulls, which the table
shows as `N/A` in those three columns and nothing else: the aggregation keeps
the freezing level independent of every other figure, so a model that does not
carry it leaves precipitation, temperature and wind untouched. Which models
answer is decided from the data rather than from a list in the code, so a model
that starts publishing it needs no change here.

**Snowfall is new snow, not snow on the ground.** Each hourly fetch carries
Open-Meteo's `snowfall`, the snow each hour of the forecast lays down, and the
table reports it the way it reports precipitation: a total over the window in
inches, and the average, least and most in any one hour in inches per hour. It
is the depth of fresh snow rather than of the water in it, and it says nothing
about the snowpack already there; the snow layer on the map is the statement
of that, and so is the Snow depth column ([The snow depth on a
row](#the-snow-depth-on-a-row)). It replaced snow depth as a ranking metric in
issue #678, because today's depth is one number whatever window you ask about,
where snowfall belongs to the window, and snow depth came back beside it in
issue #849, because how much snow is on the ground is the first thing a winter
trip asks. Open-Meteo quotes it in whatever unit
`precipitation_unit` selects, as it does the freezing level, so every request
here gets inches and the aggregation reads the declared unit rather than
assuming one (without the parameter the answer is in centimetres). It is
reduced apart from precipitation, temperature and wind, so an hour with no
snowfall figure leaves the others alone and a window with none reads blank.

Every model publishes it, and so does the archive. Measured 2026-10-07 at the
summit of Mount Rainier (46.8523, -121.7603) over 72 hours, with
`precipitation_unit=inch`:

| Model | Unit | Nulls in 72 h | Most in one hour (in) |
|---|---|---|---|
| GFS Seamless | `inch` | 0 | 0.11 |
| GEM | `inch` | 0 | 0.909 |
| ECMWF IFS 0.25° | `inch` | 0 | 0.055 |
| HRRR | `inch` | 29 (every variable past HRRR's hour 45) | 0.0 |
| UK Met Office | `inch` | 0 | 0.551 |
| ICON | `inch` | 0 | 0.0 |
| JMA | `inch` | 0 | 0.276 |
| Météo-France | `inch` | 0 | 0.524 |
| Archive, 2026-01-10 to 01-12 | `inch` | 0 | 0.634 |

The spread between models at one summit over one window is the forecast's
uncertainty, not a fault in any of them, and the chart's model comparison is
the way to see it. Open-Meteo also publishes a snow depth variable, which was
measured on 2026-09-16 at the same summit and declined as a ranking metric:
GFS and HRRR answered 26.86 m, GEM 0.13 m, ECMWF 0.01 m, ICON 0, and three
models nothing. Measured again on 2026-11-12, it was no better: GFS and HRRR
read 28 m at Paradise while the SNOTEL station there read 0 to 2 in, and ECMWF
and ICON read 0 at Rainier's summit. So snow depth past today is the newest
measured depth, not a forecast ([The snow depth on a
row](#the-snow-depth-on-a-row)).

### History, and the boundary inside it

Two endpoints answer a window, and which one depends on how old the window is.

The forecast endpoint holds its own short history, and that history is shorter
than the range of dates it will accept: past roughly two months a request still
succeeds and comes back with no numbers in it. `limits.past_data_days` on
[`GET /api/capabilities`](API.md) is where that data stops, measured rather than
read off the docs.

Older windows go to the
[Open-Meteo Historical API](https://open-meteo.com/en/docs/historical-weather-api)
instead, and `limits.archive_days` is how far back that reaches here. The
calendar offers exactly that, so every day it draws comes back with data.

Three things are different about an archive answer, and all three are the
archive's nature rather than a limitation of the wiring.

- **It names no model.** Everywhere else Bluebird Forecast sends an explicit
  `models=` (see below), and the archive is the documented exception: its default
  is a reanalysis (ECMWF IFS HRES with ERA5 and ERA5-Land) which is one dataset
  at every location, so there is no per-location pick to hide. The forecast
  models the panel lists never ran over those hours at all, so the picker does
  not apply and is disabled while an archive window is selected. Sending a model
  name the archive does not serve is worse than useless: measured 2026-09-12, it
  answers an unknown `models=` with a `200` and plausible data rather than an
  error.
- **Wind is the 10 m wind, and temperature is the 2 m temperature.** The
  archive accepts the ten pressure levels both elevation adjustments above are
  built on and answers every hour `null`, so an archive row reports the plain
  10 m wind and the plain 2 m temperature for every destination, whatever its
  elevation. The headers do not say so: the archive lapses the 2 m temperature
  to the coordinate's 90 m DEM height exactly as the forecast endpoint does
  (measured 2026-09-22 at Rainier: it echoes 4380 m by default and answers
  14 °F at 12Z, against 1941 m and 43 °F with the downscaling off), so both
  methods stand at the destination's elevation and the difference is the
  method. The line in the Analyze button's messages names an archive window.
- **It has no freezing level.** The archive accepts `freezing_level_height`
  and answers every hour `null` under the unit `undefined` (measured
  2026-09-13), so the three freezing-level columns read `N/A` over an
  archive window, and over a crossing window they aggregate the forecast
  hours only. The cloud deck goes the same way, since it walks the pressure
  levels the archive answers `null` (see [the cloud deck](#cloud-deck)). The
  panel greys both rows of its Metrics table over an archive window, so
  neither can be ranked by or bounded, and sets compared models aside: the
  archive answers one reanalysis whatever model is named, so each would buy
  the same numbers again under another label. The table's Model column reads a
  dash there.
- **A window may cross the boundary, and then it carries both.** A window that
  starts in the archive's range and ends inside the forecast endpoint's is
  fetched from each of them: the archive through the hour before the reader's
  local midnight that starts the boundary's day, the forecast endpoint from that
  midnight on, so no local day is split between them (the API splits at the
  boundary itself, see [API.md](API.md)), and the hours are joined in order
  before anything is aggregated, so the report is one window rather than two
  halves. What changes across that join is what the two bullets above describe:
  the early hours are the reanalysis and name no model, the later hours are the
  model you picked; the early hours carry the 10 m wind and the 2 m temperature,
  and the later hours carry both at the destination's elevation. Because the boundary moves with the clock, the
  same window asked about next week may be wholly the archive's. Nothing hides
  the seam: the panel names the day it falls on, and the forecast grid is out of
  play over such a report for the reason
  [the grid section](#the-forecast-grid) gives.

Air quality is not part of that split. It has an archive of its own on the same
endpoint (measured 2026-09-12, it answered a window 365 days back with real US
AQI) so an old window is an ordinary air-quality fetch, and an hour it cannot
answer degrades to `null` the way every other gap does.

## Choosing a model

Bluebird Forecast names a weather model on every request rather than taking Open-Meteo's
`best_match` blend, and the panel lets you change it. Two reasons.

**Models disagree.** Over three days at one Cascades summit, ECMWF and GFS both
totalled 0.000 in of precipitation while ICON gave 0.004 in. The blend picks per
location and never reports its pick, so two adjacent peaks in one ranking could
have come from two different models with nothing on screen saying so. Naming one
model is what makes a row reproducible and a shared link mean what it meant when
it was shared.

**Models reach different distances.** This is the part that changes the app's
behavior rather than only its numbers, so the calendar reads it: choosing a model
redraws the servable band, and a window already chosen is shortened to fit with
a note saying so. Two edges bound the far end and only one of them moves. The
API refuses a date past roughly 16 days whatever you ask for; inside that, each
model simply stops, returning nothing for the hours past its own reach.
`GET /api/capabilities` publishes how far each model reaches, which is where the
calendar gets the number rather than compiling its own.

The list is ordered best first, and the order is an editorial judgement about
mountain terrain rather than a sort on anything: grid spacing over the Cascades
is weighted above forecast length, so it runs roughly opposite to ordering by
reach. The two that lead it are seamless blends, which is why they do. The default,
**NOAA GFS**, is HRRR's 3 km grid to about hour 45 and GFS's out to sixteen
days. **ECCC GEM** is HRDPS at 2.5 km to about hour 45, RDPS at 10 km to hour
81, then GEM global: finer than the default through the first three days, at
the cost of stopping around nine.

The short-range outlier is **HRRR** itself, which reaches about two days. The
default already contains it for that stretch, so choosing it directly is for
when a number needs to be purely HRRR rather than a blend.

HRRR is the only **regional** model here. It is run over the continental US
and neighbouring parts of Canada and Mexico, and Open-Meteo refuses any point
outside that grid: a refusal that takes the whole batch with it, so a single
destination outside coverage fails the analysis rather than quietly dropping one
row. The grid is not a lat/lon rectangle: Banff and Monterrey are inside it, and
Edmonton, 67 cells north of its last row, is not. Since #803
`GET /api/capabilities` publishes it as the model's `domain`, an outline drawn
through the outermost points of the grid definition NOAA ships in every HRRR
file (1799 by 1059 points 3 km apart on a Lambert projection). Five Open-Meteo
probes on 2026-10-27 put the edge exactly there: two points inside answered and
were moved onto grid nodes the definition predicts to within 60 m, the last row
included, and three past it were refused. The web app checks a ring or a list
against that outline before Analyze. It checks a ring by its corners, so one
that reaches past the grid is held even if everything it would find is inside.
The pod does not check: on its path Open-Meteo is still the authority, and its
refusal is reported as one, naming the model and the fix.

### Comparing models on the chart

The chart draws every charted destination under every model ticked in the model
picker (issue #232), one line per pair and no ceiling on the models. It is drawn
rather than tabulated, deliberately, and three caveats come with it.

**Six of the eight are blends.** Each one serves an agency's fine regional model
for roughly the first two days and its coarse global model afterwards, so a
single line can change model partway along. `GET /api/capabilities` publishes a
`blend` flag on each model, read off the model's definition rather than its
name, and each model's summary in the picker says what it blends. Only ECMWF IFS and NOAA HRRR are one model for
their whole length.

**Reaches are ragged, and the report says where.** The models stop at different
hours, and an average over ten days of one model beside three days of another is
not one comparison. Nothing is cut to hide that: each model is fetched for the
hours it has inside the window, every line on the chart runs to its own reach,
and a dashed line labeled with the model's name marks where a shorter one ends.
In the results table the Model cell of each of that model's rows carries a
raised asterisk, one footnote under the table says what the mark means, and the
downloaded CSV carries the same mark on the same cell, states the model's end as
a `Forecast end (<model>)` row, and repeats the footnote below it. The numbers
stay plain in both places. The ranking model always covers
the window, because the calendar shortens the window to its reach.

**A model with nothing there says so.** Asked about one model, Open-Meteo
answers HTTP 400 and names the problem, so a regional model outside its domain is
reported in a note beside the chart's metric dropdown rather than drawn. Asked about several
models at once it does not: measured 2026-09-12 at 46.5,8.0,
`models=gfs_hrrr,ecmwf_ifs025` answers HTTP 200 carrying a bare `precipitation`
key instead of the suffixed pair, which is one model's numbers under no label.
That is why each compared model is fetched as its own single-model request, and
why an unsuffixed key is treated as absent wherever one appears.

**A variable a model does not carry is silent, which is why two metrics refuse
the comparison outright.** Three of the eight models forecast a freezing level;
the other five answer HTTP 200 with a column of nulls, which is not an error and
cannot be told from a forecast that was never asked for. Air quality is the
mirror case: CAMS answers for every model alike, so a comparison there is the
same numbers several times. Neither can be discovered before the fetch, because
`GET /api/capabilities` publishes no per-variable flag on a model, so the panel
carries a list of the three models that serve the freezing level and blocks
**Analyze** on either contradiction rather than buying a report that cannot
answer the ranking. Everywhere a CELL is concerned the emptiness is still read
off the data, so a model that starts publishing the variable needs no code
change there; the list is the one place a new model has to be added.

The cost is real rather than free, which is why a comparison is bought by
Analyze rather than as you browse. Open-Meteo prices a request at
`locations × max(1, days/14) × max(1, variables × models/10)`, the browser asks
for fifteen hourly variables, and the analysis model's numbers are already
held: a comparison buys one model series per displayed destination per added
model, 1.5 weighted calls each, against the hundreds an analysis of a polygon
spends. Displayed rather than charted, because the results table shows
one row per model and a blank cell there would read as a forecast rather than as
a row nobody fetched. Unticking a model buys nothing back and needs no Analyze, since
its line was drawn from numbers already in hand. Air quality is not part of it,
because CAMS is a single model whatever forecast model ranks the field.

## Air quality

AQI comes from [CAMS](https://atmosphere.copernicus.eu) through Open-Meteo, and
it carries three caveats the weather figures do not.

**It is coarse.** CAMS is an atmospheric model on a grid measured in tens of
kilometers, so the figure is a regional field sampled at your coordinates
rather than a reading at the summit. Neighboring peaks in one drainage
routinely return identical values because they land in the same model cell.

**It is short.** The air-quality horizon runs a fraction of the weather
horizon. Windows reaching past it still analyze normally: AQI columns come back
blank for the hours beyond it, and the app says so under the Analyze button, in
the one block where every notice renders.

**It is American everywhere.** The `us_aqi` figure applies the US EPA's
category boundaries worldwide, so a value for a peak in the Alps is still on
the EPA scale rather than the local index that country publishes. Compare it
against other Bluebird Forecast rows, not against the number on a local air-quality
site.

Air quality is also best-effort throughout. An outage or a rate limit there
blanks those columns and never fails the analysis, because a missing AQI should
not cost you a forecast.

## Cloud deck

The cloud deck comes from Open-Meteo, in a second request beside the weather
one, for every destination of every analysis. The request costs a second
weighted call per location (nine variables, a weight of 1), which is about two
thirds more of your Open-Meteo quota than the weather alone.

**Cloud deck** is the lowest height in the model's air column over the
destination where the air is close to saturated, in feet above sea level. Each
hour walks up the whole column, from below the destination as readily as from
above it:

1. The column is the relative humidity at every standard pressure level from
   1000 hPa to 300 hPa. Each level stands at its height in the International
   Standard Atmosphere, the same table the elevation-adjusted wind and
   temperature use.
2. When the destination's elevation is known, its own 2 m relative humidity is
   inserted into the column at that elevation.
3. The walk starts at the bottom. The first point where the humidity reaches
   95 % is the deck. Between that point and the last dry one below it, the
   height is interpolated linearly in humidity; a saturated bottom level is its
   own height.
4. If no point in the column reaches 95 %, the hour reads the deck's ceiling,
   30,066 ft, the standard height of the 300 hPa level. A plain number rather
   than a blank, so a clear window ranks as the highest deck and takes the top
   colour band.

Compare the number with the **Elevation (ft)** column. A deck below it is a
layer of cloud under the destination: an undercast from a summit, and from a
valley trailhead a sky that is clear above the cloud. A deck at about the
elevation is the destination in cloud. A deck above it is cloud overhead.

The two edges of the walk print as bounds rather than as heights: the ceiling
as `≥30,000` and a saturated bottom level as `≤364`, the standard height of
1000 hPa, since the deck there is at that height or lower. The API answers
the plain number in both cases.

The hour is null when no pressure level answered, whatever the 2 m humidity
says: archive windows publish no pressure levels, so an archive hour has no
deck. The browser therefore asks for no cloud data at all for a window wholly
in the archive (measured again 2026-11-13: every level null under the unit
`undefined`), which spared a long archive window minutes of quota spent on
nulls (#849). A destination with no known elevation walks the levels alone and still
gets one, and the app measures a peak or a pasted point with none from the
terrain height Open-Meteo reports for its coordinate.

What the method cannot do:

- **The lowest levels can be under the ground.** 1000 hPa stands at 111 m and
  925 hPa at 762 m in the standard atmosphere, which is below the model's
  ground at most mountain cells, and the humidity a model reports there is its
  own extrapolation. A saturated 1000 hPa reading under a clear valley reads as
  a deck near sea level. The measurement below bounds how often that happens,
  and it depends on the model.
- **The 2 m point is the model's, not a sensor's.** On a calm clear night some
  models put the 2 m humidity at 95 % or more while the air is not saturated,
  and the deck then reads the destination's own elevation.
- **The levels are far apart.** Above 850 hPa they stand 1,100 to 2,000 m apart,
  and a thin deck between two of them is interpolated rather than seen.
- **The heights are standard, not measured.** A real 850 hPa surface moves by
  a few hundred metres with the weather. The standard table is what keeps the
  column cheap to fetch.
- **The ceiling is not a claim of a clear sky.** It says the model's column
  never reached 95 %. Under high cirrus the models rarely do, so a deck at
  the ceiling can sit under a real overcast near 25,000 ft.

Measured on 2026-10-06 against 72 hours of routine METARs at KSEA, KBFI and
KPAE (2026-10-04 05Z to 2026-10-07 04Z, 216 station-hours), with the deck
computed by the app's own walk from one direct Open-Meteo request per model at
the three stations' coordinates and elevations. 67 hours reported a broken or
overcast ceiling: 61 below 3,000 ft (median 645 ft above sea level, 223 to
1,223 ft, a marine deck), one at 5,377 ft, and five cirrus decks near 23,000
to 25,000 ft.

| | GFS Seamless | ECMWF IFS 0.25° |
| --- | --- | --- |
| Ceilings below 3,000 ft where the walk found a deck | 47 of 61 | 50 of 61 |
| Of those, within 1,000 ft of the ceiling | 47 | 47 |
| Median distance from the ceiling | 280 ft, under it | 280 ft, under it |
| Hits that came from a saturated 1000 hPa | 46 | 46 |
| Cirrus ceilings near 23,000 ft that read the deck's ceiling | 5 of 5 | 4 of 5 |
| Hours with no ceiling (149) that read the deck's ceiling | 145 | 88 |
| Hours with no ceiling that read a deck under 3,000 ft | 4 | 56 |
| ... of those, from 1000 hPa, from the 2 m point | 4, 0 | 37, 19 |
| ... of those, with FEW or SCT cloud reported under 3,000 ft | 4 | 11 |

Under the low marine deck both models find the cloud, and the 1000 hPa level is
what finds it: the deck there reads the level's own height, 364 ft, in 33 of
GFS's 47 hits. The risk the list above names is real and is the model's. On
GFS the four hours with no ceiling that read a low deck all had fog in the
vicinity or scattered cloud under 3,000 ft. On ECMWF 56 of 149 hours with no
ceiling read a deck under 3,000 ft, nearly all at night under a clear sky: its
1000 hPa level saturated in 37 of them and its 2 m humidity in 19. The walk
has no floor, so no level is skipped for sitting under the ground; whether it
needs one is open.

The sample is small: three lowland stations near Seattle, one 72-hour weather
pattern dominated by a night-time marine deck, and 67 ceiling hours. It says
nothing about a summit standing above the deck, which no METAR reports.

The detector is the one #117 chose, and its alternatives were tested then on
72 hours of the same stations (2026-09-22), so do not run these again without
new data:

- **The model's own cloud fraction is not a second opinion.** Open-Meteo's
  `cloud_cover_{p}hPa` is a fixed function of the relative humidity at that
  level, the same on GFS and ECMWF: 0 % up to 77 % RH, 16 % at 84, 31 % at 89,
  49 % at 94, 53 % at 95, 70 % at 98 and 100 % at 100. A cover threshold is an
  RH threshold under another name.
- **A lower threshold does not help.** At 80 to 90 % the median error against
  the ceiling grew from 1,976 ft to between 2,365 and 3,000 ft.
- **The mid-deck error is the model's dry column, not the detector.** Under
  ceilings from 3,000 to 8,000 ft, GFS never saturated in 18 of 24 hours, so no
  threshold or level set can find the deck. ECMWF, with the same detector,
  missed by a median 756 ft there.
- **Finer levels do not pay.** Twelve levels (adding 975, 950, 900 and 800 hPa)
  add four variables to the request, a weight factor of 1.3 rather than 1. On
  GFS that moved the 3,000 to 8,000 ft hits within 1,000 ft from 4 to 7 of 24
  and left the median where it was. ECMWF and JMA do not serve those levels at
  all.
- **RH over ice finds cirrus but costs the low decks.** Converting RH to RH over
  ice at 500 to 300 hPa put the answer on the cirrus deck in 9 of 15 ECMWF hours,
  against 3. It also replaced the low answer under a low deck with the cirrus
  above it, and ECMWF hits under ceilings below 3,000 ft fell from 15 to 10 of
  20 (within one level spacing). A low deck is the question a summit asks.

### Cloud top

Each hour also carries the deck's **top**, so [the score](#the-score) can
tell a summit inside the cloud from one standing clear above it. It rides the
hourly series as `cloud_top_ft` and has no aggregate column. The walk that found the deck carries on up the same column:

1. Saturated points are passed over, and so are levels that answered null.
2. The first answered point under 95 % above the deck is where the layer ends.
   Between it and the last saturated point below it, the height is
   interpolated linearly in humidity, the way the base is.
3. A column saturated up to 300 hPa reads the deck's ceiling, 30,066 ft. So
   does a dry column, where the top and the base are both the ceiling.
4. A layer whose only points above it answered null reads the height of its
   last saturated point.

Only the lowest layer is seen. A second deck above a dry gap is not this
layer's top, so the walk stops at the gap. The top is null wherever the deck
is: an archive hour, or a column with no level answered. Compare the top with
the **Elevation (ft)** column: a summit above it stands clear of the layer.

The caveats on the deck hold for the top as well, and one weighs more: the
levels above 850 hPa stand 1,100 to 2,000 m apart, so the top of a layer that
ends between two of them is interpolated rather than seen.

### Cloud deck on the map

The **Cloud deck** layer draws those two numbers, the deck and its top, on the
ground for one hour. It sends Open-Meteo nothing, since every analysis already
holds both for each destination and hour. Your browser works the picture out:

1. The deck and the top are interpolated between destinations, each weighted by
   its distance squared, so the nearest counts most. Destinations with a dry
   column that hour take no part in the heights.
2. A destination speaks for 30 km around it. Further from every one of them,
   nothing is drawn.
3. The ground's height comes from the elevation tiles the relief reads
   ([Elevation and imagery](#elevation-and-imagery)), to zoom 12. Ground between
   the deck and its top is drawn as fog and ground under the deck in a paler
   grey, both solid. Each edge fades over 350 ft, because neither height is known
   to the foot.
4. The picture ends where about half of the nearby destinations are dry: it is
   solid where six in ten are in cloud, and gone where six in ten are not.

So read it as the shape of the cloud near your destinations. Two summits 30 km
apart can have a pass between them with weather of its own, and nothing here
sees it. Over open sea the elevation tiles stop and the ground is taken as sea
level. Where a tile fails to load for any other reason nothing is drawn, since a
guess at the ground could put cloud on a summit that stands above it. Record:
[0435](architectural-decision-records/0435-a-cloud-deck-layer-drawn-from-the-report.md)

## The score

The Bluebird score is the app's own arithmetic over the forecast, not a number
any provider publishes. It is worked out in your browser from the hours an
analysis already fetched, so it costs no request and it changes the moment a
forecast does. [Bluebird Score](BLUEBIRD_SCORE.md) is the whole rule: what
each reading costs, how daylight and the trip length pick the hours, and
sixteen examples worked through.

In short, every daylight hour starts at 100 and loses points for cloud, wind,
cold or heat, precipitation and poor air. A serious problem takes 70 and a
dangerous one all 100. The score is the average of the best stretch of
daylight as long as your trip, 8 hours unless you pick another.

What it inherits from the data on this page:

- **Visibility is the cloud deck's caveats again.** The deck and its top are
  found on pressure levels that stand 1,100 to 2,000 m apart above 850 hPa
  ([Cloud deck](#cloud-deck)), so a thin layer between two levels can be
  missed, and the top of one that ends between them is interpolated.
- **An archive window has no cloud deck**, so visibility costs its hours
  nothing and reads `N/A` on a card.
- **Air quality reaches about five days** ([Air quality](#air-quality)), so
  the hours past that are scored without it.
- **Wind and temperature are the free air at the destination's elevation**
  ([Open-Meteo](#open-meteo)), the same numbers the table prints.

## Nominatim

The map search box queries only when you press Enter, and that is a policy
requirement rather than a design preference. Nominatim's
[usage policy](https://operations.osmfoundation.org/policies/nominatim/) caps
callers at roughly one request per second and explicitly forbids autocomplete,
which a search-as-you-type box violates by construction. The same policy
requires an identifying `User-Agent`, a header browsers refuse to let a page
set, which is why this one lookup is proxied through Bluebird Forecast's server instead
of running in your browser the way the weather fetch does. The policy also asks
callers to cache results, so the server keeps each answer for about ten minutes
and a repeat of the same search is answered without asking Nominatim again,
from whichever pod it lands on while the database is up. With the database
the server spaces its calls 1.2 s apart in one queue for all its pods; without
it each pod keeps 10 s between its own, so ten pods still stay under the policy
(#760, [record 0181](architectural-decision-records/0181-shared-limits-and-nominatim-intervals.md)). A
search that has not finished in ten seconds, or that comes back as something
other than Nominatim's JSON, is reported as a failed search rather than left
waiting.

## Map tiles

The basemap is OpenFreeMap's vector tiles, fetched straight from
`tiles.openfreemap.org` by your browser: the style document, its TileJSON, the
tiles, the glyphs and the sprites all resolve to that one host, which is the
only basemap origin the page's Content-Security-Policy allows. OpenFreeMap
publishes no quota and asks for nothing but a credit. Its style declares one
for its one source, `OpenFreeMap © OpenMapTiles Data from OpenStreetMap`,
which the app rewrites as the style loads into three: `OpenFreeMap`,
`© OpenMapTiles` and `© OpenStreetMap contributors`. A credit on the map
wears a © only where its provider asks for one (record
[0453](architectural-decision-records/0453-every-credit-on-the-credits-card.md)). A phone
keeps the credits behind an ⓘ, so the welcome message carries OpenStreetMap's
for a first visit (record
[0432](architectural-decision-records/0432-the-credits-read-as-one-set.md)). The tiles
carry OpenStreetMap data under the ODbL, which is why that credit links to
OpenStreetMap's copyright page.

Until #760 the same tiles were also what a drawn area's peaks and lakes were
searched from, and the first source of a pasted coordinate's elevation. The
server's own copy of OpenStreetMap answers both now
([above](#openstreetmap-and-overpass)), so no search reads a tile. Beyond
drawing the map, the app reads the tiles for the clicked labels below and for
the glacier the snow card names ([Snow depth](#snow-depth)).

A click on the map reads the same tiles, so it costs no request: a peak comes
from the `mountain_peak` layer, a lake from `water_name`, and a city, town,
village or hamlet from `place`. Trailheads and crags do not come from the
tiles. No tile carries a trailhead, and the `poi` layer drops OSM's
`climbing=` tag, so a crag and a single route look the same there and a crag
mapped as a relation is missing. So the map draws both as markers of its own
from zoom 11, read from the server's copy of OpenStreetMap
(`GET /api/landmarks`), and a clicked crag is a crag, with the type and link a
polygon search gives it. The tiles' own climbing labels, which
[record 0157](architectural-decision-records/0157-places-and-climbing-labels-are-selectable.md)
made selectable, are no longer drawn. A deployment without the database draws
no trailhead or crag markers. Record:
[0180](architectural-decision-records/0180-trailhead-and-crag-markers-from-the-places-table.md)

If the style document cannot be fetched, the map stays blank and an error under
Analyze says the map could not load. The page asks for the style again each
time the browser reports it is back online, and the error clears once the
style arrives. Only the style counts: a tile, glyph or sprite that fails leaves
a gap in a map that otherwise drew, and says nothing.

### Elevation and imagery

The Topographic, Shaded relief, Slope angle, Cloud deck and Satellite rows, and
the 3D terrain, read tiles the browser fetches itself from three more keyless
hosts (#799). None of the six asks for anything until it is switched on, or,
for the elevation, until a card reads the ground under its point (#832).

**Elevation is Mapterhorn's**, one model behind the contours, the relief, the
slope angle, the cloud deck and the 3D terrain. It is Copernicus GLO-30 at 30 m everywhere,
with finer national surveys stitched in where a country publishes one. 30 m is
enough for a ridge and a valley, and too coarse for a
gully or a cliff band. Past the zoom a region's survey reaches, a tile answers
404. The contours ask for nothing past zoom 12, which the 30 m fill holds over
all land, and stretch those tiles further in. The relief, the 3D terrain and
the slope angle read finer tiles where they exist, to zoom 16, and where a
finer tile is missing they stretch the finest one that is, smoothly, so a
survey's edge leaves no hole. Open ocean has
no tile at any zoom. The data is licensed per source, mostly CC BY 4.0 and US public domain,
and Mapterhorn asks for one credit, `© Mapterhorn`, linked to its attribution
page. Its privacy policy says it keeps each request's IP address, referrer and
user agent for up to 30 days.

**The contours are traced in your browser** from those same tiles, by
maplibre-contour, and converted to feet. A line is where the model puts that
height, so it can stand a little off a mapped trail or a lake shore, and its
height is the model's, not a surveyed point's. A cell is 30 m across at its
coarsest and holds one height, so a summit narrower than that can top out
under the elevation its OpenStreetMap label carries, and the highest line round
it can read one interval short. Use the label for the summit and the lines for
the shape of the ground around it.

**The slope angle is worked out in your browser** from the tiles the relief
and the contours already fetched. Each pixel's slope is the height difference
to its neighbours east and west and north and south, over the ground between
them at that latitude. A pixel on a tile's edge reads its neighbours from the
next tile, so a band does not break along tile boundaries. It is painted in
CalTopo's bands, the avalanche world's, from 27 degrees up (record
[0248](architectural-decision-records/0248-slope-angle-from-the-shared-elevation.md)). Zoomed in
past 12, it reads the finest tile Mapterhorn has, to zoom 16: lidar where a
US survey has it, as around Issaquah, 10 m-class elsewhere in the United
States, finer in the Alps, and the 30 m fill everywhere else. Where a
finer tile is missing it falls back a zoom at a time to 12 and remembers the
miss, so it asks once. It inherits the model's limits: a slope is measured
over two pixels, about 13 m over Rainier from the US survey, 7 m over the
Alps, and 26 m from the 30 m fill at Rainier's latitude, twice that at each
zoom out. A cliff band or a gully narrower than that is averaged with the
ground beside it and reads gentler than it is. Past zoom 16 the shading is
stretched, not worked out again. It is a planning picture, not a measurement
of the slope you will stand on.

**A card reads one pixel of the same tiles** (#832): a ranked marker's, a
clicked label's, a neutral dot's and a clicked spot's. It reads the slope
worked out as above, and the way the slope faces, from the finest tile
Mapterhorn has under the point, whatever the map's zoom. So a card can name a
steeper band than the shading shows under the pointer when you are zoomed out,
because the shading there is painted from a coarser tile. The elevation on a
destination's card stays OpenStreetMap's; only a spot clicked on bare map, which
has none, shows the tile's height. A destination's point is OpenStreetMap's
too, and a summit's sits where the ground turns over. Measured on 2026-10-31
at 36 summits around Mount Rainier, reading the point and eight points 15 m
from it: 27 read at least 15 degrees steeper somewhere within those 15 m than
at the point, and 32 faced opposite ways (Whitman Crest reads 4° N at its
point and 17° to 51°, NE or SW, around it). Trailheads swing less, by 18
degrees at the median of 14, and lakes read flat or nearly so, since the model
flattens water.
The map credits Mapterhorn from the moment it loads, since any card
may read it (record
[0253](architectural-decision-records/0253-slope-on-every-card-and-the-spot-card.md)).

**Imagery is two sources, one picture.** Over the United States and its
territories it is USGS's NAIP aerial photography, to zoom 16, in the public
domain. NAIP is flown in summer with the leaves out, in the 2017 to 2021
seasons, so it shows no snow you could plan on and nothing that has changed
since. Everywhere else it is EOX's Sentinel-2 cloudless mosaic,
one cloud-free picture of the year at 10 m per pixel. Its tiles stop adding
detail at zoom 14: a zoom 15 tile differs from its zoom 14 parent, stretched,
by 1.7 to 3.2 points of 255 on average, where a zoom 14 tile differs from its
own parent by 8.7 to 12.6 (measured 2026-10-27 over a forest, a town and a
range in Washington, British Columbia and the Alps). So the map asks EOX for
nothing past 14 and stretches what it has. The 2025 mosaic is under
CC BY-NC-SA 4.0, as every vintage from 2018 on is, so it is free for
noncommercial use only. Neither is a recent pass: each is a still of the
ground as it was, not of the conditions on it.

While the layer is on, the map's corner credits the two by short name, `USGS`
and `EOX Sentinel-2 cloudless`, each linked to its provider. The full line each
asks for is in [NOTICES.md](../NOTICES.md), and the data sources list names
and links both. EOX's own wording asks for its full line in the map; the
maintainer chose the short names on 2026-10-28 to keep the corner short.

The two draw as one layer at the row's opacity, EOX everywhere with USGS over
it, both over Liberty's land and water fills and under its roads, trails and
labels and under the relief and the contours (record
[0250](architectural-decision-records/0250-layers-palette-and-base-map-opacity.md)). Liberty's
buildings, which it draws over its roads, fade by the same level instead. The
trails wear a light casing over it, because their brown reads 1.69:1 on a
forest (record [0243](architectural-decision-records/0243-map-reads-on-a-dark-ground.md)), and from
50% up the contour lines turn light on a thin dark edge, because their brown
reads 1.25:1 there. USGS draws from zoom 13 up, and only over a box from American Samoa to
the Arctic and the Aleutians to the Virgin Islands. Both limits are its cache's, measured 2026-10-27:

- **Below zoom 13 it fills the land outside its coverage with white.** Zooms 9
  to 12 answer opaque white JPEGs over British Columbia, Ontario and Sonora,
  which would paint over EOX. Zoom 8 and under are a coarse world mosaic, not
  NAIP. From zoom 13 the edge of its coverage is a transparent PNG and beyond
  it a 404, which MapLibre leaves empty, so EOX shows through. Below 13 EOX
  alone draws everywhere, which costs nothing: a screen pixel there is already
  coarser than EOX's 10 m. The seam where USGS stops shows as a straight tile
  edge where the two pictures' colours differ.
- **Outside the box every tile is a 404**, about 30 a screen over the Alps,
  each one logged in the browser's console. Its service metadata states the
  whole world as its extent, so the box is drawn from where tiles were found
  instead. Guam, the Northern Marianas and the western Aleutians have USGS
  photos too, but lie past the antimeridian, where one box cannot reach them
  without the whole Pacific, so they get EOX's.

A tile host that fails, rather than answering 404, is asked again each time
the browser reports it is back online, as the pod's overlays are. A tile
failure carries no `Retry-After` to wait out and, like a failed basemap tile,
says nothing on screen: the roads and labels still draw, and over the United
States so does the other picture.

## Wildfires

The optional perimeter overlay and the proximity warnings on result rows both
come from NIFC's WFIGS service. The warnings run with every analysis whether or
not the overlay is switched on, and measure to the fire perimeter rather than
its centroid, because a large fire's centroid can sit many miles inside its own
edge. The warnings read the perimeters that stand today, whatever window was
analyzed: a report on past dates flags the fires mapped now, not the ones that
burned during those dates.

Both read from **Bluebird Forecast's copy of the dataset, not from NIFC directly**. The
server holds one snapshot of every active perimeter in the country and refreshes
it on a timer, one pod for every pod since #760, so the number of requests
reaching NIFC is a fixed handful per hour no matter how many people are looking
at maps or how many pods serve them, and no visitor's warning depends on a
request of their own succeeding.

That indirection exists because of how the upstream quota works. NIFC meters a
**request quota belonging to its own ArcGIS organization**, shared by
every consumer of this public dataset, so it can be exhausted by traffic that
has nothing to do with Bluebird Forecast. It rejects over-quota queries in an unusual
way: HTTP 200, with the refusal in the response body, so nothing about the
status code says anything went wrong. When each browser asked NIFC for itself,
that made warnings appear and vanish between one analysis and the next, on a
resource nobody involved could see or influence.

Perimeters are served **past their refresh deadline** when NIFC is unreachable,
rather than expiring into nothing. A perimeter mapped an hour ago still answers
a ten-mile proximity question correctly, so withholding it would trade a good
answer for no answer. **That tolerance ends at 24 hours.** A copy older than a
day is a picture of a different day, so past it the server answers as it does
before its first fetch: the overlay draws nothing and the fire check reports
itself unavailable. The same limit applies to smoke, avalanche danger and closures below
([record 0077](architectural-decision-records/0077-snapshot-max-stale-24h.md)). The overlay does not
show the copy's age before that point.

A fire's section on a card dates the perimeter: its small print, **NIFC:** and
a date, is when NIFC last surveyed that incident, which is a fact about the fire and not about Bluebird Forecast.
It routinely runs days old on a fire that is burning right now, which is normal
for a surveyed product and not a sign of stale data on this end. If you are
calling the API directly, the response also carries `fetched_at`, saying how
current the copy itself is; see [API.md](API.md#wildfire-perimeters).

WFIGS is the authoritative national dataset and it is **United States only**:
the layer's row in the Layers menu grays over a view wholly outside it. The
API publishes what that means as a `coverage` geometry riding every
`/api/wildfires` response (a coarse US outline, biased slightly outward,
split at the antimeridian for the Aleutians) and again under `coverage` in
`GET /api/capabilities`, and the app compares every analyzed destination
against it, row by row. A destination outside coverage reads `N/A` in the table's
**Hazards** column where nothing else warns, and in the **Wildfire (mi)**
column of a downloaded CSV, so a missing warning is never mistaken for a clear
check (a dash in the table, a blank cell in the file), while a covered
destination in the same table keeps its real answer. The outline is
coarse to roughly ±50 km, so a trip hugging the border may read as covered
from just outside it; the bias errs toward keeping a real US warning over
silencing a Canadian false one.

Both features remain best-effort, and a failed check is not silent. Every
row's **Hazards** cell with no other warning reads `N/A` with the reason as its
hover text, a warning under Analyze says NIFC is unreachable, and a downloaded
CSV writes `N/A` in every ranked row of its **Wildfire (mi)** column rather than
leaving it blank. Reaching that state now requires that no fetch has completed
yet, or that every refresh has failed for a day, rather than a single unlucky
request. A blank cell in that column means the check ran and found nothing
within the radius; `N/A` means the destination was not checked. The distinction matters more in a file than on
screen, because a file is read later, somewhere else, with nothing beside it to
say the check never happened. Perimeters are a surveyed product with reporting
lag, so read them as where a fire has been mapped, not where it is burning right
now. For decisions about an active incident, use
[InciWeb](https://inciweb.wildfire.gov) and the responsible agency.

## Fire activity

The optional fire activity layer draws the satellite fire detections NASA's
**Fire Information for Resource Management System** (FIRMS) publishes. A
detection is one pixel that was hot when a satellite passed: 375 m across for
the VIIRS instruments on NOAA-20 and NOAA-21, 1 km for the MODIS instruments on
Terra and Aqua. It says something was burning there at that moment. It is not
a fire's outline (the wildfire perimeters above are that): a large fire shows
as a cluster of pixels along its active edge, not as its burned area.

**It is about 3 hours behind the pass.** FIRMS publishes a detection about 3
hours after the satellite saw it, and each satellite passes a given place about
twice a day. So the newest starburst can be hours old, and a fire that started since
the last pass is not on the map. A star's section on a card ends with when the
app last fetched the detections, **NASA FIRMS:** and a time, which says how
current the copy is and not when the satellite saw it; that is the
**Detected** row above it.

**False alarms happen.** Anything hot enough looks like fire from orbit: gas
flares, industrial roofs, volcanoes, and sun glint off water or metal. FIRMS
grades each detection's confidence, and the layer drops nothing for it, so a
lone star over a refinery is probably the refinery.

**Cloud and smoke hide fire.** A pass under cloud sees nothing below it, so an
empty map means no detection, not no fire.

**Colour is age.** A star is red under 12 hours old, orange from 12 to 24 hours
and yellow from 24 to 48, measured against your own clock, so it changes colour
while the map is open. Nothing older than 48 hours is drawn. The layer draws
nothing below zoom 5, where a view can hold a continent's fires.

FIRMS's files carry no CORS header, so the browser cannot read them. Bluebird
Forecast's server fetches the three global 48-hour files (NOAA-20, NOAA-21 and
MODIS, 27.7 MB together on 2026-10-27) every hour, FIRMS's own cadence (one pod
for all of them while the database is up), and answers the map's view from
that copy. A copy is served through a failed refresh for up to 24 hours, like the
perimeters; past that the layer is empty until FIRMS answers again. Suomi NPP's
VIIRS feed ends on 2026-11-02, so the layer reads two VIIRS satellites, not
three. The geostationary GOES detections are left out: they are 2 km
pixels every few minutes, a different picture. See
[API.md](API.md#fire-detections) for the route, and
[record 0246](architectural-decision-records/0246-fire-activity-from-firms-files.md) for why it is
built this way.

## Smoke

The optional smoke overlay comes from NOAA's **Hazard Mapping System**, and the
first thing to know about it is that it is not a model. Analysts at NOAA look at
GOES satellite imagery and trace the visible smoke by hand, classing each plume
Light, Medium or Heavy. Roughly two passes land per day, the first around late
morning Eastern.

That has three consequences worth reading the layer with.

**It is observation, with a lag.** A plume states the window of imagery it was
traced from, which a card's smoke section ends with, and that window can be hours behind now.
There is nothing here to animate, and the map timeline does not claim it.

**It is a column of air, not the ground.** A satellite sees smoke from above, so
a plume overhead can mean a hazy sky and perfectly breathable air, or smoke
sitting in the valley you are walking into. The two look identical from orbit.
The AQI columns in the results table are what measure air at the surface; this
layer answers where the smoke is, not what it is doing to you.

**Density is relative.** Light, Medium and Heavy are an analyst's judgement of
optical thickness in the imagery, not a concentration in any unit. They draw as
three opacities of one grey for exactly that reason: the encoding is "more" and
"less", which is what the source actually says.

HMS publishes one dated file per day and Bluebird Forecast's server fetches it, for the
same reason it fetches perimeters (one caller instead of one per visitor)
though the pressure is milder here, since NOAA serves these off a plain file
server with no quota to exhaust. What the server buys instead is the date
arithmetic: before the day's first pass lands, that file does not exist yet, and
the fetch falls back to yesterday's analysis rather than reporting an outage.
The response says which date it served under, so the fallback is visible rather
than silent; see [API.md](API.md#smoke-plumes). A copy is served through a
failed refresh for up to 24 hours, like the perimeters; past that the layer is
empty until NOAA answers again.

Coverage is North America, Hawaii and the Caribbean, in NOAA's own words, which
is what HMS analyzes. Elsewhere the layer is empty, and empty means "not
covered" rather than "clear air", which is why the Smoke row in the Layers menu
grays over a view wholly outside that domain (`SMOKE_EXTENT` in
`frontend/src/utils/smoke.ts`, drawn wide on purpose: the edge of an
analyst's product is where the analysts stop looking).

## Avalanche danger

The optional avalanche danger layer, and the column it adds to the results
table, come from **avalanche.org**, which gathers the daily forecasts of the
avalanche centers of the United States. **It is not safety advice, and Bluebird
Forecast is not a tool for deciding whether a slope is safe.** Read the full
forecast from your local avalanche center at
[avalanche.org](https://avalanche.org) before every trip. The app makes you
agree to that before it shows a single rating.

**A rating is for a zone, not a slope.** A zone can be a whole range. The center
rates it as a whole, and the aspects and elevations that make a slope dangerous
are in the forecast's text, which this layer does not carry. Every rating links
to it.

**A rating is the highest the center gives the zone that day.** Most centers
rate the alpine, the treeline and the ground below it apart. avalanche.org's map
carries one number a zone, and so does this one.

**A rating ends.** Most hold for about a day. Past the end the center gives, the
map, the cards and the table all show the zone as unrated, until the server has
the next forecast. The Northwest Avalanche Center starts its next ratings the
minute the last ones end, 6 PM, and the server asks every five minutes, so its
zones can stand grey for a few minutes once a day. The table's **Hazards**
label follows the rating in effect now, whatever window you analyze, and opens
the section that says when it ends. A downloaded CSV's **Avalanche danger**
cell names the rating in effect when you download and the day it ends, such as
`Considerable until Dec 30, 2026`, because a file is read after a rating stops
holding.

**No rating is not Low.** Centers stop rating out of season, and some publish
information with no rating at all. Those zones are grey on the map and say
**No rating** on a card and in the table. So does a zone whose center gave
no end to its rating, since nothing would say when to take it down. A place in no
center's zone reads `No coverage`, and a check that failed reads `N/A`.

Bluebird Forecast's server fetches every zone in one request and keeps the copy
for every reader, so it can be up to five minutes behind a forecast that was
just published. A copy is served through a failed refresh for up to 24 hours,
like the perimeters, and a rating inside it still ends when its center said.

Coverage is the United States, and only where a center forecasts: the mountain
west, Alaska, the Adirondacks and Mount Washington. The row in the Layers menu grays over a
view that holds none of their zones (`AVALANCHE_EXTENTS` in
`frontend/src/utils/avalanche.ts`, one box a center, measured 2026-12-18, so a
center that joins needs a line there). Canada's forecasts are Avalanche Canada's,
and are not here. Record:
[0469](architectural-decision-records/0469-avalanche-danger-behind-an-agreement.md)

## Closures

The two optional closure layers come from three regions of the **US Forest
Service**. The **Pacific Northwest Region (Region 6)** publishes its fire
closure orders as one ArcGIS feature service in three parts: area closures as
polygons, closed trails and roads as lines, and closed trailheads and other
sites as points. The **Southwestern Region (Region 3)** and the
**Intermountain Region (Region 4)** publish area orders only, as polygons. One
layer draws the polygons of all three regions. The other draws Region 6's lines
and points together, because a closed trailhead is a closed way in, and it
belongs beside the trail it serves.

**Coverage differs by layer.** The area layer covers Arizona and New Mexico
(Region 3), Nevada, Utah, southern Idaho and western Wyoming (Region 4), and
Oregon and Washington (Region 6). The trail layer covers Oregon and Washington
only, because the other two regions publish no trails or sites. Neither feed
says anything about California, Colorado, Montana, northern Idaho, or eastern
Wyoming. The API publishes the coverage as a `coverage` geometry on every
`/api/closures` response, one per layer: coarse outlines biased about 0.2°
outward on land so a trailhead on a border is never left out. Three places are
exceptions. Along the Snake River the line runs tight between Clarkston and
Lewiston, where two towns face each other across the water. In Wyoming it
follows the Continental Divide, because east of the divide is the Shoshone
National Forest, which is Region 2. In Nevada it leaves out two Region 5
areas: the White Mountains around Boundary Peak, which are the Inyo National
Forest, and the Nevada shore of Lake Tahoe. Outside the outline the app reports
`N/A` rather than clear, because no order there is a fact the feeds cannot
state. When one of the Region 3 or Region 4 feeds fails, the server keeps
serving the other regions, and the area outline leaves out the failed region
until a later refresh reaches it, so a row there also reads `N/A`. The `N/A`
hover says only that the row is outside the area the closure data covers, and
names no state: the outline takes in only part of Idaho, Wyoming and Nevada,
and loses a region whose feed failed, so any list of states would be wrong
about one or the other.

**A cleared row means no Forest Service order, not open ground.** The outline
is drawn around states, and the feeds hold the Forest Service's own orders and
nothing else, so inside the outline there is ground the check cannot see. A
destination there reads the dash, the same as a national forest peak the check
really cleared:

- **National parks and monuments.** The National Park Service closes its own
  ground, and none of that reaches these feeds. A ray cast against the live
  outline on 2026-10-01 put Mount Rainier, Eldorado Peak (North Cascades),
  Mount Olympus, the Crater Lake rim, Grand Teton and Angels Landing (Zion)
  inside it with no order holding them.
- **State land**, such as Washington DNR ground: Mount Si read the dash the same
  day.
- **BLM land and tribal land**, which the outline takes in across Nevada, Utah,
  Arizona, New Mexico and eastern Oregon.
- **The Canadian strip.** The 0.2° outward bias reaches into British Columbia,
  so Slesse Mountain reads the dash although no US agency closes it. The bias
  stays, for the border trailhead reason above.
- **Anything but a fire closure in Oregon and Washington.** Region 6's feed is
  its fire closure orders, so a road washout, a wildlife closure or a
  construction closure there is not in it.

Telling those apart would take a land ownership layer, which the app does not
have. Until it does, read a dash as "no Forest Service order found", and check
the land manager's own closures for anything outside a national forest.

**Regions 3 and 4 publish every standing order, not closures.** Their feeds
hold every order a forest has in force: fire restrictions, motor vehicle
rules, float permits, and closures. The order's type does not say whether you
may enter: Region 4 files "Reckless Driving" and "Bridge Load Limits" as
"Safety Closure". So Bluebird Forecast keeps an order only when it closes an
area to entry. That is true when its legal citation names 36 CFR 261.52(e) or
261.53(e), the rules against "going into or being upon" an area, or when its
name or description says entry is prohibited. A sentence that prohibits entry
"without a permit" describes a permit rule, not a closure, so it does not
count: Region 4's float permit on the South Fork of the Salmon River is one.
Many orders cite paragraph (e) for something narrower than a person on foot,
and their own words then overrule the citation as well: an order whose type or
name makes it a motor vehicle order or a Stage 1 or Stage 2 fire restriction,
and a sentence that limits entry to a motorized vehicle or to ground "when
posted". A Stage 3 fire closure is the other way round: its type alone makes it
a closure, because Stage 3 keeps the public out of the area it names, and
Region 4 files its fire area closures that way with neither a citation nor the
entry words. A sentence in it that limits entry by a permit, a vehicle or
posted ground still keeps it out. One
order no rule over its words can catch is left out by its number: the Payette
National Forest's abandoned mine order closes the posted mine openings, and
its outline is the whole forest. The feeds carry no status, so an order is
live when nobody rescinded it, its start date has come, and its end date, if
it has one, is still ahead, all judged against today, like the closure check
below. An order a forest filed for next season is not drawn until it starts.
Measured 2026-10-01, Region 3 had 90 live orders and 30 passed; Region 4 had
190 and 5 passed, three of them Stage 3 fire closures on the Boise National
Forest. The two feeds are read in two steps: first
the text of every live order, then the shapes of the ones that pass. The
shapes are the cost: Region 4's live orders are 29.9 MB at full resolution,
and Region 3's are 5.5 MB, almost all of it orders that close nothing. A test on
text can be wrong both ways, so read the order itself.

**Region 6's status is trusted as published.** Each Region 6 order carries a
status, a start date and an end date. The status is maintained by hand at the forest offices,
and Bluebird Forecast shows every order the Forest Service marks active, whatever its
dates say. So an active order can carry an end date that is already past.
That is why a closure's section states its dates bare, **US Forest Service:**
and the two dates, and never calls the order active:
they are the span the order states, not a claim that it stands today.
Measured 2026-09-30: the Eagle Creek area closure on the Mt. Hood National
Forest ended 2026-07-07 by its own date and was still listed as active. A
date filter here would hide an order the Forest Service still stands behind,
which is the worse mistake. Read the order itself for the details.

**A closure's section gives the order's type, in the region's own words.**
Regions 3 and 4 file a type with every order, and the section shows it as filed
in amber under the order's name,
such as `Safety Closure`. That type is the forest's label and not a finding,
for the reason under **Regions 3 and 4 publish every standing order** above.
Region 6's feed is fire closures alone and names the fire (measured 2026-10-16:
12 of 13 active areas, 891 of 901 lines and 172 of 172 sites), but the order's
own name already says it, as in `Little Giant Fire Closure`, so a Region 6
section has no line.

**The link is often missing.** Each order can carry a link to its page on
`fs.usda.gov`, and most trail segments do not: 629 of the first 1,000 lines
carried none (2026-09-30). Some area closures carry no acreage either. Nothing
here fills in either gap.

The server fetches all three regions and holds them, the way it holds wildfire
perimeters: one copy for every server pod rather than one fetch per visitor, because the
quota belongs to the Forest Service's ArcGIS organization and is shared with
every other consumer of its public layers. It refreshes every 30 minutes, since
the orders are edited by hand a few times a week, and it keeps serving the last
copy it has when the Forest Service is unreachable, for up to 24 hours, like the
perimeters. Past that both layers are empty and the closure check reports
itself unavailable until the Forest Service answers again. One refresh is eleven
queries: five for Region 6 and three for each other region. Trails and areas come at two
fidelities from one fetch: a copy simplified to about 56 m, the same
tolerance the wildfire overlay uses, is the default, and API callers can ask
for the full geometry. Measured 2026-09-30, the trail lines are 5.8 MB at full resolution
and 1.4 MB simplified, and the areas of all three regions are 3.0 MB and
0.25 MB. See [API.md](API.md#closure-orders).

**The closure check is a polygon test and nothing else.** A destination is
flagged when it stands inside the outer ring of an active area closure. It is
not flagged for standing near one, and a closed trail or trailhead does not
flag the summit it leads to, because other routes can still reach it. Holes in
a closure are ignored, for the wildfire check's reason: open ground inside a
closure is still reached through closed ground. The check reads the
simplified copy, since about 56 m of simplification moves a boundary only for a
destination standing on the line, whose reader reads the order either way. It
runs once per analysis over the whole candidate field, beside the wildfire
check, and it reads the orders in force today, whatever window was analyzed: a
report on past dates flags today's closures, not the ones that stood then. A
row the check runs on and finds no order holding reads the dash, which means
what the paragraph on cleared rows above says and no more. In
the table's **Hazards** column, a row outside the area layer's coverage reads
the dash too, since most of the country is outside it, and the Area closures
row in the Layers menu shows where the check reaches; the file's **Closure**
column writes `N/A` there rather than clear. Every row with no other warning
reads `N/A` when the Forest Service is unreachable. Sorting by Hazards puts a
row with no warning last in both directions, because no answer is not an
answer to rank.

The orders are the work of a US government agency, and so in the public
domain; the feature services carry no license of their own. They are a legal
notice, not a trail report. For the order that binds you, read it
on the Forest Service's site or call the ranger district.

## Rain radar

The optional radar overlay is the **NEXRAD base-reflectivity mosaic**, served as
raster tiles by the Iowa Environmental Mesonet at Iowa State University. It is
the one layer in Bluebird Forecast that is a measurement rather than a forecast:
everything in the results table is a model's opinion about the future, and this
is where rain was actually falling in the last hour.

The tiles go straight from IEM to your browser rather than through Bluebird Forecast's
server. They are keyless, CORS-open, and cached for five minutes at the edge, so
there is nothing for the server to hold that the browser would not fetch anyway.
IEM asks only that applications with thousands of simultaneous users arrange
their own hosting, which an off-by-default toggle on a hobby-scale site
respects.

The loop is **six frames spanning 50 minutes**, ten minutes apart. Frames are
addressed as "ten minutes ago", "twenty minutes ago" and so on rather than by
timestamp, which is the form the service documents, and that is why the timeline
reads out a relative time: the capture moment is only known to within the step.
Two consequences follow. Adjacent frames occasionally resolve to the same
mosaic, when the radars happened not to run between them. And because the
offsets are relative to when a tile is requested, panning mid-loop can pull
slightly newer imagery into an older frame, which the loop's own refresh bounds.

The step is ten minutes rather than the mosaic's own five-minute cadence for a
reason that is about the map library, not the data. Each frame is its own raster
layer, and at twelve of them MapLibre's tile queue jams: measured against the
live service, six frames load, the seventh stalls partway, and the last five are
never requested at all, permanently, with every missing tile answering 200 to a
direct fetch. Six frames also halves the roughly 420 tile requests a full loop
sends to a donated server, which is its own argument.

Coverage is wherever the WSR-88D network has a radar: the contiguous states,
Alaska, Hawaii, Puerto Rico and Guam. IEM describes the composite as CONUS and
its grid is one, but the tiles paint past it (probed 2026-10-07: the tiles over
Anchorage, Honolulu, San Juan and Guam each carried echoes, and those over the
open Pacific, Korea, Bermuda, Iceland and Europe were the same empty image).
`RADAR_EXTENTS` in `frontend/src/utils/radar.ts` holds those five areas as
coarse boxes, and the Layers row grays over a view none of them touches.
Reflectivity is not a rainfall rate:
it is what the radar echo measured, which hail, bright-band melting, and beam
blockage in mountain terrain can all colour. Read it as where the storm is, not
as how much water is landing on a summit.

**A click on an echo reads its reflectivity** (#737). IEM serves no value at a
point, but it does not need to: the composite is an 8-bit image whose 256
values each have a colour of their own, from -32 dBZ to 95 dBZ in half-dBZ
steps, and the tiles keep those colours exactly (measured 2026-10-16: 13,348
painted pixels over seven tiles, every one an exact palette colour). So the app
keeps a copy of each tile as the map loads it, and the card decodes the clicked
pixel of the frame on screen out of that copy, reporting the radar's own number
rather than a band read off a colour. Reading a tile already in hand is why the
card opens on the click and why the pointer can say where one will. The card names the echo by its strength: `Weak radar echo` under
15 dBZ, where birds, insects and ground clutter paint as readily as drizzle,
then `Light`, `Moderate`, `Heavy` and `Very heavy precipitation` at 15, 30, 40
and 50 dBZ, a common convention rather than a published NWS table.
"Precipitation" rather than "rain", because reflectivity cannot tell the two
apart.

The card's **rate is an estimate**: Marshall and Palmer's Z = 200 R^1.6,
the textbook relation for stratiform rain, read no higher than 53 dBZ, which is
where the NEXRAD rainfall algorithm stops too, because an echo past it is
usually hail. Without that cap the strongest cell measured, 59 dBZ, read 7 in
an hour. A rate the cap holds reads as a floor, `≥2.9 in/h`, from 53 dBZ up,
because the echo past it could be more rain or only hail and the card cannot
say which. The rate assumes rain, so under snow it is wrong, and even in rain
the true relation varies by storm. Under 15 dBZ it reads `N/A`, since an echo
that weak may be birds or clutter. The reflectivity is marked as a bound at the
composite's two ends, `≥95.0 dBZ` and `≤-32.0 dBZ`, since an echo past either
is encoded there. What the card cannot say at all: the wind (Doppler velocity
is per radar and only toward or away from it), what is falling, or how much has
fallen. It reads the frame on screen and says how old that frame is, as `now`
or minutes ago rather than a clock time: IEM publishes each frame's time, but a
tile can sit in its edge cache for five minutes, so a time asked for at the
click could be a frame off the picture.

**An open card follows the player** (#748). Each time the frame on screen
changes, the card reads its point again from the copy of that frame's tile, so
playback asks IEM for nothing, and the pointer over the map is decided again
where the mouse rests. A frame that painted nothing at the point reads
`No radar echo`, with `Rate: 0 in/h`, because the radar saw nothing falling
there, and `Reflectivity: N/A`; the card stays open, since the storm may be
back on the next frame. Every radar card has the same three lines, so it keeps
its height through playback, and it is always as wide as its longest name,
`Very heavy precipitation`, so it keeps its width too (#752). A frame whose
tiles arrive after the playhead lands on it is read again as they arrive.

## Snow depth

The optional snow overlay is the **NOHRSC National Snow Analysis**, produced by
the National Weather Service's National Operational Hydrologic Remote Sensing
Center. It is a model of the snowpack constrained by ground-based, airborne and
satellite snow observations, on a 1 km grid, and it is the best statement of how
much snow is on the ground that exists for the United States.

Like the radar, it is an **observation rather than a forecast**: it says where
snow lies now, not where it will lie. That is what puts the layer on the map
beside radar, smoke and fire, and it is why switching it on never asks you to
press Analyze again. The results table carries the same analysis as a column of
its own, read from a different source and described in
[The snow depth on a row](#the-snow-depth-on-a-row) below. The snowfall each
forecast expects over your window is a different number, described under
[Open-Meteo](#open-meteo).

**It updates four times a day**, at 20 minutes past 01, 05, 11 and 17 UTC. A
snow depth is therefore hours old at worst, which is the right resolution for a
thing that changes over days.

**Coverage is the coterminous United States**, with the analysis grid running a
little into southern Canada and northern Mexico. There is no Alaska, no Hawaii
and nothing outside North America. Outside that extent the layer draws nothing,
and nothing means "not analyzed" rather than "no snow". The Layers row grays
over a view wholly outside that extent for that reason, the way the wildfire
row does.

The images go **straight from NOAA to your browser** rather than through
Bluebird Forecast's server. The service has no cached tiles: it renders a PNG
per request, at the bounding box and size asked for, and it refuses caching
outright (`cache-control: max-age=0, must-revalidate`). So every pan is a fresh
set of renders, measured at about half a second each. Two things bound that
cost and neither is a proxy. The layer is off by default, and the tiles are
512 px rather than 256, which is four times less of NOAA's render time for the
same screen: a render costs the same whatever its size, because the time is
the render and not the pixels. A cache in the pod was considered and rejected:
it would make this service a tile server for a layer most visitors never switch
on, for a product NOAA already serves.

Read the depth for what it is. It is an analysis on a 1 km grid, so it is an
average over a square kilometre of ground that may run from a valley floor to a
ridge. On steep terrain the real depth at a point can be several times more or
less than the colour says, and a summit can hold snow the grid cell around it
does not. The bands are NOAA's own, in inches, and so are the colours: the map
draws NOAA's rendered image, so the legend has to be a key to that image rather
than to a palette of this app's own.

**Over a glacier the top band is ice, not this season's snow.** The service
holds the depth in meters and the legend classifies it in inches. The analysis
does not melt permanent snow and ice out, so the depth there increases year
over year. Measured on 2026-09-17 with the service's `identify` endpoint: the
summit of Mount Rainier holds 68.62 m and its northeast flank 45.34 m, both
far above the top band's 787 in, while a point on the Winthrop Glacier holds
6.45 m (254 in, the `197 - 295` band) and Paradise and Sunrise hold 0. That is
why a glaciated summit paints the top band in September. The depth over
permanent snow and ice is not a number to plan on.

**A card opened where the layer paints snow asks NOAA for the analysis there**
(#737), whether a click on the snow opened it or a marker, a label or a dot
standing on the snow did (#832), and its snow section shows the depth, the snow water equivalent and the time the analysis is
valid for, in your own time zone. The card opens at once, named for the band
the map painted under the click, which the app reads off its own copy of the
tile: NOAA's renders use exactly the legend's colours, so the pixel names the
band. `Light snow` under 9.8 in, then `Moderate`, `Deep`, `Very deep` and
`Extremely deep snow` from 9.8, 39, 98 and 197 in. The edges are NOAA's own
legend's, which are round centimetres (25, 100, 250 and 500 cm), so the name
and the colour cannot disagree; the words are this app's, since NOAA names its
bands nothing. They say how deep and nothing more, because depth is all the
colour knows: a record winter's snowpack and a glacier's carried-over depth
paint the same colours. The numbers then land in the card from NOAA's answer, and
they are the analysis's, not a reading of the colour. A value NOAA does not
give reads `N/A`, so every snow card has the same rows.

**On a glacier the card is titled `Glacier`** (#748), and keeps NOAA's numbers
under it. The test is whether the analysis cell under the click, a box of 1/120
of a degree around it, overlaps a glacier OpenStreetMap has mapped, read from
the basemap's own vector tiles at zoom 12 whatever zoom the map shows. The cell
rather than the point, because NOAA's number is the cell's; one zoom rather
than the map's own drawing, because the basemap draws Natural Earth's coarse
outlines at zooms 5 and 6, none at 7 and 8, and OSM's from 9, and OSM leaves
Mount Baker's summit dome out of its outlines, so a point test on the map read
the summit as bare ground. Measured 2026-10-16, the cell test read the
summits of Baker, Rainier and Hood, the cell west of Baker's summit and Camp
Muir as glacier, and Paradise, Mount Baker Ski Area and Timberline Lodge as
not, the same at every zoom from 10 to 14. A run within about half a kilometre
of a mapped glacier therefore reads as one, which is deliberate: NOAA's number
for that cell already carries the glacier's ground. Where OSM has mapped no
glacier the card keeps its depth word. The title names the place and not the
material, because the numbers are not ice either: Baker's summit read 834 in of
depth over 499 in of water, a density of 0.60, which is old, packed snow
(firn), where ice would be about 0.9. The glacier is read from a tile the
browser may not hold yet (400 to 770 ms measured), so on the first click in an
area the card opens with a bar where its name will be and takes its name with
its numbers, rather than a depth word that `Glacier` would replace a moment
later; a second click nearby is named at once. NOAA states neither unit, so both were read off its own
classification, which comes back beside each value: the depth is in metres and
the water in millimetres. The answer depends on the size of the box the request
describes, because the service resamples to the pixel that box implies: the
same Rainier summit read 52.13 m asked about with a continent and 74.58 m asked
about with a hundredth of a degree, and the 68.62 m above is the September
figure. The card asks with a hundredth of a degree, a pixel well inside one cell
of the 1 km grid, so it reads the cell under the click. A card carries a snow
section only where the map shows snow, because the painted pixel decides rather than the number:
0.02 m (0.8 in) came back unpainted although the legend starts at 0.39 in. Each
click is one request of about 0.8 s. The service sometimes answers an error
inside a 200, so that one shape of failure is asked once more; if NOAA still
cannot answer, the card keeps its name and says
`NOAA snow analysis failed. Try again later.` in place of the numbers.

### The snow depth on a row

The same analysis is also a **ranking metric**, read over the window like
every other one (issues #449 and #849). It comes from a different door: the
layer above is NOAA's rendered image, and the metric reads the numbers
themselves out of the daily SNODAS grids the server holds.

**A year of days, held by the server, not fetched per visitor.** NSIDC
publishes each day's SNODAS products as one tar, and Bluebird Forecast pulls
the **unmasked** snow depth grid out of it: 8,192 by 4,096 samples of big-endian
integer millimetres, 64 MiB once unpacked. The server keeps today's grid in
memory and writes every day of the last year to its database, but only at the
cells a place sits in: 181,417 of the grid's 33.5 million on 2026-11-12, which
is about 350 MB a year where the whole grid would be 24 GB. One pod at a time
fills it, newest month first, a few days a run at one NSIDC download every two
minutes, so a fresh database has the last weeks within a few hours and the
whole year in about twelve. After that a run is one `HEAD` for a day not
published yet, and a month past a year old is dropped. NSIDC refused the
cluster's address outright a day into the first fill, at more than three times
that pace, so a run that cannot reach it now waits longer each time, up to six
hours. The browser asks the server once per
analysis for every destination it forecasts, and the server answers out of its
own copy, so a 1,500-destination analysis costs NSIDC nothing.

**Each day of the window reads its own depth, and every day after the newest
reads the newest.** The numbers are the 06 UTC analysis of each day, and a
window's days are UTC days. The day's tar lands at NSIDC around 13:15 UTC, so
until then the newest day is yesterday. There is no forecast of snow depth worth
ranking on (see [Open-Meteo](#open-meteo)), so a window that runs past the newest
day counts each of those days as the newest depth: a trip next week ranks on
the snow there now. The Avg, Min and Max are then over every day of the window,
the column defaults to Max, a floor reads the Min and a ceiling the Max, as
they do for temperature. The chart draws each day's depth across its hours and
stops at the newest day rather than drawing the carried number, so it shows
only what was measured, and the map timeline holds the newest depth past it,
so a marker keeps the colour its column ranks it by. The forecast grid paints
nothing while it ranks, because no lattice cell is a place the server keeps.
Ranking on it with several forecast models selected is refused for the same
reason air quality is: one source answers, whatever model ranks the field.

**A coordinate far from every place reads the newest day alone.** The server
keeps days only at the cells its places sit in. A pasted coordinate in a cell
no OpenStreetMap place shares reads the cell of the nearest place within 150 m,
the distance a pasted coordinate is matched to its summit by, because a list
and OpenStreetMap can put one summit on either side of a cell edge: on
2026-11-21 Forbidden Peak's list coordinate stood 5 m from OpenStreetMap's and
read today alone. A coordinate with no place that close has no history: a window that reaches today reads
today's depth for today and every day after it, and a window that ends before
today reads `N/A`. A server with no database reads every destination that
way, which is why a PR preview shows `N/A` for a window in the past.

**The grid and the map layer cover the same ground.** Both run 24.1N to 58.23N
and 130.5W to 62.25W, which covers the contiguous United States, southern
Canada and northern Mexico, so a marker and the snow layer under it agree on
where the analysis exists. Outside that box, and over open water inside it, the
row reads `N/A` rather than zero: the destination was never analyzed, which is
a different statement from bare ground. A server that has not yet fetched a
grid reads `N/A` on every row and names no date. The 24-hour limit on the fire,
smoke and closure copies does not apply here: when NSIDC cannot be reached the
server keeps the last grid it has, and the date in the header says how old it
is.

**The colours are the layer's.** The markers and the cells wear NOAA's own
colours at NOAA's own band edges, so a marker and the layer drawn under it
turn at the same depth, and one legend row keys both.

**A file the server refuses means no snow depth that day.** Each day's archive
is checked before it is used: the download, the archive and each member inside
it have a size they may not pass, every number in the header must be a real
number, and the grid must be the shape the stored cells are numbered on. A file
that fails any of those checks is not read, and that day has no depth: the
chart has a gap there and the Avg, Min and Max are over the other days. A day
NSIDC still answers 404 for two days after it is the same. A window whose every
day is missing reads `N/A`. Another day's grid is never served in a refused
day's place, because it would read as that day's.

**The glacier caveat above applies to the column too, and it is the number a
reader is most likely to misread.** Over permanent ice SNODAS accumulates year
over year, so a glaciated summit reads hundreds of inches in every season. That
is old snow and firn rather than snow that fell this winter, and it keeps its
place in the ranking, so a glaciated summit can top a ranking on the deepest
snow. The table does not mark it: the deepest of those cells sit on the file's
ceiling and print `≥1,290`, and the snow card names the glacier for a clicked
point.

**1,290 in is the file's ceiling, not a measurement.** The depth member is
16-bit integer millimetres, so the largest depth it can carry is 32,767 mm,
which is 1,290.04 in; the header says as much (`Maximum data value: 32767`).
The model holds more than that over deep ice, and the file clips it: NOAA's own
map service reported 68.62 m at Mount Rainier's summit on 2026-09-16, where the
tar reads 32.77 m. On 2026-09-22 the grid held 13,128 cells with any snow, 202
cells at 400 in or more, and 86 cells sitting on the ceiling: Rainier, Baker
and Adams summits all read it, where St Helens, Hood and Eldorado read 0,
Shasta 2.9 in and Shuksan 10.3 in. So the app does not print the ceiling as a
measurement. A row there reads `≥1,290` on screen, in the marker popup and
in the downloaded file, which is the honest statement: at least this much, and
permanent ice. The API answers the plain number, `1290.04`; the mark is the
app's.

## The forecast grid

The forecast grid overlay paints the ranked metric across the area an analysis
covered, as a continuous field. It is the same Open-Meteo data as the results
table, asked for on a lattice of points instead of at destinations, and it is
worth being precise about what it is and is not.

**Two styles, both true, and the panel picks between them.** *Blocks* draws
each sample as its own square, which shows you where the samples are: the
model's real detail is something you can see and count rather than a number in
a legend. *Smooth* draws the space between them, which reads the way every
other forecast map reads. Each hides what the other shows, which is why neither
is the only option.

**Smoothing here is between model grid points, not between destinations.**
Bluebird Forecast refused a forecast raster once, on the grounds that blending
temperature between two summits across the valley between them invents numbers
in exactly the terrain this app serves. That objection was right about
interpolating between *destinations* and does not apply to a field between grid
points. Open-Meteo answers a coordinate with the value of the model grid cell
containing it, so sampling at the model's own spacing means neighbouring
samples are neighbouring grid cells, and what is drawn between them is
something the model already treats as continuous. Every meteorological renderer
draws it that way. The blocks style makes the opposite trade honestly: its
edges assert a boundary the model does not have, in exchange for showing you
exactly how many answers the picture rests on.

**The sample spacing is the claim, and the legend states it.** `Forecast grid   3 km`.
That number is the distance over which the picture is a drawing
rather than a measurement: within it you are looking at one forecast, and
between two of them you are looking at a blend. It comes from the finest grid
the chosen model publishes, which is the spacing at which asking twice can give
two different answers. Over a large area the samples are spread further apart
so a grid stays a few hundred requests rather than tens of thousands, and the
legend always states the spacing actually used rather than the model's headline
figure.

**There is no grid over archive hours.** A window older than the forecast
endpoint's own history is answered by the archive, which names no model and
reports a reanalysis on a coarser grid than any forecast model's finest figure
(see [History, and the boundary inside it](#history-and-the-boundary-inside-it)).
Sampling that at a model's pitch would paint real numbers at a spacing nothing
produced them at, and the legend would state that spacing as the claim. So the
overlay is out of play while such a report is on screen: its switch is disabled
rather than drawing a picture whose one stated number would be wrong. A window
that crosses the boundary is the same problem over half a report, so it is out of
play there too, and the row says why.

**A model's finest grid is not its resolution everywhere.** The seamless models
blend a fine regional grid into a coarse global one, so NOAA GFS is a 3 km model
over North America and a 13 km one over Nepal. Bluebird Forecast samples at the finest
figure the model publishes, which means that outside the fine region several
samples can land in one real grid cell and simply agree with each other. A flat
field is the honest picture of that: it is what "the model has one answer for
this whole area" looks like. The same goes for AQI, which comes from CAMS at a
much coarser grid than any of the weather models, so an AQI field is usually
smooth and featureless, and that is the data rather than a rendering artifact.

**The squares your destinations stand in paint first, from forecasts already
in hand.** Every other square is a request: a sample costs 2.6 of Open-Meteo's
weighted calls (16 weather variables and the 9 the cloud deck reads), so a full
grid of 600, the most a grid asked for until 2026-11-16, was 1,560, nearly three
minutes of the per-minute allowance the browser holds itself to, and the analysis
that just ran has usually spent the current minute. Replayed against that allowance (2026-11-16), the first square
used to wait about 60 seconds after any analysis over about 60 destinations.
A square a destination stands in needs no request, because the report already
holds that destination's forecast, so those squares paint the moment the layer
is on and the fetch skips them. It is the same field sampled at another point
inside the square: a lattice sample is the free air at the ground's height under
the square's centre, and a destination's forecast is the free air at its own
height, which is the ground's there too. A destination with no elevation of its
own, such as a pasted list's peak before its elevation arrives, was read at the
terrain height under it, the lattice's own rule, so it paints its square as
well; where several share a square, the one nearest its centre does. Over six peak lists the destinations
painted 15 to 30% of the squares; the rest fill in as the allowance frees. A grid
now asks for 300 squares at most rather than 600, so after the 100-peak Bulger
list the squares between the peaks take one wait of about a minute where they
took two or three, drawn 4.9 km apart rather than 3.5 km.

**The field can disagree with a marker standing beside it.** One 3 km grid cell
holds a summit and the valley floor below it, and the model answers for the
cell, not for either. A destination's own square paints its own forecast, so
the two agree there; the squares around it are forecasts for nearby grid points,
blended with their neighbours. Where a destination's square stands out from the
squares around it, what you are seeing is the resolution limit of the model
itself, which is the most useful thing a field can show you about a forecast.

**It covers where the analysis looked, not the whole map.** The lattice spans
the destinations an analysis found, plus a margin, and it fades out at that
edge rather than stopping at a hard line. Panning away from your search area
does not extend it, because every sample is a live request against a free
service on your own quota rather than a pre-rendered tile.

## Where the links go

Four sites the app links out to are not data sources, since nothing is fetched
from them, but a reader lands on them often enough to say what to expect.

**Windy.** Every metric cell in the results table and every row of a map popup
is a link to Windy, opened on the same coordinates, the same overlay, and the
same forecast model the row was analyzed with; a **Min** or **Max** cell also
opens on the hour that produced it. Windy's deep-link grammar is undocumented
and was measured against the live site (2026-09-14): it snaps the hour to the
model's own step, clamps an hour past that model's reach, ignores a time in the
past, and where it carries no regional model for a destination it falls back to
its own default. A Windy page is Windy's forecast, from its copy of the model,
so its numbers can differ from the cell that linked to it.

**CalTopo.** The coordinates on a map popup, a ranked destination's and a
clicked peak's or lake's alike, open CalTopo centred on the point, one zoom
level above the map's own because CalTopo counts zoom on 256px tiles and
MapLibre on 512px ones (measured 2026-10-14). The link names no base layer and
no overlay, so what you land on is whatever your own CalTopo settings choose.
CalTopo's URL grammar is undocumented, like Windy's, and the head comment of
`frontend/src/utils/caltopoUrl.ts` is the record of the measurement.

**Peakbagger and OpenStreetMap.** The arrow beside a peak's name opens
Peakbagger's coordinate search centred on the summit, which lists the clicked
peak first; Peakbagger has no mapping from OSM ids, and a name search there is
ambiguous for a common name. Every other row but a crag links to the exact OpenStreetMap
object it came from, and a row with no OSM id (a pasted coordinate) links to a
map pin at its coordinates.

**Mountain Project.** The arrow beside a crag's name opens a Mountain Project
search for that name, where a climber looks a crag up. A search is not the
crag's own page, so the crag is one of its results rather than where you land:
checked 2026-10-15, a search for `Lower Town Wall` lists that area in its Areas
section. A common name lists other states first, so inside the fifty states
the search names the crag's state as well: Mountain Project files every US
area under its state and matches the words of an area's path. On 2026-10-22
`Family Wall` listed North Carolina's, California's and Colorado's walls ahead
of the one at Little Si, and `Family Wall Washington` listed that one alone.
The state comes from the Census Bureau's 2024 state outlines, simplified so a
crag within about 100 m of a state line can be given its neighbour, and one
in Canada or Mexico within about a kilometre of the border (3 km in Alaska) the
state across it, and either makes the search miss it. Outside the fifty states, or in the moment before
the outlines arrive, the search is the name alone. A direct link to the crag's
page was looked at and dropped: OpenStreetMap carries one on about 3% of
climbing features, OpenBeta's copy of Mountain Project predates Family Wall,
and Mountain Project has had no public API since 2020.
