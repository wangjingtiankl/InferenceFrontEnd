---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0005-mock-runtime-state-and-demo-credentials.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: eb35b0cf49a99a52cd50e82e181068d7e0ea1e5c4346ad012ef25050341bcd1e
---

# Frontend ADR-0005: Mock runtime state and demo credentials

## Context

The in-process mock is process-local and intended to make the console usable without a backend.

## Decision

Use VITE_MOCK=true, expect state to reset on dev-server restart, and use the seeded account/key only for mock or demo work.

## Consequences

Mock mutations are not durable and demo credentials are not production credentials.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `.env.example:9`, `.env.example:10`, `.env.example:11`, `.env.example:12`

```text
# Backend mock — VITE_MOCK=true runs the full in-process mock API (mock/):
# every page/button works with zero real backend. State is in-memory and
# resets on dev-server restart. Demo login: test@example.com / Test1234!
# Demo API key: sk-demo-0123456789abcdef0123456789abcdef (org: acme)
```

### `vite.config.ts:46`

```text
// VITE_MOCK=true → in-process backend mock (mock/), zero real backend needed.
```
