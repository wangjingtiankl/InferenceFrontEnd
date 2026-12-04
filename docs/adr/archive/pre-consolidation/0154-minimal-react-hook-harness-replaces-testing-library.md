---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0154-minimal-react-hook-harness-replaces-testing-library.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d289fcf54bdaa0dea1440f56dfc96adf0acdfdde26e8bd1413dae83d05a7c168
---

# Frontend ADR-0154: Minimal React hook harness replaces Testing Library

## Context

src/test/testkit.tsx supplies renderHook without @testing-library/react.

## Decision

Use React 19 act plus createRoot in jsdom and expose the latest hook return value.

## Consequences

Page-hook tests have one small render lifecycle without adding a Testing Library dependency.

See [archived source comments](archive/source-comments/0154-minimal-react-hook-harness-replaces-testing-library.md).
