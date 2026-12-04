---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0179-build-identity-is-injected-and-reported.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6aab7cbb3b35494cf64c13657510f20972d16e41e682864434c88098996bc335
---

# Frontend ADR-0179: Build identity is injected and reported

## Context

src/vite-env.d.ts declares the Vite-defined build identifier.

## Decision

Read SOURCE_COMMIT or the development fallback through the Vite define rather than computing identity in the browser.

## Consequences

The UI and client-event reports share the same deployed build identity.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/vite-env.d.ts:13`

```text
/** Build identity — vite `define` injects SOURCE_COMMIT (git sha) or 'dev';
 *  surfaced in the console footer and on every client-event report. */
```
