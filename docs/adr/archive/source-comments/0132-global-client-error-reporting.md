---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0132-global-client-error-reporting.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3819d20acb871e3ba8d5513ef91328aa151afb36e087ea03970952bd13c1c42e
---

# Frontend ADR-0132: Global client error reporting

## Context

The application entry installs global browser error reporters.

## Decision

Forward window.onerror and unhandledrejection to the client-event endpoint through the shared fire-and-forget, throttled, deduplicated reporter.

## Consequences

Client crashes outside React boundaries are observable without adding rendering work or duplicate event storms.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/main.tsx:17`, `src/main.tsx:18`

```text
// Dogfood observability: window.onerror + unhandledrejection →
// POST /observability/client-events (fire-and-forget, throttled, deduped).
```
