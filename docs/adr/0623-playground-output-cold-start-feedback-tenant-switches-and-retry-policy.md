---
status: accepted
date: 2026-12-04
consolidates:
  - "0439"
  - "0440"
  - "0441"
  - "0442"
  - "0443"
  - "0444"
---

# Frontend ADR-0623: Playground output, cold-start feedback, tenant switches, and retry policy

## Context

This domain record consolidates ADR-0439 through ADR-0444. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0439 — Playground output preserves empty and long raw states.** Keep an explicit placeholder for empty output and collapse long raw content without dropping the ability to inspect it.
- **ADR-0440 — Cold-start feedback has one countdown owner.** Render the current cold-start state and countdown once; do not create a second timer or derive cold-start again from response text.
- **ADR-0441 — Playground errors use one raw-code taxonomy.** Derive display category from raw error fields, never HTTP status alone or translated strings. QUOTA_EXCEEDED remains quota even on HTTP 429. Print the code once and pass the classified value through unchanged.
- **ADR-0442 — Playground mock key construction stays injectable.** Keep mock key construction in a named injectable helper rather than scattering demo credentials through request code.
- **ADR-0443 — Tenant switches cancel saved-key timers and active inference.** Clean timers and abort active work on organization switch or unmount so one tenant’s asynchronous state cannot surface in another tenant’s session.
- **ADR-0444 — Playground auto-follow jumps instantly under reduced motion.** Use instant scrolling when reduced motion is requested; keep user-controlled interruption behavior otherwise.

## Consequences

- **ADR-0439:** The terminal remains readable during startup and after large responses while diagnostics stay available. See [archived source comments](archive/source-comments/0439-playground-output-preserves-empty-and-long-raw-states.md).
- **ADR-0440:** The user sees one consistent wait estimate and timer cleanup remains owned by the runner. See [archived source comments](archive/source-comments/0440-cold-start-feedback-has-one-countdown-owner.md).
- **ADR-0441:** Display components cannot disagree about an error, and quota ceilings are not mislabeled as ordinary rate limiting. See [archived source comments](archive/source-comments/0441-playground-errors-use-one-raw-code-taxonomy.md).
- **ADR-0442:** Tests and the mock environment can supply deterministic credentials without production paths depending on demo values. See [archived source comments](archive/source-comments/0442-playground-mock-key-construction-stays-injectable.md).
- **ADR-0443:** Cross-tenant key feedback and inference responses are suppressed, and listeners/controllers are released. See [archived source comments](archive/source-comments/0443-tenant-switches-cancel-saved-key-timers-and-active-inference.md).
- **ADR-0444:** Streaming remains accessible without animated scrolling or fighting reduced-motion preferences. See [archived source comments](archive/source-comments/0444-playground-auto-follow-jumps-instantly-under-reduced-motion.md).

## Sources

- [ADR-0439 — Playground output preserves empty and long raw states](archive/pre-consolidation/0439-playground-output-preserves-empty-and-long-raw-states.md)
- [ADR-0440 — Cold-start feedback has one countdown owner](archive/pre-consolidation/0440-cold-start-feedback-has-one-countdown-owner.md)
- [ADR-0441 — Playground errors use one raw-code taxonomy](archive/pre-consolidation/0441-playground-errors-use-one-raw-code-taxonomy.md)
- [ADR-0442 — Playground mock key construction stays injectable](archive/pre-consolidation/0442-playground-mock-key-construction-stays-injectable.md)
- [ADR-0443 — Tenant switches cancel saved-key timers and active inference](archive/pre-consolidation/0443-tenant-switches-cancel-saved-key-timers-and-active-inference.md)
- [ADR-0444 — Playground auto-follow jumps instantly under reduced motion](archive/pre-consolidation/0444-playground-auto-follow-jumps-instantly-under-reduced-motion.md)
