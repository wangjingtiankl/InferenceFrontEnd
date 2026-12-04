---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0108-mock-mode-visibility-and-test-isolation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9cfc4e4f1d13cba54b42ed5ba9f9328ec4ebf6c6d99c63dbd52baec7f23819c0
---

# Frontend ADR-0108: Mock mode visibility and test isolation

## Context

The in-process mock can intercept /api before the development proxy, and screenshots must not imply mock data came from the real platform.

## Decision

Derive the flag from the build definition, force it off during tests, and expose an unambiguous console badge when mock mode is active.

## Consequences

Developers are not misled by unchanged backend data or mock-backed screenshots, and tests cannot accidentally exercise the ambient mock flag.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/mockMode.ts:1`, `src/lib/mockMode.ts:3`, `src/lib/mockMode.ts:4`, `src/lib/mockMode.ts:5`, `src/lib/mockMode.ts:7`, `src/lib/mockMode.ts:8`, `src/lib/mockMode.ts:9`, `src/lib/mockMode.ts:10`, `src/lib/mockMode.ts:11`, `src/lib/mockMode.ts:13`, `src/lib/mockMode.ts:14`, `src/lib/mockMode.ts:15`

```text
// Mock mode — is the in-process mock backend serving this build?
// Injected by vite.config.ts define — true when VITE_MOCK is on AND this is
// not a test run (vitest loads .env as well, and VITE_MOCK=true is the local
// default, so the flag is forced off there).
// Why the console needs to know: the mock is mounted BEFORE the dev proxy
// (mock/server.ts), so with it on, /api/* never reaches a real backend. The
// only sign of that was a line in the dev-server log — easy to miss, and the
// consequence ("why doesn't my backend change show up?") is expensive. The
// console chrome says so out loud.
// The flag is also the honest answer to "is this the real thing?" — a
// developer looking at a screenshot of the console can tell from the strip
// whether the data came from the platform or from the mock.
```
