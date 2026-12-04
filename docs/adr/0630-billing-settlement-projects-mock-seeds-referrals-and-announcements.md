---
status: accepted
date: 2026-12-04
consolidates:
  - "0481"
  - "0482"
  - "0483"
  - "0484"
  - "0485"
  - "0486"
---

# Frontend ADR-0630: Billing settlement, projects, mock seeds, referrals, and announcements

## Context

This domain record consolidates ADR-0481 through ADR-0486. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0481 — Billing invoices trades and contract settlement.** Only confirmed globally unique trades can be invoiced, and unknown or foreign trades share 404. Invoices start requested and back-office fields remain null. Contract orders confirm to terms or settle prepaid with a synthetic receipt; overdue is derived, not stored. Receipts are the only pooled-credit driver and are idempotent. Credit kind distinguishes top-up, order payment, and grant; operator-only confirmation and licence routes are not exposed to tenants.
- **ADR-0482 — Project attribution and delivery manifests.** Foreign projects are invisible. Archived projects remain readable but reject new attribution. Usage rollups include attributable settlement debits, exclude storage debits and credits, and order newest first. Delivery manifests reference endpoints, reports, versions, and adapters for white-label export. Checkout trades carry orderId so reconciliation settles the order rather than the wallet.
- **ADR-0483 — Seed orchestration and phone-only demo identity.** Phone OTP is the UI login path; the demo phone maps to the same account as email/password seeds, while the phone-test number stays unregistered. Domain seeds run in dependency order through the shared Db. The audit ledger is seeded because its framework route is mounted; webhook CRUD has no seed. Mock rows mirror API types with type-only state imports and process-local reset semantics.
- **ADR-0484 — Supplemental seed constraints omitted by the AST inventory.** The demo phone and email/password identity are one account so every user-scoped seed remains reachable. A training row stamped oom is non-recoverable and resume must return 409.
- **ADR-0485 — Referral binding is an idempotent non-monetary acquisition decision.** Binding records one invitee-to-inviter edge, moves no money, and returns refusals as HTTP 200 decisions. Existing binding is idempotent success; reward stays null because no top-up can advance it.
- **ADR-0486 — Announcements are platform-level and operator mutations are roster-gated.** Anonymous readers list live items, pinned first then newest, capped at 20. Admin calls return 401 when anonymous and 403 admin-guard.NOT_OPERATOR for non-operators.

## Consequences

- **ADR-0481:** Financial state remains reconcilable, demo error paths stay reachable, and tenant routes cannot perform operator actions. See [archived source comments](archive/source-comments/0481-billing-invoices-trades-and-contract-settlement.md).
- **ADR-0482:** Client attribution cannot cross orgs or mutate archived projects, and packaged deliverables retain resolvable references. See [archived source comments](archive/source-comments/0482-project-attribution-and-delivery-manifests.md).
- **ADR-0483:** Notifications and other user-scoped surfaces work in mock mode without weakening the unregistered-phone test or introducing runtime coupling to src. See [archived source comments](archive/source-comments/0483-seed-orchestration-and-phone-only-demo-identity.md).
- **ADR-0484:** These rationales are retained even though the two source lines are outside the 805-entry inventory reconciliation. See [archived source comments](archive/source-comments/0484-supplemental-seed-constraints-omitted-by-the-ast-inventory.md).
- **ADR-0485:** Signup remains usable, duplicate binding is safe, and no payable mock reward is implied. See [archived source comments](archive/source-comments/0485-referral-binding-is-an-idempotent-non-monetary-acquisition-decision.md).
- **ADR-0486:** Landing pages work pre-auth and direct calls preserve backend authorization. See [archived source comments](archive/source-comments/0486-announcements-are-platform-level-and-operator-mutations-are-roster-gated.md).

## Sources

- [ADR-0481 — Billing invoices trades and contract settlement](archive/pre-consolidation/0481-billing-invoices-trades-and-contract-settlement.md)
- [ADR-0482 — Project attribution and delivery manifests](archive/pre-consolidation/0482-project-attribution-and-delivery-manifests.md)
- [ADR-0483 — Seed orchestration and phone-only demo identity](archive/pre-consolidation/0483-seed-orchestration-and-phone-only-demo-identity.md)
- [ADR-0484 — Supplemental seed constraints omitted by the AST inventory](archive/pre-consolidation/0484-supplemental-seed-constraints-omitted-by-the-ast-inventory.md)
- [ADR-0485 — Referral binding is an idempotent non-monetary acquisition decision](archive/pre-consolidation/0485-referral-binding-is-an-idempotent-non-monetary-acquisition-decision.md)
- [ADR-0486 — Announcements are platform-level and operator mutations are roster-gated](archive/pre-consolidation/0486-announcements-are-platform-level-and-operator-mutations-are-roster-gated.md)
