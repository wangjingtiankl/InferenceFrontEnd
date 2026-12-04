---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0076-easing-and-stagger-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d19182f5040f4dae5a34f1c1cd1ac1afab02095283d80d631237fe71e44225ec
---

# Frontend ADR-0076: Easing and stagger semantics

## Context

Different motions communicate different meanings; generic easing makes loops or progress misleading.

## Decision

Reserve deck easing for landing entry, symmetric in-out for ambient loops, linear for constant-speed progress/marquees, and shared stagger tokens.

## Consequences

Progress must not appear to decelerate, loops must not jump at seams, and grid changes should not need hand-tuned delays.

See [archived source comments](archive/source-comments/0076-easing-and-stagger-semantics.md).
