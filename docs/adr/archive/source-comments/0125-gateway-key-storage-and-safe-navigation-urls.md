---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0125-gateway-key-storage-and-safe-navigation-urls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ee2d3e46bd0091f3e38e9217235becb01884a1bf54b7662bdd0b261b7e23820b
---

# Frontend ADR-0125: Gateway key storage and safe navigation URLs

## Context

Gateway keys are bearer credentials separate from the session cookie, and server-provided strings can become navigation targets.

## Decision

Store keys only in sessionStorage under one per-org registry key, write them only through explicit save/create flows, tolerate unavailable storage, and allow navigation targets only when they parse as plain HTTP or HTTPS URLs.

## Consequences

Keys die with the tab and do not persist in localStorage, org slots remain isolated, and javascript:, data:, vbscript:, and malformed targets render inert.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/utils.test.ts:1`, `src/lib/utils.test.ts:2`, `src/lib/utils.test.ts:3`

```text
// Stored gateway-key helpers — sessionStorage-scoped, one flat key per org.
// Guards the B3 invariants: keys never land in localStorage and removal only
// drops the one org's slot.
```

### `src/lib/utils.ts:16`, `src/lib/utils.ts:17`, `src/lib/utils.ts:18`, `src/lib/utils.ts:43`, `src/lib/utils.ts:44`, `src/lib/utils.ts:45`, `src/lib/utils.ts:46`, `src/lib/utils.ts:47`

```text
// Gateway keys are bearer credentials independent of the session cookie —
// keep them sessionStorage-scoped (die with the tab), one flat key per org,
// and only ever written by explicit Save / key creation, never implicitly on run.
// REACT-URL-001 / JS-URL-002 (security best-practices spec): a server-provided
// string about to become a navigation target (rendered href, location.assign)
// must be a plain http(s) URL — javascript:/data:-style active schemes execute
// in this origin the moment the link is clicked. Returns the input unchanged
// when it parses as http/https, null otherwise (caller renders inert text).
```
