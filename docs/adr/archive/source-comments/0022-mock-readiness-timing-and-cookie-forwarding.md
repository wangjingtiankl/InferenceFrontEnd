---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0022-mock-readiness-timing-and-cookie-forwarding.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1d9938d874f7e6ce6f53f56ca7dbc0c9b9513366fc6e5ae7bd2f7668c3225941
---

# Frontend ADR-0022: Mock readiness timing and cookie forwarding

## Context

The recorder waits for deployment readiness, polls from Node, and must reproduce the Secure mock session cookie.

## Decision

Align waits with creating 2s, provisioning 3s, loading 3s and the UI poll interval; log in from Node and forward the cookie.

## Consequences

Timing, cookie, or polling changes require recorder updates or the ready shot can be missed.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `demo/scripts/record.mjs:294`, `demo/scripts/record.mjs:296`, `demo/scripts/record.mjs:325`

```text
// ── 6. ready (mock state machine: creating 2s -> provisioning 3s -> loading 3s) ──
// Poll the mock API from Node (session cookie by hand — Secure cookie, like curl).
// UI polls every 3s — hold long enough for the badge flip to be on screen.
```
