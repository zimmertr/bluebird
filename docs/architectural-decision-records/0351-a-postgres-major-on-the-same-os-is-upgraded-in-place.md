# 0351. The shared cache runs PostgreSQL 19, and a major whose image stays on one OS is upgraded in place

- Status: Accepted. Supersedes [0198](0198-a-new-postgres-major-is-a-new-cluster.md) in part: its PostgreSQL 18, and its new cluster for a major whose image stays on one OS. Its image choice, its test database rule and its cutover for a change of OS stand.
- Date: 2026-12-07
- Decider: the maintainer (TJ), 2026-12-07, choosing an in-place upgrade rehearsed first, over a new cluster and a refill, and over leaving production on 18.
- Issues and PRs: #1030, bluebird-helm#631
- Cited in code as: `charts/bluebird/values.yaml` in bluebird-helm, `database.cluster.imageName`
- Guide: [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md), The shared cache

## Context

Renovate's #1030 moved the test database's tag to `postgres:19-trixie` and left its two PGDG packages at 18, so the image was a 19 server with no PostGIS and both database suites failed. Production ran 18, and record 0198 holds the test database to production's major, so the test database could not move alone.

Record 0198 made a new major a new cluster because the 17 image was on bullseye and every 18 image on bookworm or trixie. That reason no longer holds: production's 18 image and CloudNativePG's 19 image are both on trixie, and the operator (1.30.2) upgrades a major in place between images on one OS. A new cluster also costs more than it did. Since #849 the database holds a year of daily snow depth, about four hours to fill again (record 0295), on top of the planet fill's 80 minutes.

## Decision

- Production runs `ghcr.io/cloudnative-pg/postgis:19-3.7-standard-trixie`, pinned to the image index's digest. The test database runs `postgres:19-trixie` with `postgresql-19` and `postgresql-19-postgis-3` from PGDG.
- A major whose image stays on one OS is upgraded in place. The cutover, in order:
  1. Merge #1030, so the suites test 19.
  2. Merge the chart PR while no planet fill is running. Its Kubernetes-Manifests bump merges itself and Argo CD syncs the image onto the Cluster. The operator stops every instance, runs `pg_upgrade --link` in a Job, starts the primary on 19 and clones both standbys again. Until the primary is back, each pod searches Overpass and counts for itself, as a deployment with no database does.
  3. On the primary, as the superuser in the `app` database, run `ALTER EXTENSION ... UPDATE` for `postgis`, `postgis_topology` and `postgis_tiger_geocoder`, then `ANALYZE`. `pg_upgrade` asks for the update and the operator leaves it to the owner.
- If the Job fails, revert the chart's image. The operator deletes the Job and starts 18 again on data it has not changed. Record 0198's cutover, a new cluster and a refill, remains the last resort.
- A major whose image changes OS is still a new cluster, as record 0198 has it.

## Evidence

- Rehearsed 2026-12-07 in Docker on arm64, at production's 18 digest `6dcf2f3b` and the 19 index digest `e7a7dc83`, following the operator's two steps as v1.30.2 writes them: `instance upgrade prepare` copies the old server's `bin`, `lib` and `share` directories, and `instance upgrade execute` runs `initdb` with the old WAL segment size and checksums, then `pg_upgrade --link`. The database was bootstrapped with the Cluster's four `CREATE EXTENSION` statements, then given the app's two migrations, 300,000 places and 120,000 snow rows, 88 MB in all.
- `pg_upgrade` took 2 s. PostgreSQL 18.6 with PostGIS 3.6.4 became 19.0 with the 3.7.0 library, and `pg_upgrade` wrote an `update_extensions.sql` naming the three PostGIS extensions.
- One set of queries ran three times: before the upgrade, after it with the extensions still at 3.6.4, and after the update. It covers every spatial function and operator the app and the fill call (`&&`, `ST_MakeEnvelope`, `ST_Intersects`, `ST_MakeValid`, `ST_GeomFromGeoJSON`, `ST_DWithin` and `ST_Distance` over geography, `ST_X`, `ST_Y`, `ST_SetSRID`, `ST_MakePoint`), a hash of every geometry, and the snow sums. All three answers were identical, and a write as `app` succeeded before the update.
- After the update `postgis_full_version()` no longer said `procs need upgrade`, and the planner read `places_geom`.
- PGDG's trixie repository carried `postgresql-19-postgis-3` 3.7.0 for amd64 and arm64 on 2026-12-07, and `Database Tests` and `Planet Fill` pass on it (#1030).
- Not rehearsed: the operator itself, three instances, production's own data (about 1.1 GiB an instance on 2026-11-12) and amd64.

## Alternatives rejected

- **A new cluster and a refill.** Record 0198's cutover: five steps by hand, then about four hours with searches on Overpass and the snow depth history short.
- **Leave production on 18** and stop Renovate proposing the test database's major. The maintainer wanted the upgrade if it was easy, and the rehearsal says it is.
- **Move the test database alone.** The suites would test a major production does not run.
- **A `Database` resource that lists the extensions,** so the operator runs the update. It updates only to a `version` the manifest names: a second pin to move by hand, for three statements once a major.

## Consequences

The digest still moves by PR, by hand. Renovate proposes the test database's major and nothing proposes production's, so that PR is the cue: move the two package names in it and the chart's image beside it. The extension update is a step a person runs after each major.
