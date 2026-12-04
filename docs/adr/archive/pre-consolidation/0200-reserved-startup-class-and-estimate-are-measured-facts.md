---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0200-reserved-startup-class-and-estimate-are-measured-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 040852fbdbbc7ef753426dce51fdd33952aa5e4ecb89df9829e7137498b7bcb0
---

# Frontend ADR-0200: Reserved startup class and estimate are measured facts

## Context

Reserved quote startup fields and tests distinguish delivery class, P90, observed interval, and null.

## Decision

Compute hot only from attested replicas across every provider that can seat the arrangement, publish a P90 at the sample floor or an observed interval below it, and never invent estimatedReadyAt.

## Consequences

The declaration step can describe first-load risk without turning an anchorless quote into a false ready-time promise.

See [archived source comments](archive/source-comments/0200-reserved-startup-class-and-estimate-are-measured-facts.md).
