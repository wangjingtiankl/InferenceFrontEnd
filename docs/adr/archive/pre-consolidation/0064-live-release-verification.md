---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0064-live-release-verification.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 45c8135ce999c2fea757935106217fdb0ad5c77738410a921f616356e6aeaf17
---

# Frontend ADR-0064: Live release verification

## Context

A successful restart does not prove the intended build is serving or the backend is reachable.

## Decision

Verify live version identity and readiness after cutover.

## Consequences

Tag/restart mistakes or unhealthy upstreams fail the release instead of going unnoticed.

See [archived source comments](archive/source-comments/0064-live-release-verification.md).
