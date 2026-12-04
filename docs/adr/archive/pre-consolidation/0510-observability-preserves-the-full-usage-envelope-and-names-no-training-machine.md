---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0510-observability-preserves-the-full-usage-envelope-and-names-no-training-machine.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a06a98ae91d18e3c0bcb22f991b2134b9bd89230e5f1b808f7bcb7d38a547576
---

# Frontend ADR-0510: Observability preserves the full usage envelope and names no training machine

## Context

Observability has usage and advancedAccess siblings after peeling.

## Decision

It returns per-domain aggregates plus advancedAccess.granted and no records. Domains publish CNY and customer count; card-seconds stay internal and training progress names no card.

## Consequences

Consumers read both keys and progress without machine details.

See [archived source comments](archive/source-comments/0510-observability-preserves-the-full-usage-envelope-and-names-no-training-machine.md).
