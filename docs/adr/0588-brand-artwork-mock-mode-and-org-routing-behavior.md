---
status: accepted
date: 2026-12-04
consolidates:
  - "0229"
  - "0230"
  - "0231"
  - "0232"
  - "0233"
  - "0234"
---

# Frontend ADR-0588: Brand artwork, mock mode, and org routing behavior

## Context

This domain record consolidates ADR-0229 through ADR-0234. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0229 — Brand artwork is approved, currentColor-aware, and theme-adaptive.** Keep approved vector geometry, render letterforms with currentColor, and use the indigo token for the accent.
- **ADR-0230 — Mock mode is build-time, isolated, and visibly identified.** Show the strip only when mock is serving, keep non-mock builds/tests clean, and test behavior by mocking the build-time flag.
- **ADR-0231 — Mock strip tests account for React 19 and announce status accessibly.** Opt into React 19 act explicitly and expose a status region while marking the decorative dot aria-hidden.
- **ADR-0232 — Org picker uses one event handoff with an empty-membership fallback.** Broadcast ORG_PICKER_EVENT, bring the sticky header into view, and fall back to the select when a real choice exists. TopBar opens create-org directly when membership is empty, including mobile.
- **ADR-0233 — Org guard owns shared spacing and distinct blocked states.** Keep predicates, states, action, and placeholder inset in the guard. Distinguish empty-cache fetch error, loading, and missing active org; a stale-but-usable org list is not blocked.
- **ADR-0234 — Org route tests clean up every mounted root.** Track each mount and unmount it after every test.

## Consequences

- **ADR-0229:** Brand assets remain recognizable without hard-coded colors or artwork drift. See [archived source comments](archive/source-comments/0229-brand-artwork-is-approved-currentcolor-aware-and-theme-adaptive.md).
- **ADR-0230:** Developers immediately know why backend edits are not visible, while production and ordinary tests stay clean. See [archived source comments](archive/source-comments/0230-mock-mode-is-build-time-isolated-and-visibly-identified.md).
- **ADR-0231:** Tests reflect the real React environment and assistive technology hears the mode change without redundant decoration. See [archived source comments](archive/source-comments/0231-mock-strip-tests-account-for-react-19-and-announce-status-accessibly.md).
- **ADR-0232:** Every no-org surface has a usable path to create or select an organization. See [archived source comments](archive/source-comments/0232-org-picker-uses-one-event-handoff-with-an-empty-membership-fallback.md).
- **ADR-0233:** Pages cannot drift in spacing or behavior, and transient cache state does not incorrectly lock the console. See [archived source comments](archive/source-comments/0233-org-guard-owns-shared-spacing-and-distinct-blocked-states.md).
- **ADR-0234:** Store updates cannot be consumed by stale routers from earlier specs. See [archived source comments](archive/source-comments/0234-org-route-tests-clean-up-every-mounted-root.md).

## Sources

- [ADR-0229 — Brand artwork is approved, currentColor-aware, and theme-adaptive](archive/pre-consolidation/0229-brand-artwork-is-approved-currentcolor-aware-and-theme-adaptive.md)
- [ADR-0230 — Mock mode is build-time, isolated, and visibly identified](archive/pre-consolidation/0230-mock-mode-is-build-time-isolated-and-visibly-identified.md)
- [ADR-0231 — Mock strip tests account for React 19 and announce status accessibly](archive/pre-consolidation/0231-mock-strip-tests-account-for-react-19-and-announce-status-accessibly.md)
- [ADR-0232 — Org picker uses one event handoff with an empty-membership fallback](archive/pre-consolidation/0232-org-picker-uses-one-event-handoff-with-an-empty-membership-fallback.md)
- [ADR-0233 — Org guard owns shared spacing and distinct blocked states](archive/pre-consolidation/0233-org-guard-owns-shared-spacing-and-distinct-blocked-states.md)
- [ADR-0234 — Org route tests clean up every mounted root](archive/pre-consolidation/0234-org-route-tests-clean-up-every-mounted-root.md)
