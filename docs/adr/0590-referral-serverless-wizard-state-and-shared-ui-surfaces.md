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

This domain record consolidates ADR-0241 through ADR-0246. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0241 — Referral binding is once-per-org, nonblocking, and StrictMode-safe.** Consume the code once per org/browser, leave the latch untouched when no code exists, stay silent on transport failure, and do not cancel the idempotent attempt on unmount.
- **ADR-0242 — Serverless estimate and create enforce the white-label operator contract.** Consume only the four-field estimate, require a detected available version, understand the wrapper and pending sentinel, start explicitly, poll the created deployment, and fail closed on eligibility while loading.
- **ADR-0243 — Wizard done state takes precedence over locked during deep links.** Use the row header as progress, expand current, collapse done into a clickable summary, lock unreached steps, and treat done as authoritative while dependencies load.
- **ADR-0244 — Ambient streams use measured language-safe lanes.** Randomize within measured bands, derive breakpoint bands from worst-case copy heights, keep tracks in top clearance, avoid the language-dependent narrow gap, and hide for reduced motion.
- **ADR-0245 — Linked rows use a stretched link with sibling controls.** Keep the row a div, make the title the real link, stretch its aria-hidden overlay, and elevate child controls as positioned siblings rather than nesting them in the link.
- **ADR-0246 — Terminal cards expose an explicit dark-surface variant.** Keep TerminalCard defaults unchanged and require the explicit terminal surface variant for dark fallback content.

## Consequences

- **ADR-0241:** Signup succeeds independently, later visits can retry failures, and StrictMode cannot cancel the only in-memory attempt. See [archived source comments](archive/source-comments/0241-referral-binding-is-once-per-org-nonblocking-and-strictmode-safe.md).
- **ADR-0242:** No GPU field reaches the tenant UI, unsellable versions create no row, and unauthorized users never see a doomed submit. See [archived source comments](archive/source-comments/0242-serverless-estimate-and-create-enforce-the-white-label-operator-contract.md).
- **ADR-0243:** Completed work is not misrepresented as inaccessible during transient loading. See [archived source comments](archive/source-comments/0243-wizard-done-state-takes-precedence-over-locked-during-deep-links.md).
- **ADR-0244:** The effect stays ambient across locales and viewports without obscuring the claim or CTA. See [archived source comments](archive/source-comments/0244-ambient-streams-use-measured-language-safe-lanes.md).
- **ADR-0245:** Every non-control pixel navigates, child controls remain clickable, and the DOM avoids interactive nesting. See [archived source comments](archive/source-comments/0245-linked-rows-use-a-stretched-link-with-sibling-controls.md).
- **ADR-0246:** Existing cards do not drift and callers make the darker choice deliberately. See [archived source comments](archive/source-comments/0246-terminal-cards-expose-an-explicit-dark-surface-variant.md).

## Sources

- [ADR-0241 — Referral binding is once-per-org, nonblocking, and StrictMode-safe](archive/pre-consolidation/0241-referral-binding-is-once-per-org-nonblocking-and-strictmode-safe.md)
- [ADR-0242 — Serverless estimate and create enforce the white-label operator contract](archive/pre-consolidation/0242-serverless-estimate-and-create-enforce-the-white-label-operator-contract.md)
- [ADR-0243 — Wizard done state takes precedence over locked during deep links](archive/pre-consolidation/0243-wizard-done-state-takes-precedence-over-locked-during-deep-links.md)
- [ADR-0244 — Ambient streams use measured language-safe lanes](archive/pre-consolidation/0244-ambient-streams-use-measured-language-safe-lanes.md)
- [ADR-0245 — Linked rows use a stretched link with sibling controls](archive/pre-consolidation/0245-linked-rows-use-a-stretched-link-with-sibling-controls.md)
- [ADR-0246 — Terminal cards expose an explicit dark-surface variant](archive/pre-consolidation/0246-terminal-cards-expose-an-explicit-dark-surface-variant.md)
