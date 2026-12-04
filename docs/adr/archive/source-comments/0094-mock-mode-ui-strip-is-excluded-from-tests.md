---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0094-mock-mode-ui-strip-is-excluded-from-tests.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a2b99eb769ac1b9154c2cb82a73691e49897681e2861d55faa3ea622f9fbf4fd
---

# Frontend ADR-0094: Mock-mode UI strip is excluded from tests

## Context

Vitest loads .env and can inherit local VITE_MOCK=true, making test chrome appear in mock mode.

## Decision

Force the dev-only mock strip false under tests regardless of environment defaults.

## Consequences

Tests see production-like chrome; real dev mock mode remains visibly labeled.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `vite.config.ts:56`, `vite.config.ts:57`, `vite.config.ts:58`, `vite.config.ts:59`

```text
// The dev-only "you are talking to the mock" strip. Never true under a
// test run: vitest loads .env too (and VITE_MOCK=true is the local
// default), so a test that renders the console chrome does not inherit
// a developer affordance.
```
