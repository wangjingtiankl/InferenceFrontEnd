---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0344-billing-ranges-commit-explicitly-and-stay-mount-stable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 30dfe76029b08377910206980026140fa25105c3d9bf63129c8476bd0b96431c
---

# Frontend ADR-0344: Billing ranges commit explicitly and stay mount-stable

## Context

Usage queries must not rerun on every draft keystroke, and a default date window must not drift during a mounted session.

## Decision

Key queries from an explicitly committed range and capture the default window once at mount.

## Consequences

Draft edits remain local until fetch/preset, and query keys and default Date objects stay stable.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/useUsageRange.ts:7`, `src/pages/billing/useUsageRange.ts:8`, `src/pages/billing/useUsageRange.ts:9`, `src/pages/billing/useUsageRange.ts:12`, `src/pages/billing/useUsageRange.ts:13`, `src/pages/billing/useUsageRange.ts:14`

```text
// Billing's committed date range: from/to are the form inputs, range is the
// committed pair the usage query keys on (commit happens in
// handleFetch/handlePreset, never live on keystroke).
// The default window is the window this hook mounted with: a render-time
// clock read would drift mid-session and re-derive two Date objects on every
// render for a value only the first render consumes.
```
