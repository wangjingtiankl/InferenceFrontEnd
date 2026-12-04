---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0019-deterministic-demo-locale-pin.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8378be0296ee9d21fa18bf78a905e296ce8328e975aa222e7d10e703f4b2750c
---

# Frontend ADR-0019: Deterministic demo locale pin

## Context

The recording must not inherit a developer locale or persisted language preference.

## Decision

Set LOCALE_KEY to zh in an init script before the app reads it.

## Consequences

Renaming the key requires updating the recorder or the Chinese master can start in another language.

See [archived source comments](archive/source-comments/0019-deterministic-demo-locale-pin.md).
