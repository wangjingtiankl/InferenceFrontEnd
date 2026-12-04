---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0423-landing-section-shells-own-labels-and-blueprint-decoration.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7052e10ed3e4ef0202c133cf550671bbdcde5fda530f67b9972073d7bfde5f34
---

# Frontend ADR-0423: Landing section shells own labels and blueprint decoration

## Context

shared.tsx wraps landing sections with shared eyebrow labels and background treatment.

## Decision

Keep section numbering and labels in the shared shell, and use blueprint decoration only as a low-contrast background layer.

## Consequences

Labels cannot drift from the section index and decoration does not reduce text contrast.

See [archived source comments](archive/source-comments/0423-landing-section-shells-own-labels-and-blueprint-decoration.md).
