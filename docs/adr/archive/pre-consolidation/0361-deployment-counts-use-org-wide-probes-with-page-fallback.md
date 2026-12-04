---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0361-deployment-counts-use-org-wide-probes-with-page-fallback.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b100b5cd328efd9fbaba4cd605295c5ad45d0f99013f53fc0c3af5d1f1579b64
---

# Frontend ADR-0361: Deployment counts use org-wide probes with page fallback

## Context

The list endpoint serves only the first page, so page rows cannot represent organization-wide state counts. Probe queries need independent cache keys but shared invalidation.

## Decision

Read header count from list total, read per-state counts from limit-one probes, fall back to visible rows until probes arrive or the list fails, and keep probe keys under the list prefix in the shared probe hook.

## Consequences

Off-page deployments remain counted without a first-frame zero flash, and one invalidation refreshes both list and probes.

See [archived source comments](archive/source-comments/0361-deployment-counts-use-org-wide-probes-with-page-fallback.md).
