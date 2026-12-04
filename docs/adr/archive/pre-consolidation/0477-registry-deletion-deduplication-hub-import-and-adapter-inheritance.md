---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0477-registry-deletion-deduplication-hub-import-and-adapter-inheritance.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 10a9e4032ffdc031f10e7690dd4843420cf3e6deadd9db5e2a2e23cd8acdabf1
---

# Frontend ADR-0477: Registry deletion deduplication hub import and adapter inheritance

## Context

Registry tests pin backend deletion, filtering, artifact, hub-import, and adapter-version semantics.

## Decision

Soft-deleted models remain addressable by id while lists filter them; delete is idempotent and org-scoped. Invalid state filters fail with 400. Blob signing is write-once. Base weights enter as hub links, adapters use the single fine_tune body, inherit detection and its original timestamp, and require a valid available detected parent. Hub training needs detection but no staged weight copy. Tenant offerings omit provider and price internals; retired metered sizing routes stay absent.

## Consequences

Mock behavior matches the backend registry rather than reviving removed routes or inventing a second contract.

See [archived source comments](archive/source-comments/0477-registry-deletion-deduplication-hub-import-and-adapter-inheritance.md).
