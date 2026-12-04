---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0270-package-compression-and-number-movement-preserve-the-narrative.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 27103b235800d90946345fe51a55c75f2e92172998fb96f86b11a2227cd3beb9
---

# Frontend ADR-0270: Package compression and number movement preserve the narrative

## Context

The package becomes a mint ticket at the gate, and three online numbers are carried back to training.

## Decision

Use a bounded compression window that returns to full scale at training, reveal the numbers after deployment, and fade the group as tickets take them away.

## Consequences

The animation communicates transformation and reuse rather than duplication.

See [archived source comments](archive/source-comments/0270-package-compression-and-number-movement-preserve-the-narrative.md).
