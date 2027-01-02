---
status: accepted
date: 2026-12-04
consolidates:
  - "0295"
  - "0296"
  - "0297"
  - "0298"
  - "0299"
  - "0300"
---

# Frontend ADR-0599: Modal focus, skeletons, toasts, state probes, and polling

## Context

This domain record consolidates ADR-0295 through ADR-0300. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0295 — Modal committed refs prevent the opening render from controlling focus.** Mirror committed children/trigger/root into refs before any effect and keep title as the separate focusable exception.
- **ADR-0296 — Focus restoration prefers the opener, then safe document candidates.** Check trigger isConnected, then a viable current-active element, then header/footer safe defaults; let browser body fallback stand when none exists.
- **ADR-0297 — Skeleton rows avoid hidden content after MUI hydration.** Keep the CSS module class on every skeleton row for immediate hidden styling.
- **ADR-0298 — Toast delay is bounded by dismissal progress.** Keep delayed-close state in the reducer, and start its timer from the current close progress when a new toast arrives.
- **ADR-0299 — State-count probes pin the single-owner and complete-union model.** Treat STATE_COUNT_KEYS as the full query-state union, keep filters in the owner store, assert store/cache snapshots have zero state fields, and assert mutation bridges and initial loads cause zero Zustand state renders.
- **ADR-0300 — Polling ownership and list-error preservation are explicit test contracts.** Drive background polling from the polling resource, exclude the online-only list resource, and keep row data and query error state separate.

## Consequences

- **ADR-0295:** Escape and initial focus operate on mounted elements, including empty-title dialogs.
- **ADR-0296:** Focus returns predictably without scrolling or landing on a detached node.
- **ADR-0297:** There is no flash of raw placeholder text during hydration.
- **ADR-0298:** Automatic dismissal remains smooth without resetting or orphaning timers.
- **ADR-0299:** Online resource counts cannot drift back into duplicate local component state.
- **ADR-0300:** Heads-up counts refresh independently without invalidating list presentation or turning a partial list failure into an empty list.

