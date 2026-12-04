---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0235-protected-urls-carry-truthful-validated-org-context.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b009aac8010b4d5e9b9af64ea6c207c551ba2e9d3847d8afd89dfc2f498085fd
---

# Frontend ADR-0235: Protected URLs carry truthful validated org context

## Context

The page URL and active org store must converge without pages hand-writing orgId.

## Decision

Let a member UUID deep link win, converge absent/non-member params to the active org, and block the outlet while loading or switching. Shape validation remains owned by org-id and backend enforcement remains authoritative.

## Consequences

Protected links are shareable and org-scoped queries never fire against an unvalidated tenant.

See [archived source comments](archive/source-comments/0235-protected-urls-carry-truthful-validated-org-context.md).
