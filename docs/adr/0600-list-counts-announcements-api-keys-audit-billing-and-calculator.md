---
status: accepted
date: 2026-12-04
consolidates:
  - "0301"
  - "0302"
  - "0303"
  - "0304"
  - "0305"
  - "0306"
---

# Frontend ADR-0600: List counts, announcements, API keys, audit, billing, and calculator

## Context

This domain record consolidates ADR-0301 through ADR-0306. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0301 — First-frame list counts avoid raw-token flash and account for unknown wire states.** Return only known display-ready states on the first frame, put unfamiliar states in an unknown bucket, and keep that fallback undefined when no rows exist.
- **ADR-0302 — Announcement administration is roster-gated and backend-enforced.** The backend admin roster is the authorization boundary; the page exposes an explicit forbidden state to non-operators. Live-window chips are display-only derivations, never enforcement, and cleared bounds map to null rather than a fabricated instant.
- **ADR-0303 — API key creation treats plaintext as a one-time secret.** A successful create must include the secret; a row without plaintext is a failure, not success. The reveal stays mounted outside the collapsible form, return URLs are parsed against a dummy origin and constrained to safe local targets, and clipboard failures remain silent and rejection-free.
- **ADR-0304 — Audit history is a read-only identity-scoped keyset walk.** Filters remain shareable URL state, with calendar days converted to instants only at the request edge. The cursor is the previous page id, total is meaningful only on page one because the backend applies the cursor to the count, and the shared keyset-walk identity is org plus filter set so late pages cannot mutate a newer walk.
- **ADR-0305 — Billing separates tenant quotes from the operator card-hour ledger.** Tenant prices come from the quote for the tenant declaration; the published reserved package table is retired. The five-rung card-hour ledger and its vocabulary live in the operator-only locale book, are loaded on the console route, and fail closed while eligibility is loading or errored. Storage remains tenant-visible, wallet questions lead the page, and low-frequency reconcile cards stay mounted behind progressive disclosure.
- **ADR-0306 — The public calculator publishes arithmetic without machine or capacity claims.** Only generated, measured public prices are shown; an unmeasured workload receives quote-request copy rather than a guessed number or dead dash. The self-host side accepts only the reader total monthly cost, ratio and difference claims appear only when the published comparison supports them, displayed amounts use one integer-yuan rounding basis, and capacity decisions remain in the authenticated deployment wizard. Return navigation uses history only when a marked landing-page entry exists.

## Consequences

- **ADR-0301:** The UI never displays internal state tokens or invents a zero-state placeholder before polling supplies authoritative counts. See [archived source comments](archive/source-comments/0301-first-frame-list-counts-avoid-raw-token-flash-and-account-for-unknown-wire-states.md).
- **ADR-0302:** Hiding navigation is not a security control. Timezone conversion must remain lossless, scheduling changes must continue to defer to the backend, and a non-operator must receive a comprehensible refusal rather than a redirect loop. See [archived source comments](archive/source-comments/0302-announcement-administration-is-roster-gated-and-backend-enforced.md).
- **ADR-0303:** Dismissing the form must never lose the only copy of a key. Invalid or external return targets must not become navigation targets, clipboard support cannot be assumed, and embedded and standalone key management must retain identical behavior. See [archived source comments](archive/source-comments/0303-api-key-creation-treats-plaintext-as-a-one-time-secret.md).
- **ADR-0304:** The console must not recompute a global total from later pages, must not merge a response after an org or filter switch, and must keep the audit surface read-only. Reproducible links and first-page totals depend on preserving these wire semantics. See [archived source comments](archive/source-comments/0304-audit-history-is-a-read-only-identity-scoped-keyset-walk.md).
- **ADR-0305:** No operator capability table may enter the anonymous public bundle, tenants must not see machine rates or package prices, and a loading eligibility read must not flash operator content. Mounted reconcile cards preserve their queries even while collapsed. See [archived source comments](archive/source-comments/0305-billing-separates-tenant-quotes-from-the-operator-card-hour-ledger.md).
- **ADR-0306:** The public page must expose no machine form, internal rate, or capacity verdict. Screen arithmetic must remain reproducible from the six visible line items, missing self-host input means no total rather than zero, and rate-card changes require backend regeneration rather than local constants. See [archived source comments](archive/source-comments/0306-the-public-calculator-publishes-arithmetic-without-machine-or-capacity-claims.md).

## Sources

- [ADR-0301 — First-frame list counts avoid raw-token flash and account for unknown wire states](archive/pre-consolidation/0301-first-frame-list-counts-avoid-raw-token-flash-and-account-for-unknown-wire-states.md)
- [ADR-0302 — Announcement administration is roster-gated and backend-enforced](archive/pre-consolidation/0302-announcement-administration-is-roster-gated-and-backend-enforced.md)
- [ADR-0303 — API key creation treats plaintext as a one-time secret](archive/pre-consolidation/0303-api-key-creation-treats-plaintext-as-a-one-time-secret.md)
- [ADR-0304 — Audit history is a read-only identity-scoped keyset walk](archive/pre-consolidation/0304-audit-history-is-a-read-only-identity-scoped-keyset-walk.md)
- [ADR-0305 — Billing separates tenant quotes from the operator card-hour ledger](archive/pre-consolidation/0305-billing-separates-tenant-quotes-from-the-operator-card-hour-ledger.md)
- [ADR-0306 — The public calculator publishes arithmetic without machine or capacity claims](archive/pre-consolidation/0306-the-public-calculator-publishes-arithmetic-without-machine-or-capacity-claims.md)
