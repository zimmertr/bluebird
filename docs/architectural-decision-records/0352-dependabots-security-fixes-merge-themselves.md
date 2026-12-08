# 0352. Dependabot's security fixes below a major merge themselves

- Status: Accepted. Supersedes [0284](0284-renovate-under-yggdrasils-preset.md) in part: `dependabot-auto-merge.yml` is gone, and Dependabot's security updates wait for the maintainer.
- Date: 2026-12-07
- Decider: the maintainer (TJ), 2026-12-07, asked why #1017 and #1020 had not merged: "I want dependency PRs to auto-merge if possible", then choosing to bring yggdrasil's module back over merging them by hand.
- Issues and PRs: #1017, #1020, zimmertr/yggdrasil#161
- Cited in code as: decision record 0352, in `.github/workflows/dependabot-auto-merge.yml`
- Guide: [`docs/CICD.md`](../CICD.md), Dependency updates

## Context

Record 0284 moved every update to Renovate, which arms a merge on its own PRs, and removed `dependabot-auto-merge.yml`. Dependabot's security updates stayed on as a repo setting, because only Dependabot fixes a package that a lock file alone names (zimmertr/yggdrasil record 0063), and nothing armed a merge on those. #1017 and #1020, two such fixes in `frontend/tools/eslint/package-lock.json`, had every check green from 2026-12-01 and sat open for six days.

## Decision

- `dependabot-auto-merge.yml` is back, calling yggdrasil's auto-merge module (its record 0068): a patch or minor update by `dependabot[bot]` squash-merges once `main`'s required checks pass, and at once when they already have. A major waits for the maintainer.
- The merge is armed with `AUTO_MERGE_PAT`, a Dependabot secret, so it starts `release.yml` the way any merge does.
- Renovate's own updates are unchanged.

## Evidence

- 2026-12-07: in the 26 days since Renovate took over on 2026-11-11, Dependabot opened three PRs here. #939 closed itself when Renovate's #940 merged the same fix; #1017 and #1020 were on indirect packages and waited.
- 2026-12-07: #1017's commit carries `dependency-type: indirect` and no update type. `dependabot/fetch-metadata` v3.1.0 works the type out from the two versions in the commit message, so the module's patch and minor test holds for a security update.

## Alternatives rejected

- **Leave them for the maintainer.** About one PR every week or two, each a security fix waiting on a click.
- **Renovate's lock file maintenance** in place of Dependabot. It moves every indirect pin to its newest release with no seven-day wait, which is why `.github/renovate.json` turns it off for the backend's locks.

## Consequences

Each merged fix is a patch release. Without `AUTO_MERGE_PAT` among the Dependabot secrets the module's merge step fails and the PR waits as before. The token is the maintainer's own, so a fix that edits `.github/workflows` still waits, as record 0284 noted of it.
