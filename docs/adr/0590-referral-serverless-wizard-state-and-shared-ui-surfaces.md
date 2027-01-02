---
status: accepted
date: 2026-12-04
consolidates:
  - "0241"
  - "0242"
  - "0243"
  - "0244"
  - "0245"
  - "0246"
---

# Frontend ADR-0590: Referral, serverless, wizard state, and shared UI surfaces

## Context

This domain record consolidates ADR-0241 through ADR-0246. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0241 — Referral binding is once-per-org, nonblocking, and StrictMode-safe.** Consume the code once per org/browser, leave the latch untouched when no code exists, stay silent on transport failure, and do not cancel the idempotent attempt on unmount.
- **ADR-0242 — Serverless estimate and create enforce the white-label operator contract.** Consume only the four-field estimate, require a detected available version, understand the wrapper and pending sentinel, start explicitly, poll the created deployment, and fail closed on eligibility while loading.
- **ADR-0243 — Wizard done state takes precedence over locked during deep links.** Use the row header as progress, expand current, collapse done into a clickable summary, lock unreached steps, and treat done as authoritative while dependencies load.
- **ADR-0244 — Ambient streams use measured language-safe lanes.** Randomize within measured bands, derive breakpoint bands from worst-case copy heights, keep tracks in top clearance, avoid the language-dependent narrow gap, and hide for reduced motion.
- **ADR-0245 — Linked rows use a stretched link with sibling controls.** Keep the row a div, make the title the real link, stretch its aria-hidden overlay, and elevate child controls as positioned siblings rather than nesting them in the link.
- **ADR-0246 — Terminal cards expose an explicit dark-surface variant.** Keep TerminalCard defaults unchanged and require the explicit terminal surface variant for dark fallback content.

## Consequences

- **ADR-0241:** Signup succeeds independently, later visits can retry failures, and StrictMode cannot cancel the only in-memory attempt.
- **ADR-0242:** No GPU field reaches the tenant UI, unsellable versions create no row, and unauthorized users never see a doomed submit.
- **ADR-0243:** Completed work is not misrepresented as inaccessible during transient loading.
- **ADR-0244:** The effect stays ambient across locales and viewports without obscuring the claim or CTA.
- **ADR-0245:** Every non-control pixel navigates, child controls remain clickable, and the DOM avoids interactive nesting.
- **ADR-0246:** Existing cards do not drift and callers make the darker choice deliberately.

