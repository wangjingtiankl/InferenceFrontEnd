---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0230-mock-mode-is-build-time-isolated-and-visibly-identified.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ab96f32d939ddbf739e6a2b9675209f6d2f2aba6b68a24d8eacce4340eb167ab
---

# Frontend ADR-0230: Mock mode is build-time, isolated, and visibly identified

## Context

VITE_MOCK selects an in-process backend mounted before the dev proxy.

## Decision

Show the strip only when mock is serving, keep non-mock builds/tests clean, and test behavior by mocking the build-time flag.

## Consequences

Developers immediately know why backend edits are not visible, while production and ordinary tests stay clean.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/MockModeStrip.test.tsx:3`, `src/components/MockModeStrip.test.tsx:4`, `src/components/MockModeStrip.test.tsx:5`, `src/components/MockModeStrip.test.tsx:6`, `src/components/MockModeStrip.test.tsx:7`

```text
// The flag is mocked here because the REAL one is a build-time define
// (vite.config.ts): it is true in a dev run with VITE_MOCK=true and false in
// every other build — including a test run, which is why the flag cannot be
// asserted from a test that does not mock it. What this suite pins is the
// STRIP's behaviour: present when the mock serves, absent when it does not.
```

### `src/components/MockModeStrip.tsx:1`, `src/components/MockModeStrip.tsx:3`, `src/components/MockModeStrip.tsx:4`, `src/components/MockModeStrip.tsx:5`, `src/components/MockModeStrip.tsx:6`, `src/components/MockModeStrip.tsx:7`, `src/components/MockModeStrip.tsx:9`, `src/components/MockModeStrip.tsx:10`

```text
// The MOCK MODE strip — a developer affordance, not product copy.
// With VITE_MOCK=true the in-process mock is mounted BEFORE the dev proxy
// (mock/server.ts), so /api/* never reaches a real backend. The only sign of
// that used to be one line in the dev-server log, and the consequence ("why
// doesn't my backend change show up?") is expensive to diagnose. This says it
// where the developer is looking.
// It renders NOTHING unless the mock is actually serving — a build without
// VITE_MOCK, and a test run, both get a clean chrome.
```
