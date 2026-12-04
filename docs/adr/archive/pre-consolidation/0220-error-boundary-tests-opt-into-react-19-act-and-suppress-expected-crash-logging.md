---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0220-error-boundary-tests-opt-into-react-19-act-and-suppress-expected-crash-logging.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 260ac7c810b4812948e7a47bd8dff64ae1780d709022c276b3bc582396573c50
---

# Frontend ADR-0220: Error-boundary tests opt into React 19 act and suppress expected crash logging

## Context

The suite renders throwing routes under React 19 in jsdom without a global setup file.

## Decision

Set the React act environment explicitly and silence only expected componentDidCatch/React caught-error output.

## Consequences

Tests exercise real error-boundary behavior without false environment failures or noisy expected logs.

See [archived source comments](archive/source-comments/0220-error-boundary-tests-opt-into-react-19-act-and-suppress-expected-crash-logging.md).
