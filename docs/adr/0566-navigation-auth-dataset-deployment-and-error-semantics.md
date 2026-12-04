---
status: accepted
date: 2026-12-04
consolidates:
  - "0097"
  - "0098"
  - "0099"
  - "0100"
  - "0101"
  - "0102"
---

# Frontend ADR-0566: Navigation, auth, dataset, deployment, and error semantics

## Context

This domain record consolidates ADR-0097 through ADR-0102. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0097 — Console navigation target allowlist.** Accept only safe console-relative paths and apply a narrower public-page gate to pre-auth announcements while preserving /en public links.
- **ADR-0098 — Independent closure flags and shared runtime constants.** Keep authentication closure and registration closure independent, treat the backend as the enforcement authority, centralize the active-org key re-export, and pin build-time flag evaluation with dynamic imports in tests.
- **ADR-0099 — Honest dataset row counts.** Return zero for unknown or unsupported row counts and count only meaningful non-empty records for supported text formats.
- **ADR-0100 — Deployment purchase promise and cold-start views.** Classify once with billingMode precedence, never invent a purchase promise for legacy rows, distinguish reserved from prepaid, and render measured P90 point ETAs separately from min-max intervals.
- **ADR-0101 — Reserved menu matrix and speech arm.** Infer the arm from the wire shape, keep every selection inside the published matrix, snap each dimension upward to the next rung with a largest-rung fallback, and reseed declarations from the other arm using its default.
- **ADR-0102 — Error meaning and remediation taxonomy.** Match exact code leaves with namespace and status disambiguation; use status only for unmapped codes; reserve message heuristics for genuinely codeless failures; require caller-provided translation for scoped copy; preserve legacy compatibility; and give each terminal or actionable failure copy that names its real remedy.

## Consequences

- **ADR-0097:** Absolute, protocol-relative, backslash, whitespace, and control-character targets are rejected; anonymous readers are not sent into authenticated dead ends. See [archived source comments](archive/source-comments/0097-console-navigation-target-allowlist.md).
- **ADR-0098:** Registration can close without locking out existing users, UI flags never masquerade as API security, and upload/polling behavior has one owner. See [archived source comments](archive/source-comments/0098-independent-closure-flags-and-shared-runtime-constants.md).
- **ADR-0099:** The UI does not claim phantom rows or evaluation work, and unsupported formats fail honestly rather than inheriting a hardcoded count. See [archived source comments](archive/source-comments/0099-honest-dataset-row-counts.md).
- **ADR-0100:** All deployment surfaces agree on product and renewal semantics, legacy rows are not mislabeled as prepaid, and the console never invents a ready time or machine identity. See [archived source comments](archive/source-comments/0100-deployment-purchase-promise-and-cold-start-views.md).
- **ADR-0101:** The console only offers configurations the quote can price, empty menus produce no declaration, and token and speech selections cannot be accidentally mixed. See [archived source comments](archive/source-comments/0101-reserved-menu-matrix-and-speech-arm.md).
- **ADR-0102:** org.NOT_A_MEMBER and USER_NOT_FOUND resolve by the correct subject and status, resume errors do not become false OOM claims, codeless quota/upstream failures remain usable, and malformed inputs degrade safely. See [archived source comments](archive/source-comments/0102-error-meaning-and-remediation-taxonomy.md).

## Sources

- [ADR-0097 — Console navigation target allowlist](archive/pre-consolidation/0097-console-navigation-target-allowlist.md)
- [ADR-0098 — Independent closure flags and shared runtime constants](archive/pre-consolidation/0098-independent-closure-flags-and-shared-runtime-constants.md)
- [ADR-0099 — Honest dataset row counts](archive/pre-consolidation/0099-honest-dataset-row-counts.md)
- [ADR-0100 — Deployment purchase promise and cold-start views](archive/pre-consolidation/0100-deployment-purchase-promise-and-cold-start-views.md)
- [ADR-0101 — Reserved menu matrix and speech arm](archive/pre-consolidation/0101-reserved-menu-matrix-and-speech-arm.md)
- [ADR-0102 — Error meaning and remediation taxonomy](archive/pre-consolidation/0102-error-meaning-and-remediation-taxonomy.md)
