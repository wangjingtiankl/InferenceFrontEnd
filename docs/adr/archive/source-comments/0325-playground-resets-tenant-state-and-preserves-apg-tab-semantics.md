---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0325-playground-resets-tenant-state-and-preserves-apg-tab-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1d6e84979c507ec149d3df078e0d917f9e17327f5f665ebe30d0c428d504f943
---

# Frontend ADR-0325: Playground resets tenant state and preserves APG tab semantics

## Context

Playground holds credentials, deployment selection, streamed output, timers, and abort state across a multi-tab interface. Org switches and stream updates create isolation and accessibility hazards.

## Decision

Org changes remount the page to reset all tenant state atomically. Tabs use automatic activation with Arrow and Home/End behavior, both panels stay mounted while content mounts lazily behind enabled gates, error classification has one taxonomy owner, auto-follow reset uses a ref because the follow hook appears only after commit, and a single prioritized live region announces phase transitions rather than every token.

## Consequences

Credentials and output must never cross org boundaries, every tab aria-controls target must exist, keyboard focus and selection must move together, errors must outrank transient saved notices, and streaming counters must remain silent to avoid screen-reader storms.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/Playground.tsx:32`, `src/pages/Playground.tsx:33`, `src/pages/Playground.tsx:34`, `src/pages/Playground.tsx:35`, `src/pages/Playground.tsx:63`, `src/pages/Playground.tsx:64`, `src/pages/Playground.tsx:84`, `src/pages/Playground.tsx:85`, `src/pages/Playground.tsx:112`, `src/pages/Playground.tsx:113`, `src/pages/Playground.tsx:119`, `src/pages/Playground.tsx:120`, `src/pages/Playground.tsx:121`, `src/pages/Playground.tsx:122`, `src/pages/Playground.tsx:123`, `src/pages/Playground.tsx:151`, `src/pages/Playground.tsx:152`, `src/pages/Playground.tsx:153`, `src/pages/Playground.tsx:219`

```text
// Org switch = tenant-context reset: remount wipes key/deployment/output/
// timers/abort state atomically instead of hand-clearing each field —
// a stale key can never linger in the input or get persisted into the
// new org's slot by run().
// APG tabs, automatic activation: Arrow keys move focus AND select the tab,
// Home/End jump to first/last. Focus is moved imperatively after selection.
// run()/clear() reset auto-follow synchronously; the follow hook exists only
// after this render commits, so its reset arrives via this ref indirection.
// ONE code classifier (src/lib/error-taxonomy.ts) — no prefix/substring
// double-checks; exact/prefix on code regardless of the domain prefix.
// ONE live region on the page: phase transitions only. The streaming <pre>,
// per-tick countdowns and char counters stay silent — announcing every token
// would be a screen-reader storm. Priority: error > key-saved > cold-start
// hold > streaming > connecting > done-summary > idle — err first because
// the 2s saved-notice window must never mask a failed run.
// No org context → the standard no-org branch (the guard owns the inset),
// exactly like the other console pages. Every hook above already ran, so
// the hook count stays stable across the ready/blocked transition.
/* both panels stay mounted so every tab's aria-controls resolves;
          contents mount lazily — KeysTab's fetches stay enabled-gated */
```
