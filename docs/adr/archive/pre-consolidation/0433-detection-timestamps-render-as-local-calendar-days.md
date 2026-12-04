---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0433-detection-timestamps-render-as-local-calendar-days.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ab3ea1fec7a694481ff66ce816f77c49798d48585fc28c3fb57227a81086aed7
---

# Frontend ADR-0433: Detection timestamps render as local calendar days

## Context

VersionsCard and its tests display detectedAt provenance dates.

## Decision

Treat detectedAt as the fact timestamp and format the local calendar day; do not slice an ISO string into a UTC date.

## Consequences

Users in non-UTC timezones see the correct local day and tests verify calendar semantics.

See [archived source comments](archive/source-comments/0433-detection-timestamps-render-as-local-calendar-days.md).
