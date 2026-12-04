---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0407-landing-mechanism-explains-the-reserved-access-model-without-invented-guarantees.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e3dd56d798bdabfa794c775e64727786f394e94f327ab7887795978fb1934537
---

# Frontend ADR-0407: Landing mechanism explains the reserved-access model without invented guarantees

## Context

mechanism.tsx explains how the platform reserves and serves accelerator capacity.

## Decision

Use the mechanism section to state the reservation and delivery contract, distinguish it from a benchmark guarantee, and keep scaling claims bounded by published service limits.

## Consequences

The explanation is concrete without promising unsupported throughput, availability, or hardware.

See [archived source comments](archive/source-comments/0407-landing-mechanism-explains-the-reserved-access-model-without-invented-guarantees.md).
