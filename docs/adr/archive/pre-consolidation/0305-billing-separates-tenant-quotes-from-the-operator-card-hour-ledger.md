---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0305-billing-separates-tenant-quotes-from-the-operator-card-hour-ledger.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bcbd55acd0eeef486614fab0524032e39882e1498834cdd059fef3c0e2528f91
---

# Frontend ADR-0305: Billing separates tenant quotes from the operator card-hour ledger

## Context

Billing is a lazy console route that combines wallet economics, usage, estimates, invoices, and reconciliation. Its historical rate-card section is now an operator-only internal reference rather than a tenant package catalog.

## Decision

Tenant prices come from the quote for the tenant declaration; the published reserved package table is retired. The five-rung card-hour ledger and its vocabulary live in the operator-only locale book, are loaded on the console route, and fail closed while eligibility is loading or errored. Storage remains tenant-visible, wallet questions lead the page, and low-frequency reconcile cards stay mounted behind progressive disclosure.

## Consequences

No operator capability table may enter the anonymous public bundle, tenants must not see machine rates or package prices, and a loading eligibility read must not flash operator content. Mounted reconcile cards preserve their queries even while collapsed.

See [archived source comments](archive/source-comments/0305-billing-separates-tenant-quotes-from-the-operator-card-hour-ledger.md).
