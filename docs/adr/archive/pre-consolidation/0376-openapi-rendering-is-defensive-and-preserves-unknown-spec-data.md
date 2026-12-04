---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0376-openapi-rendering-is-defensive-and-preserves-unknown-spec-data.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 620364ae59fca89c5d4af1fa38b127dc2e424a6cddb950c78d0778f6c1db0507
---

# Frontend ADR-0376: OpenAPI rendering is defensive and preserves unknown spec data

## Context

spec.ts resolves local references and renders schema nodes for the docs explorer.

## Decision

Fall back to the original node for missing targets and unresolved references, and preserve unknown tags as raw spec content rather than dropping them.

## Consequences

New or malformed backend schema additions do not crash the docs page and retain information for diagnosis.

See [archived source comments](archive/source-comments/0376-openapi-rendering-is-defensive-and-preserves-unknown-spec-data.md).
