---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0193-hub-import-returns-the-whole-post-envelope-payload.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 687377c6e6e8b86163fb2c91e4f414faf6d002bdd849c9f31a7722423ceb8dff
---

# Frontend ADR-0193: Hub import returns the whole post-envelope payload

## Context

The hub-import fetcher and tests rely on envelope-only peeling.

## Decision

Return model, version, detection, hub metadata, file lists, byte counts, and duration as one HubImportResult.

## Consequences

No import-card sibling can be dropped by a singleton heuristic.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/hubImport.test.ts:1`, `src/lib/resources/hubImport.test.ts:2`, `src/lib/resources/hubImport.test.ts:46`, `src/lib/resources/hubImport.test.ts:47`

```text
// Hub-import resource fetchers — URL/method/body wire contract + the resource-owned
// dig over the multi-part payloads (the envelope peel alone keeps every sibling).
// apiFetch strips {success,data} only; the fetcher returns the whole
// multi-part payload the import card renders — no sibling can be dropped.
```

### `src/lib/resources/hubImport.ts:3`, `src/lib/resources/hubImport.ts:4`, `src/lib/resources/hubImport.ts:5`

```text
// Post-envelope shape: POST /hub-import/models → {model, version, detection, hubRef,
// stagedFiles, hubFiles, stagedBytes, hubBytes, durationMs} = HubImportResult. The
// multi-part payload IS the result type — apiFetch's envelope-only peel keeps every sibling.
```
