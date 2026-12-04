---
status: accepted
date: 2026-12-04
consolidates:
  - "0115"
  - "0116"
  - "0117"
  - "0118"
  - "0119"
  - "0120"
---

# Frontend ADR-0569: Query scoping, session teardown, telemetry, retries, and state

## Context

This domain record consolidates ADR-0115 through ADR-0120. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0115 — Org-scoped query and mutation mechanism.** Centralize the [domain, orgId, ...] key dialect, prefix invalidation, active-org injection, disabled/no-org behavior, and poll-until-terminal handling while leaving fetchers and state predicates with their owners.
- **ADR-0116 — Query cache singleton for session teardown.** Expose one module-level QueryClient that session code can clear directly.
- **ADR-0117 — Telemetry privacy and delivery budgets.** Never let reporting throw; strip credentials, query strings, body-derived error text, and invalid org ids; keep separate bounded budgets and dedupe windows; use the appVersion wire key; and mount global capture once with beacon/keepalive fallbacks.
- **ADR-0118 — Gateway caller retry policy.** Keep gatewayFetch retry-free, normalize all dialects through the shared classifier, hold cold starts with an abortable timer, retry exactly once, and surface the retried response or error unchanged while arming rate-limit countdowns from the one parsed Retry-After value.
- **ADR-0119 — Resource lifecycle state registry.** Keep wire unions and all role sets in one pure type-only module, cover the full deployment enum, distinguish UI flow order from mock progression, and separate gateway-streamable states from playground-entry and cold-start-estimate states.
- **ADR-0120 — Persisted key registry and session teardown.** Declare every persisted key centrally, preserve the tenant/prefs split across both storage backends, migrate legacy names and retired grant latches by version, run migration at module evaluation, and make teardown clear all tenant-bound state without touching the auth user or preferences.

## Consequences

- **ADR-0115:** Queries cannot cross tenant cache boundaries, mutations target the active org explicitly, and the helper remains acyclic and consistent with resource key factories. See [archived source comments](archive/source-comments/0115-org-scoped-query-and-mutation-mechanism.md).
- **ADR-0116:** Logout, definitive session loss, and account switches cannot leave prior-tenant query data in memory. See [archived source comments](archive/source-comments/0116-query-cache-singleton-for-session-teardown.md).
- **ADR-0117:** Telemetry cannot leak session or tenant data, error storms cannot suppress ordinary page views, public traffic remains anonymous, unload delivery is best-effort, and reports can be tied to a deploy without destabilizing the UI. See [archived source comments](archive/source-comments/0117-telemetry-privacy-and-delivery-budgets.md).
- **ADR-0118:** Cold starts cannot loop indefinitely, SaasKit and gateway errors behave identically, aborts clean up timers and listeners, and callers receive typed errors without duplicate policy logic. See [archived source comments](archive/source-comments/0118-gateway-caller-retry-policy.md).
- **ADR-0119:** Pages cannot drift into local state lists, training cancellation and polling stop at the correct boundaries, sleeping deployments remain callable, and stale cold-start estimates do not render after readiness. See [archived source comments](archive/source-comments/0119-resource-lifecycle-state-registry.md).
- **ADR-0120:** Storage remains a versioned contract, stale tenant residue cannot cross sessions, unavailable storage does not break in-memory cleanup, and the earliest locale or theme reader sees migrated values. See [archived source comments](archive/source-comments/0120-persisted-key-registry-and-session-teardown.md).

## Sources

- [ADR-0115 — Org-scoped query and mutation mechanism](archive/pre-consolidation/0115-org-scoped-query-and-mutation-mechanism.md)
- [ADR-0116 — Query cache singleton for session teardown](archive/pre-consolidation/0116-query-cache-singleton-for-session-teardown.md)
- [ADR-0117 — Telemetry privacy and delivery budgets](archive/pre-consolidation/0117-telemetry-privacy-and-delivery-budgets.md)
- [ADR-0118 — Gateway caller retry policy](archive/pre-consolidation/0118-gateway-caller-retry-policy.md)
- [ADR-0119 — Resource lifecycle state registry](archive/pre-consolidation/0119-resource-lifecycle-state-registry.md)
- [ADR-0120 — Persisted key registry and session teardown](archive/pre-consolidation/0120-persisted-key-registry-and-session-teardown.md)
