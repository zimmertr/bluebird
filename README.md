# Bluebird Forecast

<img src="frontend/public/icon.png" alt="" width="160">

* [Summary](#summary)
* [How It Works](#how-it-works)
* [Quick Start](#quick-start)
* [Documentation](#documentation)
* [Support](#support)
* [License](#license)

## Summary

It's Friday evening. Rain is moving in from the west, smoke is drifting from the east, and strong winds are building to the south. You want to get outside this weekend, but where should you go?

Bluebird Forecast helps you find out. Search for destinations, provide a list of coordinates, or draw a polygon and discover the best places for your next adventure. Bluebird Forecast analyzes the weather for your window, up to a year back or sixteen days ahead, and ranks destinations by precipitation, wind, temperature, freezing level, snowfall, cloud deck, and air quality so you can quickly find the best objective.

Ready to find your Bluebird day? https://bluebirdforecast.com

![Bluebird Forecast analyzing peaks in the North Cascades](docs/images/screenshot.jpg)

<hr>

## How It Works

1. **Destinations**: Choose where to search by drawing an area on the map, searching by name, or providing custom coordinates.
2. **Forecast**: Choose a weather model, then pick a day on the calendar, drag across days for a range, or analyze the current hour.
3. **Metrics**: Choose how destinations should be ranked: an overall score to start with, or driest conditions, lowest winds, ideal temperatures, freezing level, snowfall, cloud deck, or cleanest air. Set bounds to leave out the ones you would not consider.
4. **Layers**: Enable additional map layers like wildfire perimeters, smoke, avalanche danger, rain radar, snow depth, and the forecast grid.
5. **Analyze**: Generate ranked results, explore them on the map, and compare forecast data across your selected destinations.
6. **Repeat**: Adjust your search area, forecast window, ranking, or bounds at any time to find a better window.

See [Usage](docs/USAGE.md) for the full walkthrough.

<hr>

## Quick Start

The whole app ships as a single Docker container. Clone it and bring it up:

```bash
git clone https://github.com/zimmertr/bluebird
cd bluebird
docker compose up --build -d
```

Then open `http://localhost:8000`. 

<hr>

## Documentation

| Doc | What it covers |
|---|---|
| [Usage](docs/USAGE.md) | Drawing polygons, forecast windows, and reading the results |
| [Limits](docs/LIMITS.md) | The eight caps, why each exists, and what hitting one looks like |
| [Data Sources](docs/DATA.md) | What each source can tell you, and what it cannot |
| [Bluebird Score](docs/BLUEBIRD_SCORE.md) | How the score is worked out, with every curve and worked examples |
| [API](docs/API.md) | The full HTTP API: no accounts, and an Open-Meteo key only for forecasts |
| [Configuration](docs/CONFIGURATION.md) | Environment variables and log levels |
| [Architecture](docs/ARCHITECTURE.md) | How it is built and how it deploys |
| [Development](docs/DEVELOPMENT.md) | Hot-reload setup and the test suites |
| [Traffic](docs/TRAFFIC.md) | Rate limiting and the budgets protecting the upstream APIs |
| [Reliability](docs/RELIABILITY.md) | What can fail, how often it does, and what keeps an analysis working when it does |
| [CI/CD](docs/CICD.md) | The pipeline from merge to production, with diagrams |
| [Styles](docs/STYLES.md) | The design system: roles, what enforces them, and the measured numbers |
| [Contributing](CONTRIBUTING.md) | How this project accepts work: one maintainer, an issue first for anything large |

<hr>

## Support

Email **hello@bluebirdforecast.com** about anything: a summit at the wrong elevation, a destination that should be listed and isn't, a privacy question, or a page that will not load. No GitHub account needed.

If you can describe how to reproduce something, the [issue board](https://github.com/zimmertr/bluebird/issues) is the better channel. Security vulnerabilities go through [GitHub's private advisory form](https://github.com/zimmertr/bluebird/security/advisories/new) rather than a public issue, as described in [SECURITY.md](SECURITY.md).

Two public pages carry the rest: [privacy](https://bluebirdforecast.com/privacy) for what Bluebird Forecast does with your data and which providers your requests reach, and [terms](https://bluebirdforecast.com/terms) for the license, the warranty disclaimer, and the licenses covering the data.

<hr>

## License

Copyright (c) 2026 TJ Zimmerman. Bluebird Forecast is source-available: the code is public, but it is not open source software.

Bluebird Forecast is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE). You may use, modify, self-host, and share it for any noncommercial purpose. Commercial use of any kind requires a separate license: contact [hello@bluebirdforecast.com](mailto:hello@bluebirdforecast.com). It comes with no warranty; see [LICENSE](LICENSE) for the full terms.

The data providers and bundled software Bluebird Forecast is built on are credited in [NOTICES.md](NOTICES.md).
