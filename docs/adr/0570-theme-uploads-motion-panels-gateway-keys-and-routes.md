---
status: accepted
date: 2026-12-04
consolidates:
  - "0121"
  - "0122"
  - "0123"
  - "0124"
  - "0125"
  - "0126"
---

# Frontend ADR-0570: Theme, uploads, motion, panels, gateway keys, and routes

## Context

This domain record consolidates ADR-0121 through ADR-0126. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0121 — Theme initialization and cross-tab synchronization.** Reconcile React state with the DOM on mount, follow system changes only in system mode, support modern and legacy media-query listeners, and synchronize valid theme changes across tabs.
- **ADR-0122 — Upload orchestration and write-once deduplication.** Hash incrementally before network use, enforce size and abort gates, echo signed headers verbatim, retry only network/5xx failures, sign parts in small batches, treat server list-parts as resume authority, and resolve dedup or race 409s by completing against the existing verified object.
- **ADR-0123 — Reduced-motion count-up animation.** Tween from the current displayed value only when the target changes, round the returned display value, stop at steady state, and bypass animation entirely for reduced motion.
- **ADR-0124 — Condition-triggered panel opening.** Treat the condition as render-state, open only on its false-to-true transition, and require a new transition before opening again.
- **ADR-0125 — Gateway key storage and safe navigation URLs.** Store keys only in sessionStorage under one per-org registry key, write them only through explicit save/create flows, tolerate unavailable storage, and allow navigation targets only when they parse as plain HTTP or HTTPS URLs.
- **ADR-0126 — App route loading and coverage.** Keep route chunks lazy, derive index routes from ROUTE_MANIFEST with an exhaustive Record<NavPath> page map, and put RouteErrorBoundary outside Suspense with a stable loading fallback.

## Consequences

- **ADR-0121:** The initial theme does not flash back to a default, system preference remains live, and unavailable storage degrades to the system theme.
- **ADR-0122:** Uploads remain abortable and memory-bounded, expired signatures are refreshed lazily, 4xx refusals are not retried blindly, racing uploaders do not double-register or double-meter, and cancelled multipart work is torn down.
- **ADR-0123:** Counters remain continuous across updates, stable views cost no animation work, and accessibility preferences produce the target immediately.
- **ADR-0124:** The panel opens in the same commit without an extra effect pass, user dismissal sticks while the condition remains true, and all shared call sites behave consistently.
- **ADR-0125:** Keys die with the tab and do not persist in localStorage, org slots remain isolated, and javascript:, data:, vbscript:, and malformed targets render inert.
- **ADR-0126:** The initial download is the shell plus the current route; missing or renamed manifest pages fail typecheck; lazy-load failures remain route-local and the layout does not flash.

