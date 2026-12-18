# 0468. The browser suite runs on seven runners, and starts when the image is uploaded

- Status: Accepted. Amends [0232](0232-browser-suite-paced-by-measurement.md) (the suite ran on one runner) and [0306](0306-ci-takes-yggdrasil-v3.md) (Docker Build scanned the images)
- Date: 2026-12-18
- Decider: the maintainer (TJ), who asked for both halves at once in place of the split alone, and the measurement, which chose five shards over four
- Issues and PRs: #1061, #1106, #794, zimmertr/yggdrasil#177
- Cited in code as: #1061, and record 0468, in `.github/workflows/pr.yml` and `frontend/e2e/playwright.config.ts`
- Guide: [`docs/CICD.md`](../CICD.md), The pull request path

## Context

Over 30 green `PR Checks` runs from 2026-12-16 to 2026-12-18 a run took 477 s median, 575 s p90 and 591 s at most, and none finished within the 300 s that #1061 asks for. Every other job was done by 169 s median. `Browser Smoke & Axe` waited 100 s for `Docker Build`, spent 33 s installing browsers and ran the suite for 303 s.

## Decision

- **Seven `Browser Suite` jobs.** The `chromium` project in five shards of four workers, `motion` on one worker, and `webkit`. The worker counts and `retries: 0` are 0232's.
- **The Chromium specs split by test.** `fullyParallel` is on for that project, so the tests of one file can run beside each other and land in different shards.
- **`Browser Smoke & Axe` is a job behind them.** It runs always and fails unless all seven passed, so the required name stays.
- **Docker Build stops at the upload.** yggdrasil's `docker-build` module is called with `phase: build`, then again as `Image Check` with `phase: check`, which scans and tests the uploaded image. The browser jobs, Lighthouse and `Image Check` all start at the upload.
- **Only the WebKit job runs apt.** The Chromium jobs install Chromium alone, as 0232 decided.

## Evidence

Run 50396926219, 2026-12-18, with a temporary matrix job in #1106 that ran each part ten times: 110 jobs, no failure.

- Shards: the slowest job of the set took 98 s median with five shards and 119 s with four. Over the Chromium jobs alone, 96 s median and 112 s at most with five, 114 s and 128 s with four.
- `motion` took 88 s median and `webkit` 71 s, so neither is far from a shard.
- One `motion` job took 401 s: its checkout waited 300 s for a connection to GitHub, and its tests took 58 s.
- The same run's real checks, with the 110 jobs queued beside them, reported the last required one 180 s after the run started. The images were uploaded at 59 s and the scan was done at 124 s.
- In the 30 runs before, `Docker Build` spent 35 s median on the scan, the structure test and the gate after its upload.

## Alternatives rejected

- **Split by file.** Modelled on the slowest of four logged runs, the first of four shards held 144 s of work and the last 73 s.
- **More workers on a larger runner.** The motion specs flake under load (0232), and standard runners are free on a public repository.
- **One merged report.** It needs a blob from every shard and a job to merge them. Each failed job uploads its own HTML report instead.
- **Naming each shard as a required check.** Changing the number of shards would then take a yggdrasil PR.

## Consequences

- A test in the `chromium` project may not lean on what another test left behind. Nothing checks this except the suite's own failures.
- `Image Check` holds the vulnerability gate, so both of its checks have to be on the required list in zimmertr/yggdrasil's `repos/zimmertr/bluebird.yml`.
- A push starts six more browser jobs, one more for the check behind them and two for `Image Check`, against the account's limit on jobs running at once.
- A red scan no longer stops the browser jobs from running.
