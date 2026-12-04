---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0326-projects-are-attribution-labels-with-backend-validated-delivery-references.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c6e5c166e3627b432b70cff12d1b053b6de9550093a24f166d3a0ba4853a7af2
---

# Frontend ADR-0326: Projects are attribution labels with backend-validated delivery references

## Context

Projects group workloads and billing inside one studio organization for client attribution and white-label delivery. The generated schemas lag the wire for some project fields, and project pickers are convenience controls rather than authorization.

## Decision

Projects are not tenants and clients never log in. Workload projectId is optional and omitted when unattributed, detail usage reconciles drawdown and debit rather than storage, packaging references come from deployments and completed eval runs while the backend still rejects foreign or archived projects, and empty-org states retain the standard guard rather than hand-rolled variants.

## Consequences

Project attribution must not become an isolation boundary, usage totals must keep the documented ledger basis, picker filtering cannot replace backend validation, and missing schema fields require narrow hand-written refinements rather than rest-spreading wire objects.

See [archived source comments](archive/source-comments/0326-projects-are-attribution-labels-with-backend-validated-delivery-references.md).
