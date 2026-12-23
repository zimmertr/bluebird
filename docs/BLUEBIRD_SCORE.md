# Bluebird Score

I built Bluebird Forecast to answer one question: where is it a bluebird day? Ranking by one metric at a time left that to me. I sorted by wind, then by precipitation, then read the cloud deck against each summit's height. So the app now works out one number for every destination, the Bluebird score, and a new report ranks on it. This page is the whole rule, so you can check any score by hand.

The score is my opinion about a good day out. Every metric still has its own column and its own ranking for when yours differs.

## Contents

- [The Rule](#the-rule)
- [What It Reads](#what-it-reads)
- [Points Lost](#points-lost)
- [Daylight](#daylight)
- [Trip Length and the Best Stretch](#trip-length-and-the-best-stretch)
- [When a Factor Cannot Be Read](#when-a-factor-cannot-be-read)
- [Rounding and Ties](#rounding-and-ties)
- [Colours](#colours)
- [Worked Examples](#worked-examples)
- [What the Score Does Not Know](#what-the-score-does-not-know)

<hr>

## The Rule

Every daylight hour at a destination starts at 100 and loses points for five things: cloud, wind, cold or heat, precipitation and poor air. The hour's score is 100 minus what it lost, and it never goes below 0. The destination's score is the average of the hours in its best stretch of daylight, where the stretch is as long as your trip.

A score of 100 is a bluebird day: clear, calm, dry, mild, and with clean air. A serious problem takes 70 points from an hour, and a dangerous one takes all 100. So one serious problem leaves an hour at 30 however good the rest of it is, and two of them leave nothing.

The score is worked out in your browser from the forecast an analysis already fetched. It costs no request, and nothing about it is stored anywhere.

<hr>

## What It Reads

| Factor | Reads | From |
|---|---|---|
| Visibility | The cloud deck's base and top against the destination's elevation | [Cloud deck](DATA.md#cloud-deck) and [Cloud top](DATA.md#cloud-top) |
| Wind | Wind at the destination's elevation, in mph | [Open-Meteo](DATA.md#open-meteo) |
| Temperature | Temperature at the destination's elevation, in °F | [Open-Meteo](DATA.md#open-meteo) |
| Precipitation | Rain and melted snow in the hour, in inches | [Open-Meteo](DATA.md#open-meteo) |
| AQI | The US air quality index | [Air quality](DATA.md#air-quality) |

Each is read hour by hour. The score never reads the Avg, Min or Max columns of the results table, so a cold night does not count against a warm afternoon.

<hr>

## Points Lost

Each factor has a curve: a list of readings and what each one costs. Between two readings the cost runs in a straight line, and outside the list it holds its end value. So 25 mph, halfway from 20 to 30, costs halfway from 21 to 49, which is 35.

### Wind

| Reading (mph) | Points Lost |
|---|---|
| 10 | 0 |
| 20 | 21 |
| 30 | 49 |
| 40 | 70 |
| 50 | 100 |

### Precipitation

| Reading (in/hr) | Points Lost |
|---|---|
| 0 | 0 |
| 0.01 | 21 |
| 0.05 | 49 |
| 0.1 | 70 |
| 0.3 | 100 |

US weather stations report rain as heavy above 0.3 in/hr, which is why everything goes there.

### AQI

| Reading (US AQI) | Points Lost |
|---|---|
| 50 | 0 |
| 100 | 28 |
| 150 | 56 |
| 200 | 70 |
| 300 | 100 |

An AQI of 301 begins the EPA's Hazardous category.

### Temperature

| Reading (°F) | Points Lost |
|---|---|
| -20 | 100 |
| -10 | 70 |
| 0 | 50 |
| 10 | 30 |
| 20 | 15 |
| 32 | 5 |
| 40 | 0 |
| 75 | 0 |
| 85 | 15 |
| 95 | 45 |
| 100 | 70 |
| 105 | 100 |

Anywhere from 40 to 75 costs nothing. The wind and temperature marks are my judgment, so feel free to raise an issue if a ranking looks wrong to you.

### Visibility

Visibility is the one factor with no curve. It asks where the destination stands against the cloud.

| Where the Destination Stands | Points Lost |
|---|---|
| No cloud in the column, or above the cloud's top | 0 |
| Under a deck whose base is 5,000 ft or more overhead | 0 |
| Under a deck whose base is just overhead | 35 |
| Inside the cloud, between its base and its top | 70 |

Between just overhead and 5,000 ft the cost falls in a straight line, so a base 1,000 ft overhead costs 28. Cloud never costs more than 70, because a calm hour in cloud is still a better hour than a storm in it. A destination with no elevation on record is scored as if any deck were just overhead.

<hr>

## Daylight

The score reads daylight hours only. An hour counts when the sun is up for at least 30 minutes of it at the destination's own coordinates, worked out in the browser from NOAA's solar position equations. Terrain is not counted, so a valley's real sunrise comes a little later than the formula's.

A window with no daylight hour at all, such as a single hour at night, is scored on every hour it has, so it still ranks.

<hr>

## Trip Length and the Best Stretch

The trip length is 8 hours unless you pick 4, 12 or 16 in the score's row of the Metrics table. It sets how long the stretch is. Changing it ranks the report again at once and fetches nothing, and a shared link carries it as `trip`.

The best stretch is the run of that many daylight hours in a row, inside one day at the destination, with the highest average. Its average is the score. A longer good window therefore scores higher: with an 8 hour trip, four fine hours and four windy ones average out below eight fine ones.

Where no day in the window has as much daylight as the trip, the stretch is the longest run of daylight there is. So a short winter day is scored whole.

<hr>

## When a Factor Cannot Be Read

A factor the forecast has no answer for costs nothing, and its line on a result's card reads `N/A`. Two cases come up:

- **Air Quality** - its forecast reaches about five days, so the hours past that are scored without it.
- **Cloud** - a window from the archive has no cloud deck, because the archive keeps no humidity above the ground.

An hour with no answer for any of the five has no score, and a destination with no such hour is ranked last.

<hr>

## Rounding and Ties

- **Past 100** - an hour in a storm can lose more than the 100 points it has. The hour scores 0, and each factor's line shows its share of the 100.
- **Whole Points** - a card shows whole numbers, rounded so its lines add up to exactly 100 minus the score. Each factor's points are rounded down, and the points still owed go to the factors with the largest remainders.
- **Ties** - two destinations with the same whole score rank by the average before rounding. Two that both score 0 rank by how much each would have lost, least first.

<hr>

## Colours

One ramp colours the markers, the table's score column, the legend and the bars on a card. It blends between these stops and is the same in the light and the dark theme.

| Score | Colour |
|---|---|
| 0 | Deep red |
| 20 | Red |
| 40 | Orange |
| 60 | Yellow |
| 85 | Green |

Everything from 85 up is the same green. The number on a score's badge is black on every colour. On a card, a factor's bar is as long as its loss out of 100 and wears the colour of the score that loss would leave alone, so a loss of 35 wears the colour of a 65.

<hr>

## Worked Examples

Each row holds its conditions steady across the whole stretch, at a destination 8,000 ft up. `scoreDoc.test.ts` runs every row through the scoring code, so this table and the app cannot disagree.

| Sky | Wind (mph) | Temperature (°F) | Precipitation (in/hr) | AQI | Score | Points Lost |
|---|---|---|---|---|---|---|
| Clear | 5 | 50 | 0 | 30 | 100 | Nothing |
| Clear | 5 | 20 | 0 | 30 | 85 | Temperature 15 |
| Clear | 25 | 50 | 0 | 30 | 65 | Wind 35 |
| Clear | 45 | 50 | 0 | 30 | 15 | Wind 85 |
| Clear | 55 | 50 | 0 | 30 | 0 | Wind 100 |
| Clear | 5 | 50 | 0 | 160 | 41 | AQI 59 |
| Clear | 5 | 50 | 0 | 250 | 15 | AQI 85 |
| In cloud | 5 | 50 | 0 | 30 | 30 | Visibility 70 |
| Above the cloud | 5 | 50 | 0 | 30 | 100 | Nothing |
| Cloud base 1,000 ft overhead | 20 | 32 | 0 | 30 | 46 | Visibility 28, Wind 21, Temperature 5 |
| Cloud base 6,000 ft overhead | 5 | 50 | 0.05 | 30 | 51 | Precipitation 49 |
| Cloud base 6,000 ft overhead | 5 | 50 | 0.2 | 30 | 15 | Precipitation 85 |
| In cloud | 37 | 20 | 0.06 | 30 | 0 | Visibility 35, Wind 32, Temperature 7, Precipitation 26 |
| Clear | 5 | -10 | 0 | 30 | 30 | Temperature 70 |
| Clear | 5 | -25 | 0 | 30 | 0 | Temperature 100 |
| Clear | 5 | 92 | 0 | 30 | 64 | Temperature 36 |

The storm in the thirteenth row would lose 70 to cloud, 64 to wind, 15 to cold and 53 to precipitation, which is 202 from an hour that has 100. So each line shows its share of the 100.

<hr>

## What the Score Does Not Know

The score reads the weather and the air. It knows nothing about the ground:

- **Snow on the Ground** - a route under six feet of snow scores the same as a dry one. The Snow depth column and the map's snow layer are where that lives.
- **Avalanche Danger** - not in it. The map's Avalanche danger layer shows your avalanche center's rating, and no rating moves a score. Read the full forecast from your center at [avalanche.org](https://avalanche.org).
- **Trail Conditions** - mud, blowdown, a washed-out bridge and a road that is not yet open are in no forecast.
- **Closures and Fires** - a closed area or a fire nearby does not lower a score. The Closure and Wildfire columns and their map layers flag them.

The cloud's caveats carry over too. The deck and its top are found on pressure levels that stand 1,100 to 2,000 m apart above 850 hPa ([Cloud deck](DATA.md#cloud-deck)), so a thin layer between two levels can be missed.
