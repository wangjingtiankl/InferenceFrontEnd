---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0100-deployment-purchase-promise-and-cold-start-views.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7501f1cf6cccc712b011d8e654f4826b1b7293e64de45e3a68d0ef4332d7ab5f
---

# Frontend ADR-0100: Deployment purchase promise and cold-start views

## Context

One deployment row shape represents prepaid reserved purchases, legacy reserved rows, and metered or internal deployments, and may carry two cold-start measurement shapes.

## Decision

Classify once with billingMode precedence, never invent a purchase promise for legacy rows, distinguish reserved from prepaid, and render measured P90 point ETAs separately from min-max intervals.

## Consequences

All deployment surfaces agree on product and renewal semantics, legacy rows are not mislabeled as prepaid, and the console never invents a ready time or machine identity.

See [archived source comments](archive/source-comments/0100-deployment-purchase-promise-and-cold-start-views.md).
