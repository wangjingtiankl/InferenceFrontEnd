---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0220-error-boundary-tests-opt-into-react-19-act-and-suppress-expected-crash-logging.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3ea4b88d1791fe88850011718160b0029291f28548a46373b408c0bf3e675555
---

# Frontend ADR-0220: Error-boundary tests opt into React 19 act and suppress expected crash logging

## Context

The suite renders throwing routes under React 19 in jsdom without a global setup file.

## Decision

Set the React act environment explicitly and silence only expected componentDidCatch/React caught-error output.

## Consequences

Tests exercise real error-boundary behavior without false environment failures or noisy expected logs.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ErrorBoundary.test.tsx:17`, `src/components/ErrorBoundary.test.tsx:80`, `src/components/ErrorBoundary.test.tsx:81`

```text
// React 19 act() needs this opt-in in jsdom (vite.config has no setupFiles).
// The boundary's componentDidCatch plus React's own caught-error logging are
// expected noise — silenced so the run stays readable.
```
