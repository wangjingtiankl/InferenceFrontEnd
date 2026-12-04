---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0154-minimal-react-hook-harness-replaces-testing-library.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 63b65585b4f13ed035078096a327363a1bac9defa3c5dd3785ad7267b22e54af
---

# Frontend ADR-0154: Minimal React hook harness replaces Testing Library

## Context

src/test/testkit.tsx supplies renderHook without @testing-library/react.

## Decision

Use React 19 act plus createRoot in jsdom and expose the latest hook return value.

## Consequences

Page-hook tests have one small render lifecycle without adding a Testing Library dependency.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/test/testkit.tsx:1`, `src/test/testkit.tsx:2`, `src/test/testkit.tsx:3`, `src/test/testkit.tsx:4`

```text
// Shared hook-render harness for page-hook specs — the repo has no
// @testing-library/react, so this is the minimal renderHook equivalent:
// React 19 `act` + `createRoot` into a jsdom div, exposing the hook's latest
// return value after every render.
```
