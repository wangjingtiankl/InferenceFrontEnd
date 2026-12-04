---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0439-playground-output-preserves-empty-and-long-raw-states.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7eb955b1e83b8ffa3e2a735975a406fe8b704cb6048927a9c07782a639c64e6a
---

# Frontend ADR-0439: Playground output preserves empty and long raw states

## Context

OutputTerminal renders streamed answer text, placeholders, and optional raw diagnostics.

## Decision

Keep an explicit placeholder for empty output and collapse long raw content without dropping the ability to inspect it.

## Consequences

The terminal remains readable during startup and after large responses while diagnostics stay available.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/OutputTerminal.tsx:58`, `src/pages/playground/OutputTerminal.tsx:59`, `src/pages/playground/OutputTerminal.tsx:158`

```text
// empty answer pane reads as a light placeholder; the dark terminal surface
// appears only once tokens (or a live stream) give it something to show.
/* raw SSE frames are diagnostic detail, not the answer — collapsed by
          default so they stop competing with the completion output */
```
