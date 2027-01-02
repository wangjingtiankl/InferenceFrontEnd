---
status: accepted
date: 2026-12-04
consolidates:
  - "0277"
  - "0278"
  - "0279"
  - "0280"
  - "0281"
  - "0282"
---

# Frontend ADR-0596: Closed-loop continuity, notifications, identity, and state vocabulary

## Context

This domain record consolidates ADR-0277 through ADR-0282. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0277 — Gate, fade, and return-flip timing protect readability and continuity.** Move the gate to 0.32 of reflow, fade the old row during evaluation, and flip the sign back after landing but before package reentry.
- **ADR-0278 — Notification polling shares the shell cadence.** Poll notifications every 30 seconds to match the shell probe rhythm.
- **ADR-0279 — Unread badge shares the notifications query and reads the server total.** Use the same unread key and parameters, read unreadTotal rather than estimating from page one, and skip without an org.
- **ADR-0280 — Synthetic phone email is not displayed as identity.** Prefer the user name, otherwise strip the synthetic domain and show the phone number.
- **ADR-0281 — Top-bar responsive controls preserve viewport space and iOS focus behavior.** Use the square mark on small screens, cap caption height, allow only org select to shrink, keep native controls at 16px, and move compact preferences out of the constrained row.
- **ADR-0282 — State vocabulary is domain-aware and test-guarded.** Keep STATE_CONFIG canonical, resolve ambiguous states by domain, preserve training_hold warning and cancellation neutrality, and guard enum/config/locale alignment.

## Consequences

- **ADR-0277:** Pacing stays dense, the prior result is not hidden early, and the loop does not hard-cut.
- **ADR-0278:** The header maintains a predictable request cadence.
- **ADR-0279:** The badge reflects organization-wide unread count and benefits from the existing cache.
- **ADR-0280:** The header never exposes an implementation-only email address as identity.
- **ADR-0281:** Controls remain reachable without horizontal overflow or iOS zoom-on-focus.
- **ADR-0282:** New wire states cannot silently fall back to raw tokens or gray badges, and training work never wears deployment wording.

