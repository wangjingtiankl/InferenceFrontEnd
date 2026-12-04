---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0173-framework-payloads-are-hand-written-where-no-schema-exists.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 602495b94c0a24e58065cd35121573304f5a20abfffec433d5612bcd028594d0
---

# Frontend ADR-0173: Framework payloads are hand-written where no schema exists

## Context

The framework wire section of src/types/api.ts covers org members and API keys.

## Decision

Keep local shapes only for framework responses that OpenAPI summarizes without a publishable schema counterpart.

## Consequences

The console can type framework reads without pretending a generated key-set contract exists.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:291`, `src/types/api.ts:292`

```text
// Framework wire shapes — @saaskit module payloads openapi.yaml deliberately
// only summarizes (orgs/members/api-keys); there is no spec counterpart to alias.
```
