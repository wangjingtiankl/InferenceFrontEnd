---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0239-project-attribution-offers-active-projects-and-preserves-the-unattributed-default.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 28c11451b925c754a16e82125a921e0a5f4cc6596907728ffe98fc0b3dbd0fc2
---

# Frontend ADR-0239: Project attribution offers active projects and preserves the unattributed default

## Context

Workload creation may omit attribution, but archived projects reject new attribution.

## Decision

Offer only active projects and keep the empty choice as unattributed; the backend returns 409 for an archived project selected through stale UI.

## Consequences

The picker matches server acceptance and does not invent a project when none was chosen.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ProjectSelect.tsx:1`, `src/components/ProjectSelect.tsx:2`, `src/components/ProjectSelect.tsx:3`, `src/components/ProjectSelect.tsx:4`, `src/components/ProjectSelect.tsx:5`

```text
// Shared client-project picker (gh #199 slice 1) — the optional attribution
// field on every workload create form (datasets / training / eval / reserved
// purchase). Only ACTIVE projects are offered: an archived project refuses
// new attribution server-side (409 projects.PROJECT_ARCHIVED), and the empty
// choice is "unattributed" (the backend's absent-projectId default).
```
