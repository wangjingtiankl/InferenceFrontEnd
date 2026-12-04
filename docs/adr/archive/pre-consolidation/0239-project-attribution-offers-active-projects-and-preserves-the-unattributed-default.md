---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0239-project-attribution-offers-active-projects-and-preserves-the-unattributed-default.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3c8920dd8ec18e2180408d7fe449b5fd1a8e4523f669003b624a74c7f342681b
---

# Frontend ADR-0239: Project attribution offers active projects and preserves the unattributed default

## Context

Workload creation may omit attribution, but archived projects reject new attribution.

## Decision

Offer only active projects and keep the empty choice as unattributed; the backend returns 409 for an archived project selected through stale UI.

## Consequences

The picker matches server acceptance and does not invent a project when none was chosen.

See [archived source comments](archive/source-comments/0239-project-attribution-offers-active-projects-and-preserves-the-unattributed-default.md).
