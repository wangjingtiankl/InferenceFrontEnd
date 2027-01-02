---
status: accepted
date: 2026-12-04
consolidates:
  - "0175"
  - "0176"
  - "0177"
  - "0178"
  - "0179"
  - "0180"
---

# Frontend ADR-0579: Wire assertions, build identity, referral, announcements, and resources

## Context

This domain record consolidates ADR-0175 through ADR-0180. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0175 — Wire wrappers are checked against OpenAPI key sets.** Declare wrappers in resource modules, fail the build on renamed or invented dug keys, permit deliberately ignored additive fields, and use key-only checks for bare-tolerant unions.
- **ADR-0176 — Reserved quote verdicts are checked arm by arm.** Split the union on sellable before comparing key sets so arm-specific fields are actually checked.
- **ADR-0177 — Compatibility wrappers use the matching assertion mode.** Use DigsKey where the whole body is an accepted fallback, compare notification routes against the spec data payload, and still exact-check dug payloads.
- **ADR-0178 — Domain-specific wire subsets preserve intentional omissions.** Allow project total to be ignored, keep retired balance debt fields spec-only, preserve nullable balance rows, expose cursor-dependent audit totals, and compare notification count payloads after envelope peeling.
- **ADR-0179 — Build identity is injected and reported.** Read SOURCE_COMMIT or the development fallback through the Vite define rather than computing identity in the browser.
- **ADR-0180 — Referral bind refusals are decision bodies.** Treat the HTTP 200 bind body as the decision, including bound=false refusals and the existing-binding no-op, rather than converting refusals into 5xx errors.

## Consequences

- **ADR-0175:** A backend wrapper rename cannot reach the screen as an undefined read, while intentional compatibility shapes remain expressible.
- **ADR-0176:** Whole-union checks cannot silently validate only the common sellable key.
- **ADR-0177:** Compatibility does not weaken checks on the fields the console actually reads.
- **ADR-0178:** Additive or retired fields do not break the build, while each domain-specific wire invariant remains pinned.
- **ADR-0179:** The UI and client-event reports share the same deployed build identity.
- **ADR-0180:** The UI can explain a recorded referral outcome without misclassifying it as a server failure.

