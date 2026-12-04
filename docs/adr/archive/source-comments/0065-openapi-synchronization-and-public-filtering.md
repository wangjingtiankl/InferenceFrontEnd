---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0065-openapi-synchronization-and-public-filtering.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a9d60a74749735b70124111cd606ac0ac3f22107dde99d45aa649578f82f1c39
---

# Frontend ADR-0065: OpenAPI synchronization and public filtering

## Context

The backend spec is authoritative, the root copy drives types, and the public spec must expose only the intended surface.

## Decision

Mirror backend bytes to root, filter public YAML/JSON to /api/v1/*, /health, /ready, bearer auth and transitive components, preserve order, place schemes under components, and compare regenerated artifacts in check mode.

## Consequences

Backend changes flow through one regeneration path; manual edits drift and check mode needs the backend or BACKEND_ROOT.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/sync-openapi.mjs:4`, `scripts/sync-openapi.mjs:5`, `scripts/sync-openapi.mjs:6`, `scripts/sync-openapi.mjs:7`, `scripts/sync-openapi.mjs:8`, `scripts/sync-openapi.mjs:51`, `scripts/sync-openapi.mjs:87`

```text
// root openapi.yaml = verbatim full backend contract (source of truth for types).
// public/openapi.{yaml,json} = FILTERED public spec: /api/v1/* + /health + /ready,
//   bearerAuth only, components pruned to what kept paths transitively $ref.
// --check sha8-compares all artifacts (public pair: regen filtered in-memory; types regen -> temp); exit 1 on drift.
// Backend checkout: ../InferenceAndTrain by default, or set BACKEND_ROOT=<path>.
// full contract -> filtered public spec (key order follows source; paths keep source order)
// source declares schemes top-level; the public spec emits them spec-correct under components
```
