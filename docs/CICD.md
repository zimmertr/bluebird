# CI/CD and Deployment Flow

How a change travels from a pull request to `bluebirdforecast.com`, across the
three repositories and the supporting services that automate the path.

> **Keep this current.** Any change that alters the flow (a workflow in
> `bluebird` or `bluebird-helm`, an image/chart/tag convention, or the
> `Kubernetes-Manifests` wiring) must update this document in the same change.
> The diagrams also describe two sibling repos, so changes made *there* should
> come back here too; nothing enforces that automatically.

## Systems

| System | Role |
| --- | --- |
| **`zimmertr/bluebird`** | Application monorepo (FastAPI backend + React SPA), built into a single Docker image, plus a second image for the planet fill that builds the shared cache's places table (`fill/`, #760). |
| **`zimmertr/bluebird-helm`** | Helm chart (`charts/bluebird`, whose `name:` is `bluebird-helm`), published as an **OCI** artifact to GHCR only (not listed on Artifact Hub, bluebird-helm record 0003). Its `pr.yml` runs `Chart / Chart`, yggdrasil's chart module, which lints and renders the chart and runs its helm-unittest suites, every route of the VirtualService among them; a PR publishes no chart. Like this repo, it runs yggdrasil's `pr-title`, `lint`, `auto-merge` and `release` modules (zimmertr/yggdrasil#7), and its `chart` module (zimmertr/yggdrasil#74). |
| **`zimmertr/Kubernetes-Manifests`** | GitOps repo Argo CD watches. `public/bluebird/` is the stable app; `public/bluebird-pr/` is the per-PR preview `ApplicationSet`. `main` forbids direct commits; every write lands via a PR gated on the `Validate manifests` check. |
| **GHCR** | `ghcr.io/zimmertr/bluebird` (release images), `ghcr.io/zimmertr/bluebird-fill` (the planet fill, released beside each app image at the same version), `ghcr.io/zimmertr/bluebird-pr` (preview images), and the OCI chart at `oci://ghcr.io/zimmertr/bluebird-helm`. Every push uses the job's own `GITHUB_TOKEN`. Docker Hub keeps what was pushed there before 2026-11-11, because older chart versions name it (record 0280). |
| **Cluster** | Argo CD (`argo-system`) syncing production into `bluebird-system` and previews into `bluebird-pr-system` (after Kubernetes-Manifests#1391); Argo Rollouts (canary + `AnalysisTemplate`), Istio `VirtualService`/`Gateway`, and cert-manager for `bluebirdforecast.com`; since #760 the CloudNativePG operator (an app of its own, in `postgres-system`), the PostgreSQL it runs for the app in `bluebird-system`, and the planet fill's CronJob. |

Everything consumes the chart **OCI-natively** (kustomize `helmCharts` and an
Argo CD `repoURL: oci://…`); nothing uses a classic Helm repo index.

## Release and promotion

Solid arrows are automated; dashed arrows are a human action, or a read that
doesn't itself trigger the next step.

```mermaid
flowchart TD
    dev(["Developer / TJ"])

    subgraph BB["GitHub: zimmertr/bluebird"]
        bbMain["main"]
        bbRel["release.yml"]
        bbScan["scan job<br/>Trivy by version tag,<br/>linux/amd64 + linux/arm64"]
        ghRelease["GitHub Release vSemVer"]
    end

    subgraph HELM["GitHub: zimmertr/bluebird-helm"]
        helmPR["PR: chore/bump-appversion<br/>(self-merging)"]
        helmMain["main (charts/**)"]
        helmRel["release.yml"]
    end

    subgraph KM["GitHub: zimmertr/Kubernetes-Manifests"]
        kmCheck["pr.yml: Validate manifests<br/>required check: Argo CD renders<br/>the affected apps (argocd-diff-preview)"]
        kmImagePR["PR: chore/bluebird-image<br/>(self-merging)"]
        kmStablePR["PR: chore/bluebird-stable-chart<br/>(self-merging)"]
        kmPreviewPR["PR: chore/bluebird-preview-chart<br/>(self-merging)"]
        kmStable["public/bluebird<br/>kustomization.yml"]
        kmPreview["public/bluebird-pr<br/>applicationset.yml"]
    end

    subgraph DH["GHCR"]
        dhImage["ghcr.io/zimmertr/bluebird:SemVer"]
        dhFill["ghcr.io/zimmertr/bluebird-fill:SemVer"]
        dhChart["OCI chart<br/>zimmertr/bluebird-helm"]
    end

    subgraph CL["Cluster"]
        argocd["Argo CD"]
        rollout["Argo Rollout<br/>canary + Istio"]
        db["CloudNativePG operator<br/>+ PostgreSQL"]
        fillJob["CronJob: planet fill<br/>at the chart's appVersion"]
        prod(["bluebirdforecast.com"])
    end

    dev -.->|merge app PR| bbMain
    bbMain --> bbRel
    bbRel -->|version, then build| dhImage
    bbRel -->|build beside it| dhFill
    bbRel --> bbScan
    bbScan -->|passed| ghRelease
    dhImage -.->|pushed digest, both platforms| bbScan
    dhFill -.->|pushed digest, amd64| bbScan
    bbScan -->|passed: open/update PR: image newTag| kmImagePR
    bbScan -->|passed: open/update PR| helmPR

    helmPR -->|auto-merge once the chart check passes| helmMain
    helmMain --> helmRel
    helmRel -->|helm push| dhChart
    helmRel -->|open/update PR: chart version| kmStablePR
    helmRel -->|open/update PR: targetRevision| kmPreviewPR

    kmCheck -.->|gates| kmImagePR
    kmCheck -.->|gates| kmStablePR
    kmCheck -.->|gates| kmPreviewPR
    kmImagePR -->|auto-merge once green| kmStable
    kmStablePR -->|auto-merge once green| kmStable
    kmPreviewPR -->|auto-merge once green| kmPreview

    kmStable --> argocd
    dhChart -->|OCI pull| argocd
    argocd -->|sync + kustomize inflate| rollout
    argocd -->|sync waves -2 and -1, before the app| db
    argocd -->|sync| fillJob
    dhImage -->|image pull| rollout
    dhFill -->|image pull| fillJob
    rollout --> prod
    rollout -.->|reads| db
    fillJob -->|fills places| db
```

**Path 1: App release** (`bluebird/release.yml`, on merge to `main`, one
release at a time). It calls yggdrasil's **release** module, pinned like
every other action. It runs on a push to `main` and nothing else: a manual
dispatch from another branch would build, push and bump that branch into
production, because the module would give it a version of its own beside
the newest release (#632). Record:
[0278](architectural-decision-records/0278-the-release-runs-on-yggdrasils-module.md)

1. **Version**: yggdrasil's `actions/version` computes the SemVer from the squash commit's title (see [Conventions](#conventions)). A
   merge whose version is already tagged releases nothing.
2. **Build & Push**: one job per image. Each builds a **multi-arch manifest
   (`linux/amd64` + `linux/arm64`, arm64 via QEMU)** with SBOM + provenance
   attestations (the attestation manifests appear as "unknown/unknown" rows
   in a registry's tag list) and pushes it to GHCR as
   `ghcr.io/<image>:<semver>`, with the job's own `GITHUB_TOKEN`.
   Capped at `timeout-minutes: 30`: because releases serialize, a job hung on
   a registry timeout would otherwise dam every queued release for up to
   GitHub's 6-hour default. GHCR takes a second push of the same version, so
   a re-run of a pushed image builds it again under the same tag; see
   [Finishing a failed release](#finishing-a-failed-release).

   Each image is then attested with GitHub's signed build provenance, kept
   by GitHub and pushed to GHCR beside the image, which is why `release.yml`
   grants `attestations: write` and `id-token: write`. To check one:
   `gh attestation verify oci://ghcr.io/zimmertr/bluebird:<semver> --owner zimmertr --signer-workflow zimmertr/yggdrasil/.github/workflows/release.yml`.
   Record: [0306](architectural-decision-records/0306-ci-takes-yggdrasil-v3.md)

   Only the *backend* halves of the image are built per architecture. The
   frontend stage carries `--platform=$BUILDPLATFORM`, so the SPA is compiled
   once on the runner's own architecture and both images copy the same
   `dist/`: see [Where the time goes](#where-the-time-goes) for what the
   emulated version of that stage cost.

   **Build identity.** Three build args are passed here and baked into the
   image as env vars: `APP_VERSION` (the release's SemVer), `APP_COMMIT`
   (`github.sha`), and `APP_BUILT_AT` (the image's
   `org.opencontainers.image.created` label, stamped when the job runs,
   because `github.event.repository.updated_at` is the last push rather than
   this build). They are what `GET /api/version` reports and what fills
   `info.version` in `/openapi.json`. `pr-preview.yml` passes the same three,
   with `APP_VERSION=pr-<number>`, so a preview environment can be verified the
   same way. Anything built without them (a local `docker build`, `docker
   compose up`) honestly reports `dev`.

   These args are declared at the very **end** of the Dockerfile, immediately
   before `USER`. `APP_BUILT_AT` changes on every build, so declaring them any
   earlier would invalidate the `pip install` layer every time and throw away
   the build cache.

   The fill (#760) is built beside the app rather than after it, as
   `Build & Push (zimmertr/bluebird-fill)`: the same build with SBOM and
   provenance, from `fill/Dockerfile`, for `linux/amd64` alone, pushed as
   `ghcr.io/zimmertr/bluebird-fill:<semver>`. Only the cluster runs it, and
   its emulated arm64 half was the slowest step of every release (#918). Record:
   [0289](architectural-decision-records/0289-planet-fill-image-is-amd64-only.md) It keeps no layer cache: the image is
   one `apt-get install`, and the repository's Actions cache is already over
   its limit, so every release installs Debian's packages as they stand that
   day. The chart runs the fill at its `appVersion`, so every release needs
   one. Record:
   [0184](architectural-decision-records/0184-planet-fill-cronjob-and-image.md)
3. **Scan Pushed Image**: Trivy, once per image and platform
   (`ghcr.io/zimmertr/bluebird` on `linux/amd64` and `linux/arm64`, and
   `ghcr.io/zimmertr/bluebird-fill` on `linux/amd64`), against each image's version tag, with the same scan
   settings as the PR gate and the weekly scan. It fails on a fixable
   Critical/High finding. Steps 4, 5 and 6 all need it, so production, the
   chart's default image and the GitHub release move only onto a scanned
   image. See [The release scan](#the-release-scan).
4. **Tag and Release**: one `gh release create --target <commit>
   --generate-notes` makes the `v<semver>` tag at the merge commit and the
   GitHub release, with notes from the merged PR titles. It becomes
   **Latest**, which the scheduled image scan reads.
5. **Deploy Bump (zimmertr/Kubernetes-Manifests)**: after step 4, a
   **self-merging PR** on the fixed `chore/bluebird-image` branch sets the
   `ghcr.io/zimmertr/bluebird` image's `newTag: <semver>` and its `digest` in
   `public/bluebird/kustomization.yml`. The digest is the one the tag names
   once the scan has passed, so production runs the bytes the scan read. Once its required checks go green it
   squash-merges itself, Argo CD auto-syncs, and the new image rolls to prod. No
   human step. See [Writes into Kubernetes-Manifests](#writes-into-kubernetes-manifests)
   for why every write is shaped this way.
6. **Deploy Bump (zimmertr/bluebird-helm)**: beside step 5, the same kind of
   PR on the fixed `chore/bump-appversion` branch sets `appVersion: "<semver>"`
   in `charts/bluebird/Chart.yaml`, titled `chore(release): bump chart
   appVersion to <semver>`, and lands itself once `Chart / Chart` passes. Its
   merge is what gives the chart its new default image: the chart ships with
   the `appVersion` in `Chart.yaml` (bluebird-helm record 0005). It runs
   after step 4, as every bump of the module does.

   Both bumps are made by yggdrasil's `actions/open-pr`, which pushes the
   branch fresh off the default branch and opens the PR or updates the open
   one, so quick releases leave one PR each rather than a pile. Auto-merge is
   re-armed on every push, because GitHub disables it whenever the head
   branch moves. Both run under `GH_PAT`, with contents and pull-requests
   write on both repos, which also need `allow_auto_merge` on: a merge made
   with `GITHUB_TOKEN` would not start `bluebird-helm`'s release.

**Path 2: Chart release** (`bluebird-helm/release.yml`, on merge to `main`
touching `charts/**` or the workflow itself, or a manual dispatch, which the
module confines to `main`). Like Path 1, every step is a job of yggdrasil's
**release** module, which since v1.1.0 pushes a chart between its release and
its deploy bumps (bluebird-helm record 0005, yggdrasil record 0054).

1. **Release** (the module): it computes the **chart** SemVer from the same
   title rules, and the module makes the git tag and the GitHub
   release. A merge whose version is already tagged releases nothing.
2. **Push Chart (charts/bluebird)**, after the tag: `helm package
   --dependency-update --version <chartver>`, which fetches the database
   subchart and keeps the `appVersion` committed to `Chart.yaml` (the one Path
   1's step 6 set), then `helm push` to the OCI repo. A version already there
   (checked with `helm show chart oci://…`) is not pushed again, so "Re-run
   failed jobs" finishes a failed release.
3. **Deploy Bump (zimmertr/Kubernetes-Manifests)**, twice, moves
   `Kubernetes-Manifests` onto the new chart via two PRs, one per consumer,
   the same job that makes Path 1's bumps (`yq` sets the value,
   `actions/open-pr` opens or advances the PR):
   - preview: `chore/bluebird-preview-chart` sets `targetRevision: <chartver>`
     in `public/bluebird-pr/applicationset.yml` (the ephemeral per-PR envs).
     Always **self-merging**; nothing it touches reaches prod.
   - stable: `chore/bluebird-stable-chart` sets the `bluebird-helm` chart's
     `version: <chartver>` in `public/bluebird/kustomization.yml` (prod,
     triggers the canary rollout). Also **self-merging**.

   Chart releases run one at a time, so only a manual re-run of an old one
   could move prod or the previews back onto it; release again instead.

   They are separate branches rather than one PR touching both files so a
   preview bump is never blocked behind a prod change, and either can be closed
   independently. The chart release workflow is `concurrency`-serialized
   (`group: chart-release`), so two quick merges can't race for one version or
   on the bump branches.

   The fixed branch matters: version-suffixed branch names were the norm here
   until they stranded 6 open PRs across three chart releases while prod stayed
   pinned to an old chart. A new branch per version means `gh pr create` opens a
   new PR every time instead of advancing the existing one.

**Path 3: GitOps sync** (Argo CD → cluster): Argo CD reconciles
`public/bluebird/`. Kustomize inflates the OCI `helmCharts` entry with
`values.yml`, overlays the namespace and the three `AnalysisTemplate`s
(`api-test`, `error-rate` and `version-check`), and pins
the image via `images.newTag`. The chart renders an **Argo Rollout** plus the
Istio `VirtualService`/`Gateway`; cert-manager terminates TLS. Since #760 the
chart also renders the CloudNativePG `Cluster` its `database` subchart
declares and the planet fill's CronJob. The Kustomization inflates it with
`skipTests: true`, so the subchart's test hook is not run as a Job on every
sync. The operator that runs the `Cluster` is an Argo CD app of its own,
`misc/cloudnative-pg` (chart 0.29.1). Sync waves order the rest: the
database at -1, the app at 0, because the app's pods read the Secret the
operator writes for the database. The rollout
itself is a four-step canary (a scale step that starts one canary pod at zero
user traffic, then three blocking analyses, then promotion in a single cutover) described
in [Inside the prod canary](#inside-the-prod-canary-argo-rollouts) below.

### Finishing a failed release

A release that fails part way leaves some of its pieces published, and the
tag is immutable, so nothing is deleted or pushed again. A
chart release in `bluebird-helm` recovers by re-running its `release.yml`,
which makes only what is missing.

1. **Re-run failed jobs**, never "Re-run all jobs", on the failed
   `release.yml` run. A job that already pushed its image succeeded and is
   kept; "Re-run all jobs" would build and push that image again, over the
   bytes the scan read. This is the whole recovery when the failure was
   transient. A scan that failed on a finding is not transient; see
   [The release scan](#the-release-scan).
2. **Never re-run an old release after a newer one shipped.** Its bump PRs
   would point production and the chart back at the older version. Release
   again instead: the next merge releases the version after it.
3. **If the run cannot be re-run** (GitHub allows it for 30 days), do the
   rest by hand:
   `gh release create v<semver> --repo zimmertr/bluebird --title v<semver>
   --generate-notes --target <commit>`, then a PR in `Kubernetes-Manifests`
   setting the `ghcr.io/zimmertr/bluebird` entry's `newTag: <semver>` and
   `digest` (from `docker buildx imagetools inspect
   ghcr.io/zimmertr/bluebird:<semver> --format '{{.Manifest.Digest}}'`) in
   `public/bluebird/kustomization.yml`,
   and a PR in `bluebird-helm` setting `appVersion: "<semver>"` in
   `charts/bluebird/Chart.yaml`, titled `chore(release): bump chart appVersion
   to <semver>`.

Left alone, a failed version stays an image with no tag, as v0.16.0 and
v0.16.1 do, and the next merge releases the version after it.

### The release scan

The PR gate scans an amd64 image it builds from the PR branch. Production
pulls a different build: `Build & Push` builds again from the squash commit,
and three things can make that image differ from anything a gate saw. This
repository's branch protection does not require a PR to be up to date with
`main` (`strict: false`, read 2026-10-06), so two green PRs can merge into a
combination no PR built; `apk upgrade` and the Python lock's
transitive set resolve when the image is built; and the release adds
`linux/arm64`, which no other gate scans. The weekly scan reads the amd64 half
only, up to a week later. So `Scan Pushed Image` scans the release's own push
before production moves (#634):

- **By version tag.** The image ref is `ghcr.io/<image>:<semver>`. GHCR has
  no immutable tags, so production's bump pins the digest the tag names after
  the scan, and the cluster runs those bytes even if the tag is later moved
  (record 0280, yggdrasil's record 0052). The fill runs at the chart's
  `appVersion` tag, unpinned.
- **Once per image and platform.** A matrix over the app image on
  `linux/amd64` and `linux/arm64` and the fill image on `linux/amd64`, with
  `fail-fast: false` so all three legs report; each reports as `Scan Pushed Image (<image>, <platform>)`. The tag
  names the multi-platform index; `TRIVY_PLATFORM` picks the half each leg
  reads, and without it both platforms would read amd64.
- **One definition of a failure.** The same `trivy-action` pin,
  `ignore-unfixed`, scan settings and fixable Critical/High gate as the PR
  gate and the weekly scan, so the three judge an image alike.
- **No credential.** Both images are public, so the job does not log in to
  GHCR and holds nothing a scanner could read. A package this public
  repository pushes first starts public.

`Tag and Release` and both `Deploy Bump` jobs need the scan. A scan that
fails therefore leaves production and the chart's default image on the
previous release and makes no tag or GitHub release, while the images stay
published, as with any failure after the push. The release was first held as well as the two bumps because
`bluebird-helm`'s own release read the chart's `appVersion` from
`releases/latest` as it packaged: a failed version marked Latest would have
become the chart's default image at the next chart release, whatever the
bump job did (maintainer, 2026-10-06). Since bluebird-helm's record 0005 the
chart ships with the `appVersion` in `Chart.yaml`, which only the bump sets.
The hold stays: the module tags only after its scans. A finding in the fill image holds the
release the same way, since the chart runs the fill at the version it
releases. The fix is
the next release, the same remedy as the [scheduled image
scan](#scheduled-image-scan): merge the open Renovate base-image PR, or if
there is none, clear the buildx cache and release. Re-running the run does
not help a real finding; "Re-run failed jobs" does help a scan that failed on
a download.

A version whose scan failed is left as an image with no tag or release,
like the case under [Finishing a failed release](#finishing-a-failed-release),
and the weekly scan, which reads the Latest release, keeps scanning the
version production runs.

When the fix is published for one platform and not the other, no release can
pass until the slower one catches up, because every build of that half takes
the same unfixed package. The maintainer can then let the finding through for
a while: an entry in `.trivyignore` at the repository root, with an `exp:` date
and a comment saying why. All three scans run from a checkout of this
repository, so Trivy reads that file in each of them; after the date it reports
the finding again. The entry ships as its own merge, which releases, and comes
out once the scan no longer needs it. Record: [0460](architectural-decision-records/0460-a-dated-trivy-ignore-while-one-platform-lags.md)

The job is newer than the [release path](#the-release-path) measurements
below, and adds its time to every release and to the merge-to-live path.
`release.yml` can only run as a real release, so the first release after the
job merged is the first measurement.

### Two independent knobs reach prod

- **Image tag**: Path 1, a self-merging PR (`chore/bluebird-image`).
- **Chart version (stable)**: Path 2 → Path 3, a self-merging PR
  (`chore/bluebird-stable-chart`); prod, and the one that triggers a canary.
- **Chart version (preview)**: Path 2, a self-merging PR
  (`chore/bluebird-preview-chart`); ephemeral per-PR environments only, so it
  never touches prod.

The planet fill has no knob of its own. The chart runs
`ghcr.io/zimmertr/bluebird-fill` at its `appVersion`, and the Kustomization's
`images` entry names `ghcr.io/zimmertr/bluebird` alone, so the fill reaches production
with Path 1 step 6's bump and the chart release that follows, a step behind
the app's image.

A routine code change ships via the image tag alone; the chart version only
moves when the chart itself changes (or its default `appVersion` is bumped).
A chart change is reviewed in `bluebird-helm`, on the PR that writes it, where
the diff is the actual edit rather than a version string; the
`Kubernetes-Manifests` bump is the delivery of an already-reviewed chart.

### Writes into Kubernetes-Manifests

`Kubernetes-Manifests/main` **forbids direct commits**. All three automated
writes above go through a PR, and what they wait on is the required
check in that repo's `pr.yml`, **`Validate manifests`**, which:

1. YAML-parses every changed `.yml`/`.yaml`. This is the failure mode the bump
   jobs can actually cause: the two chart bumps rewrite version lines with
   targeted `sed` (the image bump sets one path with `yq`, through
   yggdrasil's release module), and a regex matching more than intended
   corrupts the file.
2. Renders every kustomization affected by the PR with `kustomize build
   --enable-helm` (nearest-ancestor mapping from changed files, skipping
   `*.disable*` paths). The render pulls each `helmCharts` chart,
   so a chart version that doesn't resolve fails the PR instead of failing an
   Argo CD sync. It pulls no image: `images.newTag` is only a string to
   kustomize, so an image tag that does not exist passes this check and fails
   later, when the canary pod cannot pull it. A PR that touches
   `pr.yml` itself adds `public/bluebird` to its own render list, so a tool bump
   cannot pass green on an empty target list.

A fourth writer into that repo is not one of these jobs: Renovate
(`.github/renovate.json`) auto-merges minor and patch updates after a seven-day
release age, gated on the same check. It does not touch
the `ghcr.io/zimmertr/bluebird` image tag or the `bluebird-helm` chart version: both
are disabled there (Kubernetes-Manifests#1363), because the release jobs above
are their only writers, and a higher tag that appeared in GHCR without
passing this repo's checks must not reach production by being newer.

Three constraints hold this together, and breaking any one of them silently
strands the automation:

- **Auto-merge needs something to wait on.** `gh pr merge --auto` is rejected on
  a PR with nothing blocking it (`Pull request is in clean status`). The
  required checks are what make the queue non-empty; without them, arming
  auto-merge errors out. Each Kubernetes-Manifests writer falls back to a plain
  `gh pr merge --squash` to cover the narrow window where the checks already went
  green; Path 1's `bluebird-helm` appVersion PR is the exception and arms
  `--auto` only.
- **Auto-merge is re-armed on every release**, on the update path as well as
  the create path, because GitHub disables it on any force-push to the head
  branch: and every one of these jobs force-pushes its fixed branch each
  release. On a failing required check GitHub disarms auto-merge itself and
  notifies the arming account.
- **"Require branches to be up to date" must stay off** (`strict: false`). These
  branches are cut fresh off `main` and force-pushed; nothing ever rebases them,
  so requiring an up-to-date branch would deadlock whichever PR merged second.

The `GH_PAT` used for all of this needs contents + pull-requests write on
`Kubernetes-Manifests` (see [The release credentials](#the-release-credentials)),
and `allow_auto_merge` must be on there. Concurrent
writes to the *same* file are safe: the image tag and the stable chart version
both live in `public/bluebird/kustomization.yml` but on lines far enough apart
that a three-way merge of the two branches never conflicts.

### The release credentials

**What `GH_PAT` is today.** One personal access token of the owner's, stored
as a repository-level Actions secret in both `bluebird` and `bluebird-helm`
and in no environment. The release module's `Deploy Bump` legs hold it, as
its `deploy-token`: two here and two in `bluebird-helm`. Each pushes a fixed branch in the target repository with it,
opens or edits the PR, and arms auto-merge. It has to be a token other than
`GITHUB_TOKEN` for two reasons: `GITHUB_TOKEN` cannot write to another
repository, and a merge made with it does not fire the target's `on: push`
workflows, so the chart bump would land and never publish. Its exact scope and
expiry cannot be read from a workflow; the jobs need contents and
pull-requests write on `Kubernetes-Manifests` and `bluebird-helm` and nothing
else.

What it can do is larger than what the jobs do with it. `Kubernetes-Manifests`
requires a PR and its two checks but no approving review, so a
holder of the token can open, arm and merge a PR there that changes any
directory, and Argo CD syncs it. A writer to that repository is cluster-admin
by construction: its `root-appprojects` application syncs every
`appproject.yml`, so a narrower Argo CD project cannot contain one. The
containment is on the write side.

**What keeps it in.** No job that holds a write credential runs third-party
code before it: every `uses:` in the three repositories is a full commit SHA
with its version in a comment (a tag is a pointer its owner can move, and an
action in a job can rewrite every later step through `$GITHUB_PATH` and
`$GITHUB_ENV`). Renovate reads the version comments and moves each pin by
PR, yggdrasil's modules included. Helm is pinned to an exact version for
the same reason. A value from the event or a step output reaches
a `run:` script through `env:`, never pasted into it. Every `actions/checkout`
sets `persist-credentials: false` except the one that pushes a tag (the
chart's `publish`; this repo's release makes its tag through the API).
GitHub refuses an action not pinned to a full commit SHA (the repository's
"require actions to be pinned" setting), and yggdrasil's lint module fails a
pasted expression through zizmor (the `Lint / zizmor` check), and a base
image without a digest through Semgrep (the `Lint / semgrep` check, record
0279).

**What the maintainer still owes (#632).** These are repository settings and
credentials, which no pull request can make:

1. In `bluebird` and `bluebird-helm`, create an environment named `release`
   with a deployment branch policy of `main` only (Settings, Environments,
   "Selected branches and tags", add `main`).
2. Replace `GH_PAT` with a credential that only does this job. Preferred: a
   GitHub App owned by the account, installed on `Kubernetes-Manifests` and
   `bluebird-helm` only, with Contents and Pull requests read and write; store
   its app ID and private key as `release` environment secrets, and mint a
   one-hour token per run with `actions/create-github-app-token` (pinned by
   SHA like every other action). Its merges still fire `on: push`, and bot
   commits stop carrying the owner's identity. Acceptable: a fine-grained
   token limited to those two repositories with the same two permissions and
   an expiry, stored as a `release` environment secret.
3. Delete the repository-level `GH_PAT`.
4. Give the jobs that use them `environment: release`: here and in
   `bluebird-helm`, through the release module, whose `environment` input
   today covers only `Tag and Release` (zimmertr/yggdrasil#12). A job
   that names an environment it cannot deploy to fails rather than running
   without it, which is the point of the branch policy.
5. Turn on "Require actions to be pinned to a full-length commit SHA" in each
   repository's Actions settings, now that every reference is.
6. Once the bot has an identity of its own, `Validate manifests` can refuse
   a PR from it whose diff is anything but the one expected line. While the
   bot is the owner, a branch-name check would stop nothing.

### What a stable chart bump costs

Most chart releases are `appVersion`-only and change nothing in prod's render:
`bluebird.labels`, the only helper carrying `app.kubernetes.io/version`, is
applied to *object* metadata, while the Rollout's pod template uses
`bluebird.selectorLabels`, which omits it; and `bluebird.image` does default to
`.Chart.AppVersion`, but KM's `images:` transformer pins an explicit `newTag`
that wins. The pod template is unchanged, so merging such a bump triggers no
canary at all. Since #760 one object does move: the planet fill's CronJob,
whose image follows `.Chart.AppVersion` because `images:` names
`ghcr.io/zimmertr/bluebird` alone. That is how a release's fill reaches production,
and it starts no canary either, since the CronJob is not the Rollout's pod
template.

A chart release that *does* change prod (a new default, a new resource) rolls
out as a canary like any other pod-template change, and `Validate manifests` has
already rendered it against prod's `values.yml`.

The case to watch is a chart change that needs a matching edit to
`public/bluebird/values.yml`, which the bot does not make. Helm silently ignores
a value whose key the chart no longer reads, so the render still succeeds while
that setting quietly reverts to the chart default. Nothing in this pipeline
catches it; the place to catch it is the `bluebird-helm` PR that renames or
drops the value, by shipping the `Kubernetes-Manifests` edit alongside it.

> A branch-guarded render-diff step used to sit at the end of `Validate
> manifests`, failing any `chore/bluebird-stable-chart` PR whose prod render
> moved. Removed in Kubernetes-Manifests #550. It keyed on `github.head_ref`, so
> its only escape was reopening the identical one-line diff from a
> differently-named branch (#494 → #497), and because the bot branch is fixed
> and force-pushed, one held version blocked every later one. It held 2 of 30
> bumps, both intended chart-default changes, and left prod eight chart versions
> behind.

## Inside the prod canary (Argo Rollouts)

Every path above ends the same way: Argo CD applies a change to the Rollout's
**pod template**, the image tag (Path 1) or the chart/values (Path 2 → 3),
and the Argo Rollouts controller takes over. This section is what "canary
rollout" means concretely in this cluster. There are **no `pause` steps and no
manual promotion**: a release either promotes itself to 100% or aborts itself
back to stable, which is what makes the unattended loops in the next section
safe, a Renovate auto-merge faces exactly the same gates as a hand-cut
release.

The moving parts ("KM" = `Kubernetes-Manifests/public/bluebird/`):

| Resource | Comes from | Role |
| --- | --- | --- |
| `Rollout bluebird` | chart `workload.yaml`; strategy, steps, and history limits from KM `values.yml` | the workload: `useRollout: true` turns the chart's Deployment into a Rollout |
| `Service bluebird` / `bluebird-canary` | chart | stable/canary endpoints; the controller injects `rollouts-pod-template-hash` selectors so each always tracks the right ReplicaSet |
| `VirtualService bluebird` | chart | the three weighted routes `bluebird-stable`, `bluebird-api-public` and `bluebird-api-keyed`, whose destination weights the controller owns |
| `AnalysisTemplate version-check` | KM `resources/analysisTemplate-versionCheck.yml` | identity gate: the canary must serve the exact image being rolled out |
| `AnalysisTemplate api-test` | KM `resources/analysisTemplate-apiTest.yml` | functional gate: a `POST /api/destinations` for the peaks in a fixed ring, which the places table answers with no third party on the path |
| `AnalysisTemplate error-rate` | KM `resources/analysisTemplate-errorRate.yml` | soak gate: the canary's 5xx share read from Prometheus, three times a minute apart |

The first two gates are Argo `web` providers and the third is a `prometheus`
provider, so the controller makes every call itself: a release starts no Job
pods and mounts no scripts.

### The data plane

cert-manager terminates TLS at the Istio ingress gateway, which routes by the
`bluebird` VirtualService. Its named routes `bluebird-stable` (the SPA), `bluebird-api-public` (the API
allowlist) and `bluebird-api-keyed` (the keyed analyze routes) each carry two
weighted destinations (the stable and canary Services) and the Rollouts controller owns those weights
while a release is in flight. The public hostnames reach the gateway through a
Cloudflare Tunnel; [TRAFFIC.md](TRAFFIC.md) has that half:

```mermaid
flowchart LR
    user(["User"])
    gw["Istio ingress gateway<br/>TLS: cert-manager"]

    subgraph NS["namespace bluebird-system"]
        vs["VirtualService bluebird<br/>routes bluebird-stable, bluebird-api-public,<br/>bluebird-api-keyed"]
        ssvc["Service bluebird<br/>(stable)"]
        csvc["Service bluebird-canary"]
        srs["stable ReplicaSet<br/>pods labeled role=stable"]
        crs["canary ReplicaSet<br/>pods labeled role=canary"]
    end

    user --> gw --> vs
    vs -->|"weight 100 - W"| ssvc --> srs
    vs -->|"weight W (controller-managed)"| csvc --> crs
```

`trafficRouting.istio` in KM `values.yml` is what hands those weights to the
controller. It is not optional decoration: the `setCanaryScale` step below is
rejected without it, because absent a router Argo derives the canary's traffic
share from its replica count, the very dial `setCanaryScale` overrides. Prod
sat `Degraded` on exactly that once, when a comment-trimming commit deleted the
block and left the step behind.

### The four steps

Prod runs an HPA, `minReplicas: 3` to `maxReplicas: 10`, and the chart omits
`spec.replicas` so Argo CD never fights it. The canary is pinned to a single pod for the whole
gate, so a release adds one pod rather than a second full set, and it adds it
without moving any user traffic onto it.

```mermaid
flowchart TD
    apply["Argo CD applies a new pod template<br/>(image newTag via Path 1, chart/values via Path 2)"]
    detect["Rollouts controller detects the new revision"]

    subgraph GATE["Steps 0–3: the whole gate runs at 0% user traffic"]
        scale["setCanaryScale: replicas 1<br/>one new-version pod behind Service bluebird-canary<br/>VirtualService still 100/0"]
        vc["AnalysisRun version-check (web provider)<br/>GET canary /api/version<br/>must match the image tag being rolled out"]
        at["AnalysisRun api-test (web provider)<br/>POST canary /api/destinations<br/>must return at least one peak"]
        er["AnalysisRun error-rate (prometheus provider)<br/>canary 5xx share below 5%<br/>count 3, interval 60s, 120 s of wall clock"]
    end

    done["Promoted: canary ReplicaSet scales to 3 and becomes stable,<br/>Service bluebird repointed at it, old ReplicaSet scaled down"]
    abort["Aborted: canary scaled to 0, VirtualService never left<br/>100% stable, Rollout Degraded<br/>(Argo CD: Synced + Degraded)"]
    fix["Fix forward: the next release via Path 1<br/>(no rollback; see When a release is bad)"]

    apply --> detect --> scale --> vc
    vc -->|"passes"| at
    at -->|"passes"| er
    er -->|"passes"| done
    vc -->|"fails"| abort
    at -->|"fails"| abort
    er -->|"fails"| abort
    abort -.-> fix
```

**Step 0: `setCanaryScale: {replicas: 1}`.** One pod of the *new* version comes
up behind `Service bluebird-canary`, whose hash selector the controller has
already repointed at the canary ReplicaSet. The VirtualService is untouched at
100/0, so ordinary users keep hitting stable for the entire gate. The step
completes only once that pod counts as Available, which means both analyses
below are guaranteed to run against a Ready pod and neither needs its own
startup grace.

**Step 1: `version-check`, the identity gate.** A `web` provider GETs
`http://bluebird-canary.bluebird-system.svc.cluster.local:8000/api/version` and
reads `$.version`. The step passes the image being rolled out into the template
via `fieldRef` on `spec.template.spec.containers[0].image`, so the condition is
`hasSuffix("{{args.version}}", ":" + result)`: the canary must report the exact
release, not merely something semver-shaped. The `:` is load-bearing: it anchors
the comparison so a canary reporting `0.29.6` cannot satisfy an image tagged
`10.29.6` or `0.29.60`. `count: 1`, `failureLimit: 0`: nothing external is in
the path, so there is nothing legitimate to flake and nothing to retry.

**Step 2: `api-test`, the functional gate.** Same provider, a single POST to
the canary's `/api/destinations` with a fixed body: a known-good polygon (Tiger
Mountain, Issaquah WA) and `destination_types: [peak]`. The condition is
`len(result.destinations) >= 1`, so the step passes when the canary finds a
peak in the ring. `count: 1`, `failureLimit: 0`, 120 s timeout. Since #760 the
places table answers, and Overpass answers only when the table cannot: no
database, a first fill not yet finished, or a dropped connection. The gate
keeps that fallback because the app keeps it. It asks for no forecast, so
Open-Meteo is off its path, and while the table answers no third party is on
it. Forecast correctness stays with CI: pytest, and the browser suite against
the built image.

Until #787 this step ran a full analysis on the free Open-Meteo quota, which
the cluster shares with every browser on the home network. On a busy day the
pod answered `429` and the release aborted. A release still cannot ship while
discovery cannot answer from the table or from Overpass, but an Open-Meteo
outage no longer holds one. Record: [0230](architectural-decision-records/0230-release-gate-calls-no-third-party.md)

Both gates hit the canary Service in-cluster rather than the public hostname,
which is why the controller needs no route back in through the gateway. The
cost is that ingress and TLS are no longer on the gate path; they are covered by
the stable traffic that never stopped flowing.

**Step 3: `error-rate`, the soak gate.** A `prometheus` provider reads the
canary pods' 5xx share
(`bluebird_forecast_http_requests_total{role="canary",status=~"5.."}` over the
same series without the status filter, both as a 2-minute rate) and requires
it below `0.05`. `count: 3`, `interval: 60s`, `failureLimit: 1`: three readings
a minute apart, of which one may fail. **This is 120 s of wall clock and the
single largest segment of the whole merge-to-live path** (see [Where the time
goes](#where-the-time-goes)).

One 5xx must not abort a release (#519). The canary's 2-minute window holds
about sixteen requests, so one 5xx is over the 0.05 threshold on its own, and
one `api-test` retry after an upstream 502 would fail two readings in a row.
The query therefore answers `0` in two cases, and the true ratio otherwise:

- **Fewer than two 5xx in the window** (a `>= bool 2` factor on the 5xx
  `increase()`). Two is the smallest count that one retry cannot reach:
  `increase()` of a single 5xx reads at most 1.33 after extrapolation
  (measured on the 2026-09-23 canary). A real outage gives many 5xx in two
  minutes and still fails; two 5xx in sixteen requests is 0.125.

  That count holds only on a series that existed before its first 5xx.
  `increase()` measures from an earlier sample, so a series created by its
  first 5xx reads 0 for that one, and the gate would forgive two 5xx on it.
  The pod therefore creates, at 0 when it starts, every 5xx series the
  canary's own requests can produce (`CANARY_ROUTES` in
  `backend/app/telemetry.py`): `GET /healthz`, `GET /api/version` and
  `POST /api/destinations`, each at 500 and at every 5xx its OpenAPI entry
  declares, all with `client="api"`. A 5xx on any other series (another
  route, an undeclared status, or `client="web"`) is still not counted until
  the second one on that series. At weight 0 the canary serves nothing else.
- **Fewer than 10 requests in the window.** The kubelet probes alone send 16
  per window (readiness every 10 s, liveness every 30 s; the measured median
  over 40 pods), and a window under 10 is one that a pod start or stop cuts
  short. 10 stays under 16, so a canary that runs normally is always judged.

Every term keeps `or vector(0)`, so an empty series answers 0 and never errors
the measurement.

Two things about it are worth stating plainly, because they bound what the
120 s buys. The `role` label is real (it reaches Prometheus through the
Rollout's `canaryMetadata`, verified against the live series) so the query is
not silently scoped to nothing. But the canary sits at **0% user traffic** for
the entire gate, so the only requests in that window are the two analysis
probes above plus the kubelet's `/healthz` probes. What the gate therefore
detects is a pod that 5xxs on its own, or on a health probe, rather than a pod
that 5xxs under real load. `or vector(0)` / `clamp_min(…, 1e-9)` make the no-traffic case read as a
clean `0` rather than as an error, which is why an idle canary passes rather
than flaking.

**Promotion.** There is no weighted soak: once step 3 passes, the step index
moves past the end of the list, which lifts the `setCanaryScale` pin. The canary
ReplicaSet scales up to whatever the HPA asks for, three at the floor, *becomes* stable (the controller
repoints the `bluebird` Service's hash selector at it and returns the route to
100/0 against the new pods) and the old ReplicaSet scales down. The cutover is
therefore all-at-once after the gate rather than gradual. History is kept
deliberately short for Argo CD UI legibility by a single knob:
`revisionHistoryLimit: 1`, current plus one previous ReplicaSet. That one knob
bounds `AnalysisRun`s too, because a run whose ReplicaSet is gone is deleted
outright, so what survives is the gates of the last two releases. The
`successfulRunHistoryLimit` / `unsuccessfulRunHistoryLimit` counts are
deliberately **not** set: the controller's defaults sit above that cap and
never bind, and a count low enough to bind is a trap. Those counts are per
Rollout rather than per release, so anything below the number of analysis steps
deletes a gate's run the instant it passes, which is what a former
`successfulRunHistoryLimit: 1` did, leaving green releases looking like they
had only ever run one gate.

**Abort.** If any of the three analyses fails (or someone runs `kubectl argo
rollouts abort`) the canary ReplicaSet scales to zero and the Rollout reports
**Degraded**. Nothing has to snap back: the stable ReplicaSet was never scaled
down and the VirtualService never left 100% stable, so no user request was ever
served by the version that failed.

### How this coexists with Argo CD

The `bluebird` Application is generated by the `public` ApplicationSet
(`Kubernetes-Manifests/public/applicationset.yml`) with automated sync, prune,
and **`selfHeal`**, which would instantly revert the controller's weight
edits mid-rollout. The ApplicationSet therefore carries an
`ignoreDifferences` jq rule matching exactly the destination weights on the
three routes the controller weights (`-stable`, `-api-public`, `-api-keyed`),
so live weight drift is invisible to the diff. A weighted route missing from
that rule is one `selfHeal` would put back mid-rollout. Argo CD's health assessment understands Rollouts natively: the app shows
*Progressing* during a canary, *Healthy* at promotion, and *Degraded* after an
abort **while still being Synced**: an aborted rollout is Rollouts state, not
git drift, so `selfHeal` won't retry it. Remediation flows through git like
everything else: ship the fix as the next release via Path 1; the next
pod-template change supersedes the aborted revision and starts a fresh canary.
`kubectl argo rollouts retry` exists for one-off flakes, but the normal path is
git. [When a release is bad](#when-a-release-is-bad) is the whole procedure.

## When a release is bad

The rule is **fix forward**: a bad release is repaired by the next release,
never by putting an older version back. There is no rollback procedure, and
none is supported. Three facts make it the only rule that holds here:

- **A merge to `main` releases.** `Deploy Bump (zimmertr/Kubernetes-Manifests)` cuts
  `chore/bluebird-image` fresh from `Kubernetes-Manifests/main` on every
  release and sets `newTag` to that release, so a hand pin to an older tag
  lasts only until the next merge, and nothing warns when it is overwritten.
- **A version cannot be withdrawn.** This repository has GitHub immutable
  releases on, so a bad release's `v<version>` tag and its GitHub release
  stay public for good, and the next version is the only one that can carry
  the fix.
- **The cluster follows git.** `Kubernetes-Manifests/main` takes no direct
  commit, and the `bluebird` Application runs `selfHeal`, which puts back
  anything changed on the live objects, a `kubectl argo rollouts undo`
  included.

The pipeline is also the only supported way to deploy. An image built by hand
reports `dev` from `/api/version` unless it is given the build args of Path 1,
step 2, so the canary's `version-check` refuses it; and it carries one
architecture and no SBOM or provenance. Decision record
[0083](architectural-decision-records/0083-fix-forward-no-hand-deploy.md) has the reasoning. A
release run that fails before its image reaches the cluster is a different
problem, with its own recovery: [Finishing a failed release](#finishing-a-failed-release).

### Is it the release, or something else?

Start here. Every command below only reads.

```bash
# The version serving users: the stable pods answer this.
curl -s https://bluebirdforecast.com/api/version

# The rollout: its step and status, the stable and canary images, and one
# AnalysisRun per gate.
kubectl argo rollouts get rollout bluebird -n bluebird-system

# What each gate measured. A run is named bluebird-<hash>-<revision>-<step>:
# step 1 is version-check, 2 is api-test and 3 is error-rate.
kubectl -n bluebird-system get analysisrun
kubectl -n bluebird-system get analysisrun <name> \
  -o jsonpath='{range .status.metricResults[*].measurements[*]}{.phase}{"\t"}{.message}{"\n"}{end}'

# Whether Argo CD applied what git says.
kubectl -n argo-system get application bluebird

# What the pods logged. The label leaves out the preview pods, which share
# the namespace.
kubectl -n bluebird-system logs -l app.kubernetes.io/instance=bluebird -c bluebird \
  --since=30m --prefix | grep -E '\[(WARNING|ERROR)'
```

Then open the `Bluebird` dashboard in Grafana (its source is
`Kubernetes-Manifests/observability/kube-prometheus-stack/files/bluebird-dashboard.json`).
**Pods by build** shows which version each pod runs. **Errors by status** and
**API latency** say whether users are hurt, and **Container restarts per hour**
catches a crash loop. A problem that starts when **Pods by build** changes over
is the release. A problem that starts while the build holds still is most often
an outside service. **Errors by status** does not split by route; in Grafana's
Explore the same counter does:

```promql
sum by (route, status) (increase(bluebird_forecast_http_requests_total{status=~"5.."}[15m]))
```

### Which outside service?

The pod counts every call it makes to a provider, and the dashboard's Suppliers
row plots each count. The table gives the series, its panel, and the text to
look for in the logs above.

| Provider | What the pod fetches | Metric and panel | Log text |
| --- | --- | --- | --- |
| Overpass | discovery and pasted coordinates (`POST /api/destinations`, and the API's analyze routes) | `bluebird_forecast_overpass_requests_total` by `mirror`, `outcome` and `path` (`discovery` or `enrichment`, the pasted-coordinate lookup), and `bluebird_forecast_overpass_fallback_total` by `mirror` and `path`; the panels sum over `path`: **Overpass attempts by mirror and outcome**, **Overpass failovers per hour** | `Overpass endpoint <url> failed:` |
| Open-Meteo | the API's analyze routes only: keyed callers, and unkeyed in-cluster callers such as a PR preview or a port-forward | `bluebird_forecast_openmeteo_requests_total` by `service`, `outcome` and `quota`, and `bluebird_forecast_openmeteo_rate_limited_total` by `scope`: **Open-Meteo attempts by outcome**, **Open-Meteo 429s per hour by scope** | `request failed:`, `rate limited (` |
| NIFC, the Forest Service, NOAA HMS, NASA FIRMS, avalanche.org, SNODAS | the five overlay snapshots and the snow depth grid | `bluebird_forecast_snapshot_refresh_failures_total` by `provider`: **Overlay snapshot refresh failures per hour** | `refresh failed (`, `fetch failed with nothing cached to fall back on` |
| Nominatim | the search box (`GET /api/geocode`) | none | `Nominatim request failed:` |

Two cases need a second look:

- **The web app's forecasts never touch the pod.** Each visitor's browser
  fetches Open-Meteo itself (Outbound in [TRAFFIC.md](TRAFFIC.md#outbound-what-calls-what)),
  so a forecast outage that users see is absent from every series above. Ask
  Open-Meteo directly:
  `curl -s -o /dev/null -w '%{http_code}\n' 'https://api.open-meteo.com/v1/forecast?latitude=47.49&longitude=-121.95&hourly=temperature_2m&forecast_days=1'`.
- **A shed is the pod's own budget, not the provider.**
  `bluebird_forecast_upstream_shed_total` by `provider` and `mechanism`
  (**Upstream sheds**) and the log tokens `event=budget_exhausted`,
  `event=gate_shed` and `event=weight_shed` mean the pod refused work before
  it reached the provider. [LIMITS.md](LIMITS.md) has the caps and the
  `429`/`502`/`503` each one answers with.

An outside outage is not a release problem, and nothing needs to ship. A
release that starts during a lasting Overpass outage fails `api-test` only if
the places table cannot answer either. It then aborts on its own, which is the
gate working ([Step 2](#the-four-steps)). Open-Meteo is not on the gate's path.

### Ship the fix

1. Open a PR in the repository that holds the defect: this one for the app,
   `bluebird-helm` for the chart. The fix can be a revert of the bad PR. Give
   it a `fix:` title: GitHub's revert button titles it `Revert "..."`, and a
   revert ships as a new patch version like any other fix, never as the old
   version.
2. Merge it. Path 1 builds the next version and opens `chore/bluebird-image`,
   which merges itself once its required checks pass; a chart fix travels
   Path 2 instead. [Merge to live](#merge-to-live) has the time each stage
   takes.
3. Follow it:

   ```bash
   gh run list -R zimmertr/bluebird --workflow release.yml --limit 3
   gh pr list -R zimmertr/Kubernetes-Manifests --head chore/bluebird-image --state all --limit 1
   kubectl argo rollouts get rollout bluebird -n bluebird-system --watch
   ```

4. The fix is live when `/api/version` reports the new version.

A defect in `public/bluebird/values.yml` or in an analysis template is fixed by
a `Kubernetes-Manifests` PR to that file. That is a configuration change and
goes through the same required checks as every other write; a PR that sets
`newTag` to an older version is not a fix, for the reasons above.

### While the canary runs

There is nothing to do. Users stay on the stable version through all three
gates, because the canary takes no user traffic until it is promoted. What the
operator sees meanwhile:

- Argo CD shows `bluebird` as `Progressing`. `kubectl argo rollouts get` shows
  the step, the canary image beside the stable one, and the running
  AnalysisRun. `/api/version` still reports the old version, and **Pods by
  build** shows one pod of the new version beside the stable set.
- When a gate fails, the Rollout aborts itself: the canary scales to zero, the
  Rollout reports `Degraded`, and Argo CD shows `Synced` and `Degraded`.
  `/api/version` never changed, and no user request reached the failed
  version. Read the failed AnalysisRun's measurements with the command above,
  then ship the fix as the next release. It supersedes the aborted revision and
  starts a fresh canary.
- Do not promote by hand: `kubectl argo rollouts promote --full` skips the
  gates that are left (revision 209 went out that way, see
  [Merge to live](#merge-to-live)). Do not `undo` either, for the `selfHeal`
  reason above. When the failed measurement is plainly an outside outage, such
  as `received non 2xx response code: 502` from `api-test` (every Overpass
  mirror failed while the places table could not answer),
  `kubectl argo rollouts retry rollout bluebird -n bluebird-system` runs the
  gates again on the same version once the provider is back. It moves no
  version, so it is not a rollback.

## Where the time goes

Measured on 2026-09-15 from the GitHub Actions API, the Argo CD `Application`'s
sync history, and the Argo Rollouts controller's own log (issue #368), and the
pull request path again from 2026-10-15 to 2026-10-28 (issue #794). Every
number below is an observation, not a budget. Re-measure before citing one: the
method is written beside each figure so it can be repeated.

### The pull request path

Today, from #1061. Over the 30 green runs of 2026-12-16 to 2026-12-18 before
it, a run took 477 s median (575 s p90, 591 s max) and none finished within
300 s. `Browser Smoke & Axe` finished last in the median run: it started at
100 s and took 370 s, 303 s of it the suite. Two changes took that apart:

- **The suite runs on seven runners**, the `Browser Suite` jobs: the Chromium
  specs in five shards of four workers, the motion specs on one worker, and
  WebKit. `Browser Smoke & Axe` is now a job that passes only when all seven
  do. Run 50396926219 on 2026-12-18 ran each job ten times, 110 jobs with no
  failure. The slowest job took 98 s median with five shards and 119 s with
  four. One job took 401 s because its checkout waited 300 s on a GitHub
  timeout, and its tests took the usual 58 s.
- **The browser and Lighthouse jobs start at the image's upload.** `Docker
  Build` stops there, and `Image Check` runs the scan and the structure test
  beside them. They used to wait for both, 35 s median.

The first run of the new shape (50396926219) reported its last required check
180 s after it started. Record: [0468](architectural-decision-records/0468-the-browser-suite-runs-on-seven-runners.md)

The rest of this section is how the job reached its earlier shape, under #794.

`pr.yml` before #794: 150 runs from 2026-10-15 to 2026-10-22, read from the
Actions API, successful jobs only.

| Job | Median | p90 | Max |
| --- | --- | --- | --- |
| `Browser Smoke & Axe` | 177 s | 228 s | 389 s |
| `Lighthouse Budgets` | 84 s | 101 s | 129 s |
| `Frontend Typecheck & Tests` | 83 s | 94 s | 374 s |
| `Docker Build` | 66 s | 85 s | 104 s |
| `Backend Tests` | 59 s | 79 s | 95 s |
| `Planet Fill` | 51 s | 59 s | 86 s |
| `Database Tests` | 42 s | 49 s | 66 s |
| `Python Lint` | 10 s | 14 s | 26 s |
| **whole run** | **251 s** | **331 s** | **395 s** |

The whole run took 147 s on 2026-09-15 (#368), before `Browser Smoke & Axe`
existed. That job `needs` `Docker Build`, so the critical path was the two of
them, and the browser job spent its time in two steps: the suite on one worker,
and `npx playwright install --with-deps chromium`, which ran apt on every run.
On 2026-10-22 apt waited 588 s on a slow mirror (job 120075136268).

#794 timed the alternatives on 2026-10-27 and 2026-10-28 with a temporary
matrix job in PR #805, ten runs per variant: run 40623715965, then 40626408663,
then 40733848241. Times are medians unless marked.

- **Workers.** With every spec in one invocation, one worker took 192 s and
  flaked 0 times in ten, two workers 158 s and 2 times, four workers 143 s and
  7 to 8 times, whichever way Chromium was installed. Every failure was in a
  file that reads layout while it moves: `centring`, `panelMotion` and
  `chartTap`, and in the second round `rowTap`. Those four now run alone on one
  worker after the rest (the `motion` project in `playwright.config.ts`, which
  has the numbers). With those four apart, the third round ran the rest on two
  workers in 126 s and on four in 115 s, and the motion specs in 58 s after
  either; neither flaked in ten. The rest runs on four.
- **Install.** `--with-deps` took 19 s (38 s p90, 47 s max). Chromium alone
  took 1 s (1 s p90, 8 s max), from the browser cache the job already keeps.
  Pulling the pinned Playwright image took 29 s (31 s p90, 34 s max). None
  flaked on one worker, and `popupFit` and `scaleBar`, which measure text, pass
  without the fonts apt installed. The job installs Chromium alone.
- **Hand-off.** `setup-buildx` and a replay of the build from the Actions
  cache took 7 s and 9 s, 16 s together (22 s p90).
  Downloading it as an artifact and `docker load` took 2 s and 4 s, 6 s
  together (9 s p90). `Docker Build` pays 1 s to save it and 3 s to upload it,
  once. The artifact is 50 MB; this page used to guess 200 MB. Both
  `Browser Smoke & Axe` and `Lighthouse Budgets` now load it.

The suite's own time moves about 30 s between batches of one configuration (one
worker, the same install: 192 s in one batch of ten, 222 s in another), so a
smaller difference is noise.

After #794, from run 40733848241 on 2026-10-28. One run is one sample for each
job. The `Browser Smoke & Axe` row adds the ten four-worker matrix jobs of that
run, which ran the same steps.

| Job | Run 40733848241 | Before, median |
| --- | --- | --- |
| `Browser Smoke & Axe` | 178 s (matrix: 200 s median, 207 s p90, 211 s max) | 177 s |
| `Lighthouse Budgets` | 99 s | 84 s |
| `Frontend Typecheck & Tests` | 82 s | 83 s |
| `Backend Tests` | 81 s | 59 s |
| `Docker Build` | 72 s | 66 s |
| `Planet Fill` | 50 s | 51 s |
| `Database Tests` | 49 s | 42 s |
| `Python Lint` | 11 s | 10 s |
| **whole run**, to the last required check | **256 s** | **251 s** |

The browser job looks no faster than the 177 s above because the suite grew
over those 150 runs. The fair comparison is the same suite on the same day: on
one worker, with apt and the cache replay, the whole job took 260 s (277 s p90)
in run 40623715965, and the final shape takes 200 s (207 s p90). The whole run
on the same terms, from the first required job's start to the last one's end
(the Actions API's `started_at` and `completed_at`), took 321 s in that run and
230 s in run 40735470275, the first without the matrix job; the 256 s in the
table above had twenty matrix jobs queued beside it. The critical
path is still `Docker Build` (72 s) then `Browser Smoke & Axe` (178 s).
`Lighthouse Budgets` starts beside the browser job and finishes about 80 s
before it.

Every job stops at `timeout-minutes: 15`, one number for all of them. It is
over twice the slowest job in the 150 runs above (389 s), and keeps a hung step
from holding its runner to GitHub's 360-minute default.

Three consequences, and two of them are reasons *not* to optimise:

- **Nothing done to a job off the critical path moves the wall clock.** This is
  why caching pip in the Python jobs was measured and then removed rather than
  kept: see the `setup-python` comments in `pr.yml`.
- **The Trivy database is already cached.** `trivy-action` wraps its own
  `actions/cache` around both the pinned binary (42 MB, 2.1 s to restore) and
  the vulnerability DB (80 MB, 3.7 s), keyed `cache-trivy-<date>` with
  `restore-keys: cache-trivy-`. `image-scan.yml` and `release.yml`'s scan use
  the same action and therefore the same key, so they already share one copy. There is nothing
  to add.
- **The npm cache was costing more than it saved.** `npm ci` measured 4 s on a
  cold cache and 4–5 s on a warm one, while restoring the cache cost 2 s inside
  `setup-node`. It also held 50 entries and 2.80 GB. Removed.

**`pr.yml` triggers on `pull_request` only.** It used to carry a `push` trigger
as well, and ran the whole workflow twice per commit: the two events name
different refs, so the `concurrency` group could not collapse them, and all 20
sampled runs were such a pair. They ran in parallel, so nobody waited longer:
the cost was a second set of runners per commit and two races to write the same
cache keys, which fed straight into the budget problem below. The trade is that
a branch pushed with no pull request open gets no checks until one is opened.
Every check branch protection requires is a `pull_request` check anyway.

Branch protection requires eighteen contexts, set in zimmertr/yggdrasil's
`repos/zimmertr/bluebird.yml`: `Python Lint`, `Frontend Typecheck & Tests`,
`Backend Tests`, `Database Tests`, `Planet Fill`,
`Docker Build / Docker Build (zimmertr/bluebird)`,
`Docker Build / Docker Build (zimmertr/bluebird-fill)`,
`Image Check / Image Check (zimmertr/bluebird)`,
`Image Check / Image Check (zimmertr/bluebird-fill)`, `Browser Smoke & Axe`,
`Lighthouse / Lighthouse`, `Dependency Review / Dependency Review`,
`PR Title / PR Title` and the five `Lint /` checks (record [0306](architectural-decision-records/0306-ci-takes-yggdrasil-v3.md)). The
Lighthouse gate joined on 2026-10-06 under #375, as `Lighthouse Budgets`,
after 54 passes and 0 failures over its first 60 PR runs. The ones with a
` / ` call a yggdrasil module, and GitHub names such a check `<this job> / <module job>`
(record 0276). **A job here cannot be renamed or deleted on its own**: branch
protection matches the name exactly, and a name it requires that no longer
reports strands every open pull request. That is also why `Browser Smoke & Axe`
is a job of its own behind the `Browser Suite` matrix: the matrix reports one
check per shard, and their number can change without the required list.
`Aggregation vectors in sync` was required too
from 2026-09-15 until #380 deleted the job, and it had to leave the required
list in the same change.

### The repository's Actions cache

Measured 2026-09-15, and the single largest source of variance in every build
number on this page: **10.73 GB across 1,297 entries**, against GitHub's 10 GB
per repository. Over the limit means evicting least-recently-used entries
continuously, and what gets evicted is the buildx layer cache that `Docker
Build` and `Build & Push` read (and `Lighthouse Budgets` did, until #794). A layer cache that is
sometimes there is what `Docker Build` ranging 38–63 s and `Build & Push`
ranging 36–142 s look like.

Where it was going:

| Holder | Entries | Size |
| --- | --- | --- |
| caches on **closed** pull requests' merge refs | 428 | 3.40 GB |
| `setup-node` npm caches, one ~56 MB copy per branch | 50 | 2.80 GB |
| everything else, mostly live buildx scopes | 819 | 4.53 GB |

GitHub scopes a cache to the ref that wrote it and **never reclaims a closed
pull request's**: 18 closed, merged pull requests were still holding 32% of
the whole budget. `cache-cleanup.yml` now deletes a pull request's caches when
it closes, through yggdrasil's `cache-cleanup` module, and the npm cache is gone, which together is about 6.2 GB that stops
competing with the Docker layers.

Caches expire on their own after 7 days unread, so the cleanup only removes
entries that were going to die anyway; it removes them on the day the pull
request closes instead. To reclaim an existing backlog by hand, from a token
with `actions: write`:

```bash
gh cache list --limit 100 --json id,ref --jq '.[] | select(.ref | startswith("refs/pull/")) | .id' \
  | xargs -n1 gh cache delete
```

### The release path

`release.yml`, 20 full releases, measured before it moved onto yggdrasil's
release module (record 0278), so the job names are the old ones: `Determine
Version` is now `Version`, `Create GitHub Release` is `Tag and Release`, and
the two bumps are the `Deploy Bump` jobs. Jobs hand off in about 2 s.

| Job | Median | Range |
| --- | --- | --- |
| `Determine Version` | 16 s | 12–31 s |
| `Build & Push` | 92 s | 36–142 s |
| `Create GitHub Release` | 13 s | 11–16 s |
| `Update Kubernetes Manifests` | 11 s | 8–18 s |
| `Bump Helm Chart appVersion` | 10 s | 8–13 s |
| **whole run** | **151 s** | 88–311 s |

`Scan Pushed Image` (#634) is newer than these runs and is not in the table;
it runs between `Build & Push` and every later job, so its time adds to the
whole run and to the first segment of [Merge to live](#merge-to-live).
The fill's build (#760) is newer still. It runs beside the app's, and
the scan waits for both, so it lengthens a release only when it is the slower
of the two. Until #918 it always was: in release run `43309167706` (v0.137.0)
it took 3m 40s against the app's 1m 07s, 170.6 s of that in its arm64
`apt-get` under QEMU against 14.8 s for the same step on amd64. It is built
for amd64 alone since, which only the cluster runs.

`Build & Push` is the multi-arch build, and within it one step dominates.
In release run `34916818009` the **arm64 `npm run build` took 35.6 s against
3.0 s for the identical amd64 step**: the emulation penalty on the one stage
whose output does not depend on the architecture at all. Everything else in the
arm64 half was a cache hit. That is why the Dockerfile's frontend stage is
pinned with `--platform=$BUILDPLATFORM`: the stage runs once, natively, and both
images copy the same `dist/`. Verified output-neutral by building the frontend
for amd64 and cross-building it from arm64 and hashing `/app/static` in each
resulting image: identical, 21 files.

Since record 0278 the image bump waits on `Tag and Release`, as the chart
bump always did, which puts that job's time (13 s median for its predecessor
above) back in front of every production deploy (#368 had removed it). The
module runs every bump after the release. The chart bump once had to: until
bluebird-helm's record 0005, `bluebird-helm/release.yml` read `appVersion`
from `repos/zimmertr/bluebird/releases/latest` as it packaged, so a PR opened
early raced that read onto the previous version.

### Merge to live

The path a human actually waits on, end to end. Segment medians, from the
sources named in the last column.

| Segment | Median | Range | Measured from |
| --- | --- | --- | --- |
| squash-merge → image bump PR opened | 133 s | 88–168 s | `release.yml` run start → `Update Kubernetes Manifests` end (n=20) |
| image bump PR open → merged | 20 s | 14–47 s | `chore/bluebird-image` PR `created_at` → `merged_at` (n=30) |
| merged → Argo CD begins syncing | 43 s | 4–182 s | merge commit → `Application.status.history[].deployStartedAt` (n=9) |
| Argo CD applies the sync | 4 s | 3–8 s | `deployStartedAt` → `deployedAt` (n=9) |
| canary pod up (`setCanaryScale`) | 21 s | 21 s | Rollout step 0 → 1 (revisions 206, 207) |
| `version-check` | 1 s | None | Rollout step 1 → 2 (revision 206) |
| `api-test` | under 1 s | None | Revision 56 (2026-10-28), the first rollout on the discovery gate: its one measurement started and finished in the same second. The 13 s median of revisions 206 and 207 was the analyze gate's, before #787 |
| `error-rate` | **120 s** | fixed | Rollout step 3 → 4 (revisions 206, 207) |
| promotion + service cutover | 23 s | 21–25 s | step 4 → `RolloutCompleted` |
| stable scale-up, old ReplicaSet down | 30 s | 30–31 s | `RolloutCompleted` → `RolloutHealthy` |
| **total** | **~6 min 40 s** | | |

Two segments are larger than anything else and neither is a workflow:

- **`error-rate`, 120 s.** `count: 3 × interval: 60s`, fixed by the template.
  It is the biggest single segment of the path and it is a deliberate gate, not
  a knob. Its limits are written up under [Step 3](#the-four-steps).
- **Argo CD detection, 0–182 s.** There is **no webhook**: the Argo CD server is
  a cluster-internal `LoadBalancer` with no public ingress, so `main` moving in
  `Kubernetes-Manifests` is discovered by polling. The cluster runs the chart
  defaults, `timeout.reconciliation: 120s` with
  `timeout.reconciliation.jitter: 60s`, which is exactly the 0–180 s window the
  nine observations fall in. Shortening the interval shortens the segment
  proportionally and a webhook would cut it to about a second, but both are
  cluster changes rather than workflow ones, and 43 s sits next to the 120 s
  gate that follows it. Left at the chart defaults deliberately (TJ,
  2026-09-15).

One more thing the canary log says, and the reason the numbers above exclude
revision 209: that release was promoted by hand. The controller logged
`Rollout completed update to revision 209: Full promotion requested`, and
`error-rate` was terminated after 1 of its 3 readings, 12 s into its 120 s.
Revisions 206 and 207 ran the full gate, which is why they are the ones
measured.

## PR preview environments

Every PR from a branch in this repo into `main` builds an image;
**owner-authored** PRs additionally get a live, per-PR preview environment.

```mermaid
flowchart LR
    dev(["Developer / TJ"])

    subgraph BB["zimmertr/bluebird"]
        pr["PR opened / updated"]
        checks["pr.yml<br/>typecheck, ESLint, Vitest, ruff, mypy, pytest, OpenAPI + API-type drift,<br/>database tests against PostGIS, planet fill build + suite + Trivy,<br/>hadolint, docker build, then beside each other:<br/>Trivy scan (sticky comment) + structure test,<br/>Lighthouse budgets, browser smoke + axe on seven runners"]
        title["pr-title.yml<br/>PR Title: yggdrasil's pr-title module checks the type<br/>(also on a title edit)"]
        automerge["dependabot-auto-merge.yml<br/>yggdrasil's auto-merge module: a Dependabot patch<br/>or minor fix merges once the checks pass"]
        lint["lint.yml<br/>yggdrasil's lint module: actionlint, zizmor,<br/>Semgrep's base-image digest rule"]
        preview["pr-preview.yml<br/>yggdrasil's pr-preview module, pull_request<br/>(same-repo PRs into main)"]
        label["label: create pr container"]
        comment["sticky preview-URL comment"]
    end

    dhpr["GHCR<br/>ghcr.io/zimmertr/bluebird-pr:pr-N-headsha"]

    subgraph CL["Cluster"]
        appset["ApplicationSet bluebird-pr<br/>pullRequest generator"]
        app["Application bluebird-pr-N<br/>namespace bluebird-pr-system"]
        env(["pr-N.ganymede.sol.milkyway"])
    end

    dev -->|open / push| pr
    pr --> checks
    pr --> title
    pr --> automerge
    pr --> lint
    pr --> preview
    preview -->|build + push| dhpr
    preview -->|owner PR only| label
    preview --> comment
    label -->|Argo polls every 150s| appset
    appset --> app
    dhpr -->|image override| app
    app --> env
    pr -.->|PR closed or label removed: automated prune| env
```

- `pr.yml`'s backend job runs `scripts/generate_openapi.py --check` after pytest.
  `backend/openapi.json` is committed so an API change lands as a reviewable diff
  instead of hiding inside Python, and this step fails the PR when the app and
  the snapshot disagree. Regenerate with `cd backend && python
  scripts/generate_openapi.py`. The script pins `APP_VERSION` to `dev` before
  importing the app, so `info.version` stays deterministic and a released build
  never reads as drift.
- `pr.yml`'s frontend job runs on the Node major named in `.node-version`,
  which `setup-node` reads through `node-version-file`. That file is the one
  place the major is written: the root `Makefile` reads it for every local
  check, and the `Dockerfile` keeps a literal `node:<major>-alpine` tag, because
  a `FROM` line reads no file. `backend/tests/test_node_version.py` fails when that tag and the
  file disagree, so CI always tests the runtime the image builds with.
- `pr.yml`'s frontend job runs `npm run check:api` before the typecheck. The
  SPA's wire types are hand-written, and `frontend/src/api-schema.d.ts` (generated from the committed snapshot above) is what the typecheck holds them
  against, so the same contract change has to land on both sides of the repo in
  one PR. Regenerate with `cd frontend && npm run generate:api`. The generator
  is a package of its own (`frontend/tools/api-types`, with its own lockfile, which
  Renovate keeps current) because it needs the TypeScript 5 compiler API while
  the app runs TypeScript 7; the script installs it, so the job adds no step.
- `pr.yml`'s frontend job then runs **ESLint** (`npm run lint`), after the
  typecheck and before Vitest. It is `frontend/tools/eslint`, a second package
  apart for a sharper version of the same reason: typescript-eslint refuses
  TypeScript 7 outright, so the linter carries its own TypeScript 6. Its
  `package.json` overrides `minimatch` to `^11.0.1`, ahead of the `^10` that
  ESLint and typescript-eslint still ask for, because only 11 fixes
  GHSA-g3hv-75wg-m249; it can go once they catch up, and `npm ci` fails if
  the lock ever leaves the override. Record: [0275](architectural-decision-records/0275-eslint-tools-override-minimatch-to-11.md) The rules
  are typescript-eslint recommended, `react-hooks/rules-of-hooks` and
  `react-hooks/exhaustive-deps` as errors, and the syntactic class and metric
  bans that used to be regular expressions inside `styles.test.ts` and
  `metrics.test.ts`, plus the per-file checks under `tools/eslint/checks/` that
  used to be `?raw` text tests (issue #408). Warnings fail the job
  (`--max-warnings 0`), which is what makes a suppression that silences nothing
  a build error. The script then runs `tools/eslint/selftest.js`, which lints
  the fixtures and fails unless each ban reports its own violation and nothing
  else, and each per-file check reports every message it carries: a selector
  that matches nothing otherwise reads as a clean tree.
- `pr.yml` calls yggdrasil's **docker-build** module twice with the release's
  two images, the app and the fill, as one matrix job each. **Docker Build**
  lints each Dockerfile, builds the amd64 image and uploads it, and **Image
  Check** loads that image and scans it
  with **Trivy** (`ignore-unfixed`: Debian/Alpine no-fix CVEs never gate). The
  report lands in the job step summary and as a **sticky PR comment** (matched
  by its `image-scan` header, so it can't clobber the preview-URL comment).
  The job fails only on **fixable Critical/High** findings. File-level
  exclusions live in yggdrasil's default **`trivy.yaml`**, which this module,
  the release scan and the weekly scan all read, so the gate that admits an
  image and the gates that check it later cannot disagree. Today its only
  entry skips pip's vendored-source SBOM, which Trivy would otherwise read as
  installed inventory (this repo found it, in its own copy, record 0278). This repo passes
  the module its build arguments, and for the app's image the Actions layer
  cache and **`tests/structure-test.yaml`**, which container-structure-test runs against
  the built image for what only a built image can show: the sentinel
  `APP_VERSION` reaches `/api/version` and the schema, `/docs` loads Swagger UI
  from the image and names no third-party host, the SPA and Swagger UI's files
  are in it, and the license notices ship (#571): the bundle's own notice beside
  it, `third-party-licenses.txt` naming every direct dependency in
  `frontend/package.json` and `backend/requirements.in`
  (`backend/tests/test_structure_test.py` holds the file's list to both), and
  `/app/LICENSE`. What the app answers for those files over HTTP is the
  backend's own tests (`test_static.py`, `test_notfound.py`), against stand-ins
  at the same paths. Record: [0298](architectural-decision-records/0298-the-image-is-checked-by-a-structure-test.md) The
  build itself fails before that when a bundled or installed package has no
  license text, so this job is where a missing notice turns a PR red.
- `pr.yml`'s **Database Tests** job (#760) runs the backend tests marked `db`,
  the shared cache's schema, readers and writers, against a PostgreSQL 19 with
  PostGIS built from `backend/tests/db/Dockerfile`. The database builds and
  starts in the background while Python installs, and the job waits for it
  over TCP for up to two minutes. It is a job of its own so `Backend Tests`
  keeps its time; `Backend Tests` skips those tests, since it has no database.
  `make test-backend-db` is the same run locally.
- `pr.yml`'s **Planet Fill** job (#760) builds the fill's test stage while the
  same test database starts in the background, and runs the fill's suite
  against it (unit tests, and an end to end fill of a small fixture planet).
  `Docker Build` and `Image Check` lint, build and scan the fill's image beside the app's,
  under the same fixable Critical/High gate, with a sticky comment of its own
  (record [0306](architectural-decision-records/0306-ci-takes-yggdrasil-v3.md)).
  It keeps no Actions layer cache, for the reason the fill's release build
  keeps none. `make test-fill` is the same run locally, and `Python Lint` checks
  `fill/` beside `backend/`.
- `pr.yml`'s **Lighthouse** job runs after `docker-build` through yggdrasil's
  `lighthouse` module, which loads the image that job saved as an artifact,
  serves it, and audits `/` three times with **Lighthouse CI**. It fails the PR when the first screen crosses a
  byte or timing budget. The budgets and the reasoning live in
  **`.github/lighthouserc.js`**; two choices there make it a gate rather than a
  weather report: every third-party host is blocked (a gate that goes red when
  OpenFreeMap is slow teaches everyone to ignore it), and the default mobile
  preset is used, whose throttling is a simulation and therefore reproducible to
  the millisecond. It reports as `Lighthouse / Lighthouse` and is a required
  check (#375, 2026-10-06, then as `Lighthouse Budgets`), which is what closes the one path around it: a
  Renovate update below a major arms auto-merge, and GitHub completes that on `main`'s
  required checks alone, so before this a bump that crossed a budget could
  merge and release with the job red. It became required only after its
  spread was measured, and the measurement is in the comment at the top of
  `lighthouserc.js`: every byte budget identical to the byte across 12 CI
  runs, the timing medians well inside theirs, and 54 passes with 0 failures
  over the 60 PR runs before that. It also asserts the
  **accessibility category** as an error, because that score is a set of pass
  or fail markup checks rather than a timing curve.
- `pr.yml`'s **Dependency Review** job calls yggdrasil's `dependency-review`
  module, which fails a PR that adds a package version with a known High or
  Critical vulnerability. It reports as `Dependency Review / Dependency
  Review`. Record: [0306](architectural-decision-records/0306-ci-takes-yggdrasil-v3.md)
- `pr.yml`'s **Browser Suite** jobs (issue #412) also run after
  `docker-build` and load the same artifact. Each serves the image on its
  runner and runs one script of **`frontend/e2e/`**: `test:chromium` in five
  shards, all but four specs on four workers, `test:motion`, those four, which
  read layout mid-move, on one, and `test:webkit`, the phone tests on Safari's
  engine. The Chromium jobs install **Chromium alone** with `npx playwright
  install chromium` and no `--with-deps`, since the runner already carries the
  libraries it needs. Only the WebKit job runs apt. Each browser's folder is
  cached under the exact Playwright version, since each release pins its own
  builds. **Browser Smoke & Axe** is the required check, and passes only when
  every one of them does. The suite draws a ring
  and analyzes,
  opens a share link, clicks the map under the legend stack and scrolls the
  stack, and runs **axe** on the panel, the results, and the Layers
  popover. Every third-party host is answered from fixtures, and a request that
  no handler claims fails the test, so the job spends no Open-Meteo quota and
  cannot go red on someone else's outage. Axe fails on serious and critical
  violations only, and there are none today. A violation can only be accepted
  by an entry in `KNOWN` in `accessibility.spec.ts`, and an entry that stops
  occurring fails too. On a red run each failed job uploads its HTML report,
  with a trace and a screenshot per failure, as `playwright-report-<job>`. The pinned
  `mcr.microsoft.com/playwright` image is for local runs only
  (`docs/DEVELOPMENT.md`): on a runner it was measured at a 29 s pull against
  1 s to install Chromium alone ([The pull request path](#the-pull-request-path)).
- `pr-title.yml`'s **PR Title** job calls yggdrasil's **pr-title** module,
  which fails a PR whose title doesn't start with one of the ten types
  yggdrasil's release reads, since that title becomes the squash
  commit's and decides the release. It runs on `opened`, `edited`, `reopened`
  and `synchronize`, so fixing the title fixes the check without a push, and it
  is a workflow apart from `pr.yml` so a title edit does not restart the whole
  suite. It needs no secret, so fork and Dependabot PRs run it the same way.
  It checks the type only: it no longer names the bump the merge will release
  or warns on a major (record 0276). It is a required check, as
  `PR Title / PR Title`.
- `dependabot-auto-merge.yml`'s **Dependabot auto-merge** job calls yggdrasil's
  **auto-merge** module, which arms a squash merge on a patch or minor update
  Dependabot opens and skips every other PR. Those are its security updates,
  most of them for a package only a lock file names. It arms the merge with
  `AUTO_MERGE_PAT`, a Dependabot secret, because a run Dependabot starts
  cannot read Actions secrets and a merge made with `GITHUB_TOKEN` would start
  no release. It is not a required check.
- `lint.yml`'s **Lint** job calls yggdrasil's **lint** module: actionlint and
  zizmor's pedantic audits over the workflows, and
  Semgrep's rule that every Dockerfile `FROM` carries a digest. They are
  required checks, as `Lint / actionlint`, `Lint / zizmor` and
  `Lint / semgrep` (record 0279).
- `pr-preview.yml` calls yggdrasil's **pr-preview** module on
  **`pull_request`**, for PRs into `main`. A fork's run gets no write token and
  no secret, and the module skips it; Renovate's branches live in this repo, so
  its runs get the `packages: write` the job asks for. Record:
  [0300](architectural-decision-records/0300-previews-build-through-yggdrasils-module.md)
  It builds `ghcr.io/zimmertr/bluebird-pr:pr-<N>-<head_sha>`,
  pushes it with the job's own `GITHUB_TOKEN`, and skips the build when that
  tag is already in GHCR: a re-run or a
  reopen on the same head commit asks for the same tag, and the image already
  there is from the same source. Its cache is written under the PR's own ref,
  so `cache-cleanup.yml` removes it when the PR closes.
- **Preview tags can be replaced.** GHCR has no immutable tags, so a token
  that can write `ghcr.io/zimmertr/bluebird-pr` can replace the image behind
  a live preview's tag, and a preview's image reaches the same cluster as
  production. No such token is stored: the push uses the job's own
  `GITHUB_TOKEN`, which ends with the run (record 0280).
- For the owner's own PRs it applies the **`create pr container`** label and posts
  a sticky comment with the preview URL, under the module's `pr-preview` header. Other authors (e.g. Renovate) still
  build an image but get no label, so no preview pod spins up.
- Argo CD's `bluebird-pr` `ApplicationSet` uses a `pullRequest` generator that
  polls GitHub for the label every 150s and templates `bluebird-pr-<N>` from the
  OCI chart, overriding the image tag, setting `publishFullApi: true` (the #240
  allowlist is off in a preview, so its analyze routes need no key), and
  injecting the `PREVIEW_BANNER` / `PREVIEW_PR` / `PREVIEW_COMMIT` env
  (surfaced by `/api/config` → the SPA banner) plus `LOG_LEVEL=TRACE`. Closing
  the PR prunes the environment, and `cache-cleanup.yml` deletes that PR's
  Actions caches.
- **A preview reads production's database and runs none of its own** (#760).
  The `ApplicationSet` sets `database.enabled: false`, `existingSecret:
  bluebird-database-preview` and `readOnly: true`, so the chart renders no
  database and no fill, and the pod connects with `bluebird_preview`, a login
  that can only read (`pg_read_all_data`). A preview therefore shows real
  places and overlays with no fill of its own, and keeps its counters in its
  own memory. The maintainer accepted this on one condition (2026-10-18): only
  while that database holds nothing but public data the fill can rebuild. If
  it ever holds anything else, previews must stop reading it. Record:
  [0183](architectural-decision-records/0183-previews-read-production-read-only.md)
- **A preview lives for as long as its PR carries `create pr container`.** It
  has no age limit. The maintainer ends one by removing the label or closing the
  PR; the generator then stops templating `bluebird-pr-<N>` on its next poll, the
  ApplicationSet deletes the Application, and its resources finalizer prunes what
  it deployed. A push to an owner's PR re-adds the label through
  `pr-preview.yml`, so a preview whose label was removed comes back with the next
  commit, or by adding the label by hand. Previews keep `LOG_LEVEL=TRACE`.
  Record: [0110](architectural-decision-records/0110-previews-live-while-labelled.md)
- **Previews run in their own namespace, `bluebird-pr-system`**, after
  Kubernetes-Manifests#1391; until it merges they run in `bluebird-system`
  beside production. The namespace is created by `root-appprojects` from
  `public/bluebird-pr/appproject.yml`, with `istio-injection: enabled` and Pod
  Security `restricted` on `enforce`, `warn` and `audit`, so the `bluebird-pr`
  project holds no cluster-scoped permission. Each preview's Gateway,
  VirtualService, Service and Deployment are rendered into it by the chart,
  which takes every namespace from the release; previews serve plain HTTP on
  their LAN hostnames, so no certificate is involved.
  Record: [0110](architectural-decision-records/0110-previews-live-while-labelled.md)

## Unattended maintenance

Two loops keep shipped artifacts current with nobody initiating a change: a
weekly re-scan of the released image, and Renovate's dependency PRs, which
merge themselves below a major. Both funnel into Path 1, so the [prod
canary](#inside-the-prod-canary-argo-rollouts) still gates everything they
produce. The next two sections give the details.

```mermaid
flowchart LR
    subgraph SCAN["Weekly image re-scan"]
        cron["image-scan.yml<br/>cron, Trivy"]
        released["GHCR<br/>latest released images"]
        sarif["Security tab<br/>SARIF alerts"]
        email["failure email<br/>fixable Crit/High only"]
    end

    subgraph DEP["Dependency updates"]
        bot["Renovate<br/>PRs, seven days after a release"]
        merge["squash auto-merge<br/>after required checks"]
        review(["TJ reviews<br/>major"])
    end

    rel["release.yml<br/>Path 1: canary to prod"]

    cron -->|scan| released
    cron --> sarif
    cron -->|only when actionable| email
    email -.->|fix: merge base-image PR| bot

    bot -->|below a major| merge
    bot -->|major| review
    merge --> rel
    review -.-> rel
```

## Scheduled image scan

PR-time scanning gates what gets *published*, but CVEs are disclosed after
images ship. The released image rots while nothing rebuilds it.
`image-scan.yml` (weekly cron + `workflow_dispatch`) calls yggdrasil's
**image-scan** module, which re-scans the **latest released**
`ghcr.io/zimmertr/bluebird:<semver>` with Trivy, and since #760
`ghcr.io/zimmertr/bluebird-fill:<semver>` beside it, one matrix leg each with
`fail-fast: false`. The app's alerts keep the `trivy-released-image` category,
so their history holds, and the fill's land under `trivy-released-fill-image`.
For the fill, the remedy is the Renovate base-image PR for
`fill/Dockerfile`, or with none, the next merge to `main`, whose release
rebuilds the fill without a layer cache and takes Debian's current fixes:

The moment of release is covered by [the release scan](#the-release-scan),
which scans both platforms of the pushed digest before production moves. This
job is the later check: CVEs disclosed after that scan, on the amd64 half.

- **Always:** SARIF upload → code-scanning alerts in the repo **Security tab**.
- **Gate:** the job fails (triggering GitHub's workflow-failure email) only
  when a **fixable Critical/High** vulnerability exists, i.e. only when there
  is something to do. It refuses through Trivy's own `severity` and
  `exit-code` inputs, as the PR gate does, and the failure names each image's
  remedy from `image-scan.yml`. Expected remediation: merge the open
  Renovate base-image PR (below), which cuts a patch release on the fresh
  base and rolls it out through Path 1.

**When there is no base-image PR to merge.** Alpine fixes a package days to
weeks before the `python:3.15-alpine` image rebuilds carrying it, so the
pinned image can be the newest one published while the packages under it are
not. Renovate moves the base only when the image is rebuilt, so it has
nothing to open, and this is the case that failed the 2026-09 scans (seven fixable HIGH util-linux CVEs against a
base tag that was already the newest published). The Dockerfile answers it
with `RUN apk upgrade --no-cache` in the runtime stage, which pulls the
current Alpine index at build time rather than waiting on the base.

That layer runs on every build. It sits after the `APP_*` build arguments,
and BuildKit keys a `RUN` on every argument in scope, used or not, so a new
`APP_COMMIT` rebuilds it against Alpine's index of the day; the only layers
under it are `USER` and the metadata, so nothing of pip's or the frontend's
work is repeated. Until PR #717 it sat above the pip install, keyed on the base
digest alone, and between base moves every build served the cached copy: a fix
Alpine published into that gap stayed out of every release until someone ran
`gh cache delete --all`, which is how v0.105.0 shipped zlib 1.3.2-r0 with
1.3.2-r1 already in Alpine's index and the base the newest published (alert
39, CVE-2026-85091, 2026-10-14). **The remedy is the next merge to `main`**:
its release rebuilds the layer and ships the fix, and nothing needs clearing.
Record: [0197](architectural-decision-records/0197-apk-upgrade-on-every-build.md)

This job scans a published image rather than a checkout, and reads the same
scan settings as the PR gate, yggdrasil's default `trivy.yaml`. That is
deliberate: without the PR gate's exclusions, an image could pass `pr.yml`
and then fail here on findings that gate had already ruled out.

## Scorecard

`scorecard.yml` runs yggdrasil's `scorecard` module every Monday and on every
push to `main`. OpenSSF Scorecard's findings go to the Security tab, and
nothing fails a PR. Record:
[0306](architectural-decision-records/0306-ci-takes-yggdrasil-v3.md)

## Dependency updates

Renovate opens the update PRs: the backend's pip locks, every npm package
(`/frontend`, its three tool packages and `/frontend/e2e`), the base images in
`/`, `/fill` and `/backend/tests/db`, and the GitHub Actions.
`.github/renovate.json` extends zimmertr/yggdrasil's shared preset, which holds
the rules every repo of TJ's uses, and adds only Bluebird's own. Record: [0284](architectural-decision-records/0284-renovate-under-yggdrasils-preset.md)
In the type generator's package Renovate ignores TypeScript **major** bumps: it is pinned to
5 because `openapi-typescript` loads the compiler API and peers on `^5.x`, which
is why it is a package apart from the app in the first place. The linter's
package ignores them for the same reason, one major later: typescript-eslint
throws on TypeScript 7 rather than degrading, so that package stays on 6. Renovate arms **squash
auto-merge on everything below a major** (minor, patch, digest and pin), and
GitHub completes the merge once `main`'s required checks pass; **major bumps
wait for manual review**, and so does a Python minor. Each PR's body says auto-merge is on, and Renovate's
Dependency Dashboard issue lists every update that is open, waiting out its
seven days, or held.

Three things narrow what an auto-merged update can bring with it (#633):

- **Every release waits seven days** before Renovate proposes it
  (`minimumReleaseAge` in the preset). A patch or minor
  auto-merges as soon as the required checks pass and a merge to `main`
  deploys, so before the wait a release published the day before the
  weekly run was live the same morning (vite 8.3.1, #556: opened 06:48, merged
  06:51 on 2026-10-01). The npm worms of 2025 were pulled within hours to a few
  days of publication. The wait applies to version updates only: Renovate's
  **security** updates skip it, so a fix for a published advisory still
  arrives at once. Dependabot's security updates stay on as a repo setting,
  and a patch or minor one merges itself through `dependabot-auto-merge.yml`;
  a major waits for TJ. Record: [0352](architectural-decision-records/0352-dependabots-security-fixes-merge-themselves.md)
  Two things don't wait: a yggdrasil module release, which
  is TJ's own, and an image whose registry gives no publish date (GHCR, Quay,
  ECR), which nothing can age.
- **No `npm ci` runs install scripts.** The image build, both `npm ci` steps in
  `pr.yml`, the two tool-package installs in `frontend/package.json` and the
  `Makefile` all pass `--ignore-scripts`. The app's lockfile holds two packages
  with a script, `fsevents` (macOS only) and `@scarf/scarf` (install telemetry
  pulled in by `swagger-ui-dist`), and no package needs one on Linux, so a
  build-chain release that adds a script cannot run it on the runner or in the
  builder. The bundle the image serves was byte-identical with and without the
  flag (2026-10-06).
- **The backend installs from a hashed lock.** `backend/requirements.in` holds
  the direct pins and `backend/requirements.txt` is pip-compile's lock of it,
  every indirect distribution included and every one hashed; the image
  installs it with `pip install --require-hashes`, so a package missing from it
  or a download that does not match fails the build. Renovate's `pip-compile` manager
  bumps the pin in the `.in` file and recompiles both locks with the command
  in each lock's header, on the pip-tools version `make lock-backend` pins
  (`requirements-dev.txt` is
  the same lock plus the test tools). The manager's `lockFileMaintenance` is
  off: it would open a "Refresh pip-compile outputs" PR that moves every
  indirect pin to its newest release at once, with no seven-day wait. The
  dependency graph reads
  `requirements.txt`, which is what puts Starlette and the rest of the indirect
  set in front of the alerts. Regenerating the lock by hand is `make
  lock-backend` ([DEVELOPMENT.md](DEVELOPMENT.md#the-backends-dependency-lock)).

In practice what auto-merges is everything below a major: `pip` and `npm` patches and minors, action bumps, and base-image digests. Every GitHub Action is pinned
to a commit SHA with its exact version in a comment (#632), and Renovate moves
the SHA and the comment together. The Dockerfile's base
images are pinned as `tag@digest`, with the tags floating at the minor
(`python:3.15-alpine`, `node:26-alpine`): a new major is a runtime bump that
waits for review, a new Python minor (`python:3.16-alpine`) waits for review too, because
Python's minors are its breaking releases (a rule of the preset), and a
rebuild of the image under the same tag arrives as a digest PR, which merges
itself. The fill's `debian:trixie-slim` and the test
database's `postgres:19-trixie` are pinned the same way (#760). The test database's PostGIS package names its major (`postgresql-19-postgis-3`), so a major bump of that tag moves the package in the same PR. A Node major bump also fails `Backend Tests` until the
same PR moves `.node-version` to match, which is what keeps CI on the image's
runtime. Base-OS *patch* fixes no longer arrive unannounced at the next build:
they come as that digest PR. Every Docker Hub image, these and the Makefile's, is pulled through `mirror.gcr.io`, Google's cache of Docker Hub, so a Docker Hub outage or rate limit doesn't fail CI, and Renovate still reads its tags and publish dates from Docker Hub (zimmertr/yggdrasil record 0070).

The merge is the Renovate app's, so no token of this repo drives it. A merge
made with the default `GITHUB_TOKEN` would be suppressed by GitHub's recursion
guard and never fire `release.yml`'s `on: push`, so the update would land on
`main` but never ship. An app's merge does fire it, so an auto-merged
update deploys through Path 1 like any other merge: the prod canary still gates
the rollout.

The same trap applies to Path 1 step 6's auto-merged `appVersion` bump, which is
why that `gh pr merge` runs under `GH_PAT`: a `GITHUB_TOKEN`-driven merge there
would land the bump on `bluebird-helm/main` without ever firing Path 2, leaving
the chart unpublished.

## A single change, end to end

```mermaid
sequenceDiagram
    actor Dev as Developer / TJ
    participant BB as bluebird
    participant DH as GHCR
    participant KM as Kubernetes-Manifests
    participant HELM as bluebird-helm
    participant ARGO as Argo CD

    Dev->>BB: merge PR to main
    BB->>DH: push bluebird:0.21.1 and bluebird-fill:0.21.1
    BB->>DH: scan both pushed digests, amd64 and arm64 (Trivy)
    BB->>KM: open/update image newTag=0.21.1 PR + arm auto-merge
    BB->>HELM: open/update appVersion bump PR + arm auto-merge
    KM->>KM: auto-merge image PR (after required checks)
    KM->>ARGO: auto-sync
    ARGO->>ARGO: canary rollout (new image)
    Note over Dev,ARGO: New code is now live via the image tag.
    HELM->>HELM: auto-merge appVersion PR (after the chart check)
    HELM->>DH: helm push chart (new version)
    HELM->>KM: open/update preview + stable chart PRs
    KM->>KM: auto-merge preview PR (after required checks)
    KM->>KM: auto-merge stable PR (after required checks)
    KM->>ARGO: auto-sync
    ARGO->>ARGO: no canary, since the chart change moves only labels and the fill CronJob's image
```

That last step is specific to an `appVersion`-only chart release, where the pod
template never changes. A chart release that alters prod's render lands the same
way and rolls out as a canary: see [What a stable chart bump
costs](#what-a-stable-chart-bump-costs).

## Conventions

- **PR title → bump** (both repos). The squash commit's title is the PR title,
  and the release reads that line alone:

  | PR title | Bump |
  | --- | --- |
  | any type below with `!` before the colon: `feat!:`, `fix(ui)!:`, `chore!:` | major |
  | `feat:`, `feat(scope):` | minor |
  | `fix`, `perf`, `refactor`, `chore`, `docs`, `style`, `test`, `ci`, `build`, each with an optional `(scope)` | patch |

  The body never counts: a `BREAKING CHANGE:` footer, or a body line that
  starts `fix!:`, changes nothing, so a major is always the title's `!`
  ([0080](architectural-decision-records/0080-major-from-the-title-only.md)). A title that starts
  `BREAKING CHANGE:` names no type, so it is not read, and the PR Title check
  refuses it. The types are lowercase, so the check refuses `Feat:`. A `!` anywhere else
  in the title (`fix: stop the crash!`) is not a major. Renovate's
  `chore(deps):` and `fix(deps):` and the release bot's `chore(release):` titles are patches.
  A title no pattern reads still releases a patch, which is why the `PR Title`
  check exists. The types live in yggdrasil's `actions/version/version.sh`,
  which `bluebird-helm`'s release uses too.
- **Cutting 1.0.0: the app first, then the chart.** The chart goes to 1.0
  with the app (TJ, 2026-10-01), and neither major happens by itself: each
  repository needs a merged PR whose title carries `!`. Merge in this order:

  1. The app PR with `!` in its title. It releases `ghcr.io/zimmertr/bluebird:1.0.0`,
     and Path 1 step 6 opens the automatic chart PR, titled `chore(release):
     bump chart appVersion to 1.0.0`. That title has no `!`, so by itself it
     releases a chart **patch** (for example 0.15.22) whose default image is
     the app's 1.0.0. It merges itself; let it, and let that chart release
     finish.
  2. Then a chart PR of your own with `!` in its title, for example `chore!:
     ...`. It must change a file under `charts/**`,
     because the chart release workflow fires only on those paths, and it
     should not touch the `appVersion` line the automatic PR edits. Merging it
     releases chart **1.0.0**, with the app's 1.0.0 as its `appVersion`,
     which the automatic PR already wrote to `Chart.yaml`.

  Not the other way round: a chart `!` PR merged before the app's 1.0.0
  exists releases chart 1.0.0 with the newest pre-1.0 app as its default image,
  and the automatic PR that follows the app's 1.0.0 then releases chart 1.0.1.
  Do not put the `!` on the automatic PR either: auto-merge is armed the
  moment it opens, so retitling it races its own merge. The engine runs behind
  this order are in [0080](architectural-decision-records/0080-major-from-the-title-only.md).
- **Finishing a release.** In this repo, "Re-run failed jobs" finishes a
  failed release, and an old release is never re-run after a newer one
  shipped. `bluebird-helm`'s release skips a tag or chart that already exists,
  so a re-run there finishes it too. See
  [Finishing a failed release](#finishing-a-failed-release).
