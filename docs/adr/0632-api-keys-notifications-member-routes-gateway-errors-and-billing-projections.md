---
status: accepted
date: 2026-12-04
consolidates:
  - "0493"
  - "0494"
  - "0495"
  - "0496"
  - "0497"
  - "0498"
---

# Frontend ADR-0632: API keys, notifications, member routes, gateway errors, and billing projections

## Context

This domain record consolidates ADR-0493 through ADR-0498. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0493 — API-key wire shapes and default scopes match production compatibility.** Rows expose keyPrefix, not prefix, with null usage/revocation timestamps. Keys use sk_ and the first eight characters; absent or legacy empty scopes become **. Create returns exactly key, keyId, keyPrefix.
- **ADR-0494 — Notification inbox identity, pagination, badges, and no-leak reads are fixed.** Recipient comes from the session; lists honor status/limit/cursor newest-first. unreadTotal ignores list filters and counts unread unarchived rows. Another user’s row shares the missing-row 404.
- **ADR-0495 — Organization member routes distinguish caller membership from target membership.** Caller membership is checked first: caller/unknown org is 403, target missing/non-member is 404, duplicate is 409, last owner is 400. joinedAt falls back to org createdAt and list meta is a data sibling.
- **ADR-0496 — Gateway authentication, scope refusal, and error envelopes are distinct.** Gateway routes bypass console-session middleware but still require Bearer authorization in the handler. Only **, inference:*, or inference:read admits; empty scopes deny. Auth failure uses SaasKit api-keys envelope; scope failure uses Appendix-C permission_error/auth.FORBIDDEN. Usage feeds Billing rollups.
- **ADR-0497 — Gateway mock text, demo failures, cold starts, and Anthropic streams preserve exercisable behavior.** Token splits preserve trailing spaces. /429 and /quota force limits; scaled_to_zero transitions and returns 503, other non-serving states 503, failed returns DEPLOYMENT_UNHEALTHY. Anthropic streams reuse OpenAI chat.chunk frames.
- **ADR-0498 — Tenant billing projections publish money and customer counts, not machine economics.** Inference/training usage publish CNY plus request/job counts; lines omit orgId, card type/count and card-seconds. Training estimates accept LoRA/QLoRA, name the job, and return one price/confidence without card-hours, cost or margin.

## Consequences

- **ADR-0493:** Copied mock keys work with production scope checks and plaintext remains one-time. See [archived source comments](archive/source-comments/0493-api-key-wire-shapes-and-default-scopes-match-production-compatibility.md).
- **ADR-0494:** Badges stay stable and callers cannot enumerate foreign notifications. See [archived source comments](archive/source-comments/0494-notification-inbox-identity-pagination-badges-and-no-leak-reads-are-fixed.md).
- **ADR-0495:** Status distinguishes caller from target failures and old seeds render valid memberships. See [archived source comments](archive/source-comments/0495-organization-member-routes-distinguish-caller-membership-from-target-membership.md).
- **ADR-0496:** The UI distinguishes auth from authz and cookies are not gateway credentials. See [archived source comments](archive/source-comments/0496-gateway-authentication-scope-refusal-and-error-envelopes-are-distinct.md).
- **ADR-0497:** Retry/cold-start/stream UI is testable and matches the backend translation boundary. See [archived source comments](archive/source-comments/0497-gateway-mock-text-demo-failures-cold-starts-and-anthropic-streams-preserve-exercisable-b.md).
- **ADR-0498:** Tenants cannot derive card count/rate and the UI has one price. See [archived source comments](archive/source-comments/0498-tenant-billing-projections-publish-money-and-customer-counts-not-machine-economics.md).

## Sources

- [ADR-0493 — API-key wire shapes and default scopes match production compatibility](archive/pre-consolidation/0493-api-key-wire-shapes-and-default-scopes-match-production-compatibility.md)
- [ADR-0494 — Notification inbox identity, pagination, badges, and no-leak reads are fixed](archive/pre-consolidation/0494-notification-inbox-identity-pagination-badges-and-no-leak-reads-are-fixed.md)
- [ADR-0495 — Organization member routes distinguish caller membership from target membership](archive/pre-consolidation/0495-organization-member-routes-distinguish-caller-membership-from-target-membership.md)
- [ADR-0496 — Gateway authentication, scope refusal, and error envelopes are distinct](archive/pre-consolidation/0496-gateway-authentication-scope-refusal-and-error-envelopes-are-distinct.md)
- [ADR-0497 — Gateway mock text, demo failures, cold starts, and Anthropic streams preserve exercisable behavior](archive/pre-consolidation/0497-gateway-mock-text-demo-failures-cold-starts-and-anthropic-streams-preserve-exercisable-b.md)
- [ADR-0498 — Tenant billing projections publish money and customer counts, not machine economics](archive/pre-consolidation/0498-tenant-billing-projections-publish-money-and-customer-counts-not-machine-economics.md)
