---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0064-live-release-verification.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d1c1f79e0ada173ced150ecec3fe1a61b1ba02d3e5d238cd082fdbbe043389d6
---

# Frontend ADR-0064: Live release verification

## Context

A successful restart does not prove the intended build is serving or the backend is reachable.

## Decision

Verify live version identity and readiness after cutover.

## Consequences

Tag/restart mistakes or unhealthy upstreams fail the release instead of going unnoticed.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/release-console.mjs:204`

```text
// 9. 线上核验：版本号必须自称是这次构建，探活必须绿。
```
