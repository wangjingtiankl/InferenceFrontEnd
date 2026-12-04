---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0223-json-search-highlighting-escapes-data-query-and-replacement-independently.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 112c155e269f815d90e0aed595edc51de4ed3f3d28e338df0e69eaefda90025d
---

# Frontend ADR-0223: JSON search highlighting escapes data, query, and replacement independently

## Context

JsonViewer owns the repository’s only dangerouslySetInnerHTML sink.

## Decision

HTML-escape JSON before regex replacement, escape query metacharacters, and insert only a constant mark string. Keep &<> escaping bounded to element content and do not reorder.

## Consequences

Search highlighting cannot turn JSON or user input into executable markup.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/JsonViewer.tsx:91`, `src/components/JsonViewer.tsx:92`, `src/components/JsonViewer.tsx:93`, `src/components/JsonViewer.tsx:94`, `src/components/JsonViewer.tsx:95`, `src/components/JsonViewer.tsx:96`

```text
// SECURITY (the repo's ONLY dangerouslySetInnerHTML sink — REACT-XSS-001):
// three invariants keep search from becoming an XSS sink — `json` is
// HTML-escaped BEFORE the regex replace, the user query is
// metacharacter-escaped, and the replacement stays this constant <mark>
// string. escapeHtml's &<>-only set suffices because the output lands in
// element content, never an attribute. Do not reorder.
```
