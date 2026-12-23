# 0460. A dated `.trivyignore` entry while one platform's packages lag

- Status: Accepted
- Date: 2026-12-17
- Decider: the maintainer (TJ), who chose to let the finding through for a while over waiting for Alpine or dropping arm64; the file and its expiry are the author's (git is the source)
- Issues and PRs: the failed releases of #1087, #1089 and #1085, and of the six merges from #1088 to #1096
- Cited in code as: record 0460, in `.trivyignore`
- Guide: [`docs/CICD.md`](../CICD.md), The release scan

## Context

The release scans its own push on `linux/amd64` and `linux/arm64` and holds the tag and both bump PRs on any fixable Critical or High (records 0105 and 0278). On 2026-12-16 Trivy began reporting CVE-2026-119586 (High) in `sqlite-libs` 3.54.1-r0, fixed in 3.54.1-r1. Alpine 3.24 published r1 for x86_64 that day, and the runtime stage's `apk upgrade` (record 0197) put it in every amd64 build. Its aarch64 index had published nothing since 2026-12-15, so every arm64 build still installed r0. The releases of #1087, #1089 and #1085 all failed on that one leg, leaving production two versions behind `main`. The remedy `docs/CICD.md` gives, the next release, could not work: the next build would take the same r0.

## Decision

- `.trivyignore` at the repository root lets CVE-2026-119586 through until 2027-01-15 (`exp:`), with a comment saying why. CVE-2026-124747 and CVE-2026-38754 joined it on 2026-12-18, to the same date.
- Trivy reads `.trivyignore` from its working directory by default. The PR gate, the release scan and the weekly rescan in yggdrasil's modules all run Trivy from a checkout of this repository and pass no ignore file of their own, so one file reaches all three, and the three still judge an image alike.
- An entry is for a fix one platform has and another lacks, never for a finding with no fix anywhere, which `ignore-unfixed` already passes. Each one carries an `exp:` date, so a forgotten entry stops hiding the finding on its own, and it comes out as soon as the scan no longer needs it.

## Evidence

- 2026-12-17: Alpine 3.24 `main` APKINDEX listed `sqlite-libs` 3.54.1-r1 for x86_64 (built 2026-12-16 09:11 UTC) and 3.54.1-r0 for aarch64 (built 2026-12-08). The aarch64 index's newest package was built 2026-12-15 12:31 UTC, the x86_64 index's 2026-12-16 22:54 UTC.
- Release run 49942545147 (#1085, v0.146.0): `Scan Pushed Image (ghcr.io/zimmertr/bluebird, linux/arm64)` failed on this one finding, and the amd64 leg and the fill's passed. Runs 49914696230 (#1089) and 49912942371 (#1087) failed on the same leg.
- Every node in the production cluster reported `amd64` (`kubectl get nodes`, 2026-12-17). The arm64 image serves pulls outside it.
- The scan log shows `INPUT_TRIVYIGNORES` empty and Trivy run as `trivy image <ref>` from the workspace root, so Trivy's default ignore file applies.
- 2026-12-17: Trivy 0.70.0 in Docker, with yggdrasil's default `trivy.yaml`, `TRIVY_PLATFORM=linux/arm64` and the release's flags, scanned `ghcr.io/zimmertr/bluebird:0.146.0`. It exited 1 on this one finding without `.trivyignore` in its working directory and 0 with it.
- 2026-12-18: the six releases from #1088 to #1096 failed on the arm64 leg. The last, run 50390862294, found CVE-2026-124747 and CVE-2026-38754 (both High) in `busybox`, `busybox-binsh` and `ssl_client` 1.37.0-r32, and the amd64 leg passed. Alpine 3.24's x86_64 index listed 1.37.0-r35. Its aarch64 and armv7 indexes stood at 2026-12-15 in 3.22, 3.23, 3.24 and edge, while the other platforms' `main` indexes were all dated 2026-12-18. Alpine's tracker has it as [infra 10893](https://gitlab.alpinelinux.org/alpine/infra/infra/-/work_items/10893), open and without a stated cause.
- 2026-12-22: Alpine 3.24's aarch64 `main` index (last modified 06:42 UTC) listed `sqlite-libs` 3.54.1-r1 and `busybox`, `busybox-binsh` and `ssl_client` 1.37.0-r35, the same as x86_64. The arm64 image of v0.155.10 carried all four. Trivy 0.70.0 in Docker found nothing High or Critical in its Alpine packages on `linux/arm64` without `.trivyignore`, so all three entries came out, and the file with them.

## Alternatives rejected

- Waiting for Alpine's aarch64 builder. It changes nothing in this repository, but every merge until then fails its release, and there was no published date for the builder to catch up.
- Releasing amd64 alone. It would end the arm64 image for everyone who pulls it, to fix a lag in one package.
- A `trivy.yaml` of this repository's own with the ignore in it. A caller's `trivy.yaml` replaces yggdrasil's default whole, so it would have to copy the pip SBOM skip too, and the copy would drift from the default.
