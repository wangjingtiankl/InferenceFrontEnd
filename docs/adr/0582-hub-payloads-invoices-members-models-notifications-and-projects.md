---
status: accepted
date: 2026-12-04
consolidates:
  - "0193"
  - "0194"
  - "0195"
  - "0196"
  - "0197"
  - "0198"
---

# Frontend ADR-0582: Hub payloads, invoices, members, models, notifications, and projects

## Context

This domain record consolidates ADR-0193 through ADR-0198. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0193 — Hub import returns the whole post-envelope payload.** Return model, version, detection, hub metadata, file lists, byte counts, and duration as one HubImportResult.
- **ADR-0194 — Product invoices own their route and trade identity.** Use the product route with query org scoping, submit the outTradeNo trade path, preserve XOR trade identifiers, keep amount and invoice number null until back-office issuance, and retain documented error semantics.
- **ADR-0195 — Member routes carry org id in the path.** Interpolate orgId into /orgs/:orgId paths because resolveOrg path middleware owns those parameters; do not pass the apiFetch orgId query option.
- **ADR-0196 — Model deletion and adapter creation are explicit.** Treat delete as a soft lifecycle change with no restore route, keep list and detail semantics distinct, and allow tenant adapter creation only through the blobs path with inherited base detection while weight-file creation remains operator-only.
- **ADR-0197 — Notification inbox is session-scoped and CTA-safe.** Scope every route by authenticated user and org, keep unread count independent of status and cursor, return operation counts, preserve idempotent read and 404 isolation semantics, provide archive without unarchive, and whitelist action paths.
- **ADR-0198 — Projects are attribution labels, not platform users.** Keep the end client out of the user model, reject new attribution or delivery work on archived projects, exclude org-level storage from project usage, define spend-line identity, and omit org and internal identifiers from white-label statements and exports.

## Consequences

- **ADR-0193:** No import-card sibling can be dropped by a singleton heuristic. See [archived source comments](archive/source-comments/0193-hub-import-returns-the-whole-post-envelope-payload.md).
- **ADR-0194:** Invoice requests cannot collide with framework provider-invoice URLs or invent issued invoice facts. See [archived source comments](archive/source-comments/0194-product-invoices-own-their-route-and-trade-identity.md).
- **ADR-0195:** Member requests match the framework router instead of sending an ignored or duplicate org selector. See [archived source comments](archive/source-comments/0195-member-routes-carry-org-id-in-the-path.md).
- **ADR-0196:** The UI cannot promise an undo, adapters cannot be treated as directly detectable manifests, and tenants cannot call operator-only creation paths. See [archived source comments](archive/source-comments/0196-model-deletion-and-adapter-creation-are-explicit.md).
- **ADR-0197:** One user cannot act on another user notification, badge counts remain stable, and free-form backend JSON cannot redirect the console to another origin. See [archived source comments](archive/source-comments/0197-notification-inbox-is-session-scoped-and-cta-safe.md).
- **ADR-0198:** Client work can be reconciled and delivered without creating shadow users or leaking internal tenancy details. See [archived source comments](archive/source-comments/0198-projects-are-attribution-labels-not-platform-users.md).

## Sources

- [ADR-0193 — Hub import returns the whole post-envelope payload](archive/pre-consolidation/0193-hub-import-returns-the-whole-post-envelope-payload.md)
- [ADR-0194 — Product invoices own their route and trade identity](archive/pre-consolidation/0194-product-invoices-own-their-route-and-trade-identity.md)
- [ADR-0195 — Member routes carry org id in the path](archive/pre-consolidation/0195-member-routes-carry-org-id-in-the-path.md)
- [ADR-0196 — Model deletion and adapter creation are explicit](archive/pre-consolidation/0196-model-deletion-and-adapter-creation-are-explicit.md)
- [ADR-0197 — Notification inbox is session-scoped and CTA-safe](archive/pre-consolidation/0197-notification-inbox-is-session-scoped-and-cta-safe.md)
- [ADR-0198 — Projects are attribution labels, not platform users](archive/pre-consolidation/0198-projects-are-attribution-labels-not-platform-users.md)
