---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0230-mock-mode-is-build-time-isolated-and-visibly-identified.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cdeda15cd7488ca2f057317346761cd3f013759a95fa09a4dbbf3d64a6fb47ae
---

# Frontend ADR-0230: Mock mode is build-time, isolated, and visibly identified

## Context

VITE_MOCK selects an in-process backend mounted before the dev proxy.

## Decision

Show the strip only when mock is serving, keep non-mock builds/tests clean, and test behavior by mocking the build-time flag.

## Consequences

Developers immediately know why backend edits are not visible, while production and ordinary tests stay clean.

See [archived source comments](archive/source-comments/0230-mock-mode-is-build-time-isolated-and-visibly-identified.md).
