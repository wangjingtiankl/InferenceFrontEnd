---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0323-observability-keeps-customer-copy-free-of-retired-machine-accounting.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 98acd460199694957ae86c0aec7b046b242dec29f7f6c1ea7651b541049d5be4
---

# Frontend ADR-0323: Observability keeps customer copy free of retired machine accounting

## Context

Observability presents time-windowed operational data and settled customer amounts. Its raw payload can still contain legacy machine-accounting units that no longer belong on the tenant face.

## Decision

Empty memo inputs are module constants, the Today preset anchors at mount rather than reading a clock during render, only settled amounts are shown, and the entire raw payload is withheld when it carries retired per-second card accounting. The Layout health probe is the single global probe.

## Consequences

Preset highlighting must not drift across midnight, memo identities must remain stable, machine units must not leak through either summary or raw views, and health must not be probed twice.

See [archived source comments](archive/source-comments/0323-observability-keeps-customer-copy-free-of-retired-machine-accounting.md).
