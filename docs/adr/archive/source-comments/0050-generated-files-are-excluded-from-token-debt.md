---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0050-generated-files-are-excluded-from-token-debt.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f0858e9a5acae4e6a12e47aa534b66e4284281fc477c95bb97b84a4fd8400fa3
---

# Frontend ADR-0050: Generated files are excluded from token debt

## Context

Generated OpenAPI artifacts are backend-owned and linter-ignored; scoring them would make backend changes look like frontend debt.

## Decision

Exclude generated files from the token guard for the same reason as the linter.

## Consequences

Type regeneration must not increase the frontend baseline; hand-written source remains fully checked.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-tokens.mjs:15`

```text
/**
 * Generated files are not hand-edited source — the backend spec owns them
 * (`pnpm sync:openapi`). The linter already ignores them (.oxlintrc.json
 * ignorePatterns); the token guard must not score them either, or a backend
 * spec bump reads as console debt.
 */
```
