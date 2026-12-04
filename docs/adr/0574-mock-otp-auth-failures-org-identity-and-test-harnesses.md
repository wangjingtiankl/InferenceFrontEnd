---
status: accepted
date: 2026-12-04
consolidates:
  - "0145"
  - "0146"
  - "0147"
  - "0148"
  - "0149"
  - "0150"
---

# Frontend ADR-0574: Mock OTP, auth failures, org identity, and test harnesses

## Context

This domain record consolidates ADR-0145 through ADR-0150. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0145 — Mock OTP codes never leak into production typing.** Allow devCode only for the in-process mock, which has no SMS channel; the real backend never returns it.
- **ADR-0146 — Definitive and transient auth failures differ.** Tear down tenant state on definitive session loss, preserve stored tenant keys on network or 5xx failures, and treat no session as unauthenticated rather than an error state.
- **ADR-0147 — Phone login refusal drives registration.** Treat auth.USER_NOT_FOUND as the signal for the page to switch to registration, while successful login establishes the cookie and user.
- **ADR-0148 — Optimistic locale changes roll back as one unit.** If the language change rejects, restore the previous store value, document language, and persisted preference when the change was user-initiated.
- **ADR-0149 — Persisted org ids must be legally sendable.** Accept only a UUID-shaped persisted activeOrgId and clear malformed legacy values before any org-scoped request; reset modules and dynamically import the store to test creation-time hydration.
- **ADR-0150 — One shared fetch and XHR test double.** Keep wire-shape test doubles in one implementation and leave assertions in individual suites.

## Consequences

- **ADR-0145:** Mock-only convenience cannot become an assumed production response field. See [archived source comments](archive/source-comments/0145-mock-otp-codes-never-leak-into-production-typing.md).
- **ADR-0146:** A transient hiccup does not force users to re-paste secrets, while a revoked session still clears tenant data. See [archived source comments](archive/source-comments/0146-definitive-and-transient-auth-failures-differ.md).
- **ADR-0147:** The login and registration surfaces stay aligned with the backend phone-auth contract. See [archived source comments](archive/source-comments/0147-phone-login-refusal-drives-registration.md).
- **ADR-0148:** The visible DOM, Zustand state, storage, and i18next cannot disagree after a failed change. See [archived source comments](archive/source-comments/0148-optimistic-locale-changes-roll-back-as-one-unit.md).
- **ADR-0149:** An old org_acme-style id cannot produce a 400 before membership checks or be replayed into every request. See [archived source comments](archive/source-comments/0149-persisted-org-ids-must-be-legally-sendable.md).
- **ADR-0150:** Transport tests cannot disagree about response shape because each suite invented a slightly different stub. See [archived source comments](archive/source-comments/0150-one-shared-fetch-and-xhr-test-double.md).

## Sources

- [ADR-0145 — Mock OTP codes never leak into production typing](archive/pre-consolidation/0145-mock-otp-codes-never-leak-into-production-typing.md)
- [ADR-0146 — Definitive and transient auth failures differ](archive/pre-consolidation/0146-definitive-and-transient-auth-failures-differ.md)
- [ADR-0147 — Phone login refusal drives registration](archive/pre-consolidation/0147-phone-login-refusal-drives-registration.md)
- [ADR-0148 — Optimistic locale changes roll back as one unit](archive/pre-consolidation/0148-optimistic-locale-changes-roll-back-as-one-unit.md)
- [ADR-0149 — Persisted org ids must be legally sendable](archive/pre-consolidation/0149-persisted-org-ids-must-be-legally-sendable.md)
- [ADR-0150 — One shared fetch and XHR test double](archive/pre-consolidation/0150-one-shared-fetch-and-xhr-test-double.md)
