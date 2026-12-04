---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0396-landing-comparison-examples-declare-workload-and-self-host-input.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c477ee2405ae969b8a2d55eea4ba909f4079cb283eff31bd83025c77c977cf03
---

# Frontend ADR-0396: Landing comparison examples declare workload and self-host input

## Context

compare.tsx defines the illustrative cloud-self workload and the self-host cost field.

## Decision

Use the published 13B, 8K-token, concurrency-8 workload as the comparison example, and model self-hosting as one monthly machine-cost number rather than machine selection.

## Consequences

Readers can reproduce the comparison and are not asked to infer GPU inventory or hidden cost components.

See [archived source comments](archive/source-comments/0396-landing-comparison-examples-declare-workload-and-self-host-input.md).
