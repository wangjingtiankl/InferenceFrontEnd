---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0164-deployment-timeline-and-failure-are-durable-read-models.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cae3869b34b0f681246c3f6b736ac7c0253a2c5fec8d949ff5d89f5b00acd1e3
---

# Frontend ADR-0164: Deployment timeline and failure are durable read models

## Context

Deployment timeline and failure types mirror persisted lifecycle facts.

## Decision

Keep failure absent when no failure exists and retain durable code/message after hard delete without container logs.

## Consequences

The console can explain bring-up and failure without pretending logs or nonexistent failure facts are available.

See [archived source comments](archive/source-comments/0164-deployment-timeline-and-failure-are-durable-read-models.md).
