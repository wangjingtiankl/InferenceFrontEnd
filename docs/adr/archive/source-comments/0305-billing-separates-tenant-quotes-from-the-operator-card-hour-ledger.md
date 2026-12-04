---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0305-billing-separates-tenant-quotes-from-the-operator-card-hour-ledger.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7e9f2a5a60d9ff692fb8bd6fc00ec0f766b4cb0a1d9780a12643680ef2fe0d41
---

# Frontend ADR-0305: Billing separates tenant quotes from the operator card-hour ledger

## Context

Billing is a lazy console route that combines wallet economics, usage, estimates, invoices, and reconciliation. Its historical rate-card section is now an operator-only internal reference rather than a tenant package catalog.

## Decision

Tenant prices come from the quote for the tenant declaration; the published reserved package table is retired. The five-rung card-hour ledger and its vocabulary live in the operator-only locale book, are loaded on the console route, and fail closed while eligibility is loading or errored. Storage remains tenant-visible, wallet questions lead the page, and low-frequency reconcile cards stay mounted behind progressive disclosure.

## Consequences

No operator capability table may enter the anonymous public bundle, tenants must not see machine rates or package prices, and a loading eligibility read must not flash operator content. Mounted reconcile cards preserve their queries even while collapsed.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/Billing.tsx:29`, `src/pages/Billing.tsx:30`, `src/pages/Billing.tsx:31`, `src/pages/Billing.tsx:32`, `src/pages/Billing.tsx:33`, `src/pages/Billing.tsx:34`, `src/pages/Billing.tsx:36`, `src/pages/Billing.tsx:37`, `src/pages/Billing.tsx:38`, `src/pages/Billing.tsx:63`, `src/pages/Billing.tsx:64`, `src/pages/Billing.tsx:68`, `src/pages/Billing.tsx:69`, `src/pages/Billing.tsx:70`, `src/pages/Billing.tsx:71`, `src/pages/Billing.tsx:83`, `src/pages/Billing.tsx:84`, `src/pages/Billing.tsx:85`, `src/pages/Billing.tsx:86`, `src/pages/Billing.tsx:88`, `src/pages/Billing.tsx:89`, `src/pages/Billing.tsx:90`, `src/pages/Billing.tsx:120`, `src/pages/Billing.tsx:129`, `src/pages/Billing.tsx:240`, `src/pages/Billing.tsx:274`

```text
// The operator card-hour ledger's copy (ADR-0041) lives in its OWN locale file,
// not in the public book. The public entry chunk ships the whole public book to
// every anonymous visitor, so a key that stays there is a key the reader can
// read — and these keys ARE our capability table (the five band rungs and the
// card-hour unit). The console-only book is imported here, on the console's own
// lazy route chunk, so it never reaches a visitor of the landing pages.
// The namespace is registered at module scope: this module is evaluated before
// the component renders (React.lazy resolves the module first), so the bundle
// is in place before the first `t('pricing:…')` call.
// ADR-0041: the card-hour window rule is metered-only (operator-roster gated)
// — non-operators never see it. Fail closed while loading/errored.
// The tenant price surface is the QUOTE (ADR-0052 §billing face): the
// published band table is retired, so this page publishes no package price.
// Operators read the internal card-hour ledger instead (ADR-0041) — that
// ledger stays operator-only, and the storage line stays for everyone.
// Reference rows. Operators see the internal card-hour ledger (ADR-0036
// rate card, demoted by ADR-0041); every tenant sees the storage line
// (not a card-hour rate). The reserved package table is retired
// (ADR-0052 §billing face) — a tenant's price is the quote it was given.
// ADR-0041: the card-hour band rates are the internal cost ledger, not a
// customer-facing unit — the band rows are operator-gated (band rows only;
// the storage line is not card-hour and stays for every tenant).
/* Wallet hero — "do I have balance / how do I top up" is the first
          billing question, so the prepaid balance and its top-up CTAs open the
          page instead of sitting under the static rate card. The referral +
          first-top-up offer rides beside it: both are wallet economics. */
/* filter strip — committed date range + presets; scopes the usage
          surface below and the inference lines at the bottom */
/* Pricing tiers — static rate card; reference that backs the estimate,
          not a task, so it sits below the interactive surfaces */
/* Raw lines — the lowest-frequency reconcile surfaces; each card
          collapses behind its own summary row (progressive disclosure,
          mounted so the queries still run) */
```
