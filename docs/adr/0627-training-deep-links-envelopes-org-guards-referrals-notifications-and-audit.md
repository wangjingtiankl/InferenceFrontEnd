---
status: accepted
date: 2026-12-04
consolidates:
  - "0463"
  - "0464"
  - "0465"
  - "0466"
  - "0467"
  - "0468"
---

# Frontend ADR-0627: Training deep links, envelopes, org guards, referrals, notifications, and audit

## Context

This domain record consolidates ADR-0463 through ADR-0468. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0463 — Training dataset deep links only move the form forward.** Apply dataset deep links as forward-only transitions so stale navigation cannot erase a later valid selection.
- **ADR-0464 — Standard envelope peeling and endpoint payload wrappers.** Peel only the standard {success,data} envelope. Preserve multi-field payloads and endpoint wrappers for the matching resource fetcher; never infer a wrapper by guessing key names.
- **ADR-0465 — Organization identifier shape and guard ordering.** Org ids are UUIDs. Validate shape before membership; anonymous protected requests are 401, malformed ids are 400, and unknown or foreign well-formed ids fail closed with 403. A foreign row reached after valid membership uses the same 404 as a missing row.
- **ADR-0466 — Referral binding and delayed reward facts.** A binding is a once-ever invitee-to-inviter fact keyed by the inviter org UUID. It issues no money. Reward rows depend on a settled first top-up aging without refund; the mock has no top-up flow, so the test stops at the binding fact.
- **ADR-0467 — Notification badge counts and action links.** unreadTotal is the org-wide unread badge count, independent of page statistics or read filtering. A notification action is carried in data.actionUrl; there is no url column.
- **ADR-0468 — Audit ledger pagination row families and identifiers.** The total includes the cursor condition and is meaningful on the first page. ULID-shaped ids sort with createdAt. Mutation rows derive action, resource type/id, and request bookkeeping consistently; rejected pre-session calls use anonymous. Timestamps are compared as instants, not strings.

## Consequences

- **ADR-0463:** Linked training flows can resume without resetting subsequent form state.
- **ADR-0464:** Flat objects, nested resource keys, and page objects all survive the peel without field loss or accidental flattening.
- **ADR-0465:** Clients can distinguish malformed requests from permission failures while foreign and unknown orgs remain indistinguishable.
- **ADR-0466:** No grant appears early, repeated binding is a no-op, and self-referral can be tested without mutating the demo org.
- **ADR-0467:** The console can render badge counts and linked or copy-only notices without inventing fields.
- **ADR-0468:** Keyset walks remain stable and audit rows retain the backend shape. The test prose mentions +08:00 while its fixture uses +00:00; the instant-comparison rule is still valid.

