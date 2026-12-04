---
status: accepted
date: 2026-12-04
consolidates:
  - "0517"
  - "0518"
  - "0519"
  - "0520"
  - "0521"
  - "0522"
---

# Frontend ADR-0636: Training detail, resume, artifacts, deployment state, and GPU catalog boundaries

## Context

This domain record consolidates ADR-0517 through ADR-0522. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0517 — Training detail keeps viewer-only progress siblings outside the exact job projection.** The mock adds viewer-only progress/status and viewer fields inside job, while jobView stays the exact allow-list. Rendered fields must not consume surplus siblings; progress remains the observability route.
- **ADR-0518 — Training resume requires a saved checkpoint before restarting.** progressStep stands in for a checkpoint row. No progress returns 404 CHECKPOINT_NOT_FOUND before resumeCount/state changes; remaining order mirrors autoResume.
- **ADR-0519 — Artifact single-shot and multipart uploads preserve backend wire behavior.** Init takes bare sha and returns blobs/{sha}; stored blobs are write-once. Mock signs no overwrite:deny, so single-shot requiredHeaders is empty; multipart condition is at complete and omitted at init. URLs are same-origin because fake AWS URLs are unreachable. Multipart exercises the UI without S3 part validation.
- **ADR-0520 — Artifact manifest retrieval is content-addressed and backfills blob URLs.** fakeManifest and GET share one source. Listing backfills each referenced sha so returned URLs do not 404. Mock URLs are same-origin; production uses presigned cross-origin links.
- **ADR-0521 — Deployment domains, state values, and tenant promises stay runtime-decoupled.** Mock keeps its own state values to avoid src runtime coupling. Tenant rows publish declaredSpec/reservedDuration promise; hardware/topology/runtime/idle stay fulfillment evidence and price comes from quote.
- **ADR-0522 — GPU catalog is an operator compatibility surface, not a tenant selector.** Offerings expose spec/preemptible only, no provider/pricing key. H20 fixture has an 8-card chassis to exercise multi-GPU. Node acquire/status/release are admin-only with no tenant mock route.

## Consequences

- **ADR-0517:** Raw inspection works without weakening the tenant schema or leaking runner internals. See [archived source comments](archive/source-comments/0517-training-detail-keeps-viewer-only-progress-siblings-outside-the-exact-job-projection.md).
- **ADR-0518:** Pre-save failures are not retryable and bookkeeping stays deterministic. See [archived source comments](archive/source-comments/0518-training-resume-requires-a-saved-checkpoint-before-restarting.md).
- **ADR-0519:** Uploads work locally and echo headers while narrower storage validation stays explicit. See [archived source comments](archive/source-comments/0519-artifact-single-shot-and-multipart-uploads-preserve-backend-wire-behavior.md).
- **ADR-0520:** Retrieval is consistent even for manifest refs without separate PUT. See [archived source comments](archive/source-comments/0520-artifact-manifest-retrieval-is-content-addressed-and-backfills-blob-urls.md).
- **ADR-0521:** Mock stays decoupled and tenants cannot select/infer machines. See [archived source comments](archive/source-comments/0521-deployment-domains-state-values-and-tenant-promises-stay-runtime-decoupled.md).
- **ADR-0522:** Operator data remains without a tenant GPU picker or pricing leak. See [archived source comments](archive/source-comments/0522-gpu-catalog-is-an-operator-compatibility-surface-not-a-tenant-selector.md).

## Sources

- [ADR-0517 — Training detail keeps viewer-only progress siblings outside the exact job projection](archive/pre-consolidation/0517-training-detail-keeps-viewer-only-progress-siblings-outside-the-exact-job-projection.md)
- [ADR-0518 — Training resume requires a saved checkpoint before restarting](archive/pre-consolidation/0518-training-resume-requires-a-saved-checkpoint-before-restarting.md)
- [ADR-0519 — Artifact single-shot and multipart uploads preserve backend wire behavior](archive/pre-consolidation/0519-artifact-single-shot-and-multipart-uploads-preserve-backend-wire-behavior.md)
- [ADR-0520 — Artifact manifest retrieval is content-addressed and backfills blob URLs](archive/pre-consolidation/0520-artifact-manifest-retrieval-is-content-addressed-and-backfills-blob-urls.md)
- [ADR-0521 — Deployment domains, state values, and tenant promises stay runtime-decoupled](archive/pre-consolidation/0521-deployment-domains-state-values-and-tenant-promises-stay-runtime-decoupled.md)
- [ADR-0522 — GPU catalog is an operator compatibility surface, not a tenant selector](archive/pre-consolidation/0522-gpu-catalog-is-an-operator-compatibility-surface-not-a-tenant-selector.md)
