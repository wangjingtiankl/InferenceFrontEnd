---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0475-deployment-lifecycle-outbox-events-and-demo-timing.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2fa6dc7bdaa7b09557d47427f05b7e787bb204d632c0418281eed861b755ed81
---

# Frontend ADR-0475: Deployment lifecycle outbox events and demo timing

## Context

The mock compresses lifecycle timing while preserving event payload and durability semantics.

## Decision

Pure tick functions advance dwell-based states. Ready events carry endpoint causes and failures carry error causes; only persisted outbox event kinds reach timelines, never transient states. Warm-pool startup completes inside Retry-After, ready fixtures use recent transition timestamps, idle drain is compressed for repeatable demos, eval dwell exceeds one polling interval, validation fills missing detection, and durable failure facts outlive deleted deployment rows.

## Consequences

The demo remains observable without waiting production durations, while timeline and deletion behavior match the backend contract; mock durations are not backend SLAs.

See [archived source comments](archive/source-comments/0475-deployment-lifecycle-outbox-events-and-demo-timing.md).
