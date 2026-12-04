---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0066-observable-build-identity-across-release-surfaces.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1d0c5912f188e50ba8e534d27b824b9a2b5ae880cb92db860ae056eae7bb3143
---

# Frontend ADR-0066: Observable build identity across release surfaces

## Context

Production drift was visible only through bundle hashes, making the serving commit hard to identify.

## Decision

Pass SOURCE_COMMIT into the build and reuse it for version.json, footer and client-event reports; fall back to git HEAD locally and verify identity plus absence of mock keys before release.

## Consequences

Runtime and telemetry identify one commit; inconsistent SOURCE_COMMIT breaks traceability, and dry runs must not validate stale dist as the new build.

See [archived source comments](archive/source-comments/0066-observable-build-identity-across-release-surfaces.md).
