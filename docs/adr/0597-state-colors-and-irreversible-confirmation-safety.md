---
status: accepted
date: 2026-12-04
consolidates:
  - "0283"
  - "0284"
  - "0285"
  - "0286"
  - "0287"
  - "0288"
---

# Frontend ADR-0597: State colors and irreversible confirmation safety

## Context

This domain record consolidates ADR-0283 through ADR-0288. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0283 — Decorative state colors use theme-aware solid role tokens.** Resolve decorative fills to -solid CSS role tokens instead of duplicating literals.
- **ADR-0284 — Confirmation tests preserve real i18n and use the native input setter.** Stub only useTranslation while keeping the real module, and set values through the native prototype setter.
- **ADR-0285 — Confirmation reset is tested at assignment time, not only after effects.** Observe every value assigned across close/reopen and reject any assignment of the previous token.
- **ADR-0286 — Irreversible confirmation copy must survive translation gaps.** Treat action copy as protocol: use stable English fallback even when the translated name or cancel label is missing.
- **ADR-0287 — Confirmation risk is explicit and fails closed.** Represent routine/guarded/irreversible risks, refuse to render unconfigured irreversible copy, use low-risk defaults where safe, and reserve red emphasis for Tier 3.
- **ADR-0288 — Token and form state reset during render for safe reopening.** Track the committed action identity and reset token, disabled, and expanded state before returning JSX when it changes.

## Consequences

- **ADR-0283:** Inline chart colors follow the active theme and stay aligned with badges. See [archived source comments](archive/source-comments/0283-decorative-state-colors-use-theme-aware-solid-role-tokens.md).
- **ADR-0284:** Assertions identify chosen keys and token tests exercise the browser event path. See [archived source comments](archive/source-comments/0284-confirmation-tests-preserve-real-i18n-and-use-the-native-input-setter.md).
- **ADR-0285:** Tier 3 never has one committed frame with stale authorization. See [archived source comments](archive/source-comments/0285-confirmation-reset-is-tested-at-assignment-time-not-only-after-effects.md).
- **ADR-0286:** Users still see the exact operation and a cancel option rather than a blank or ambiguous destructive button. See [archived source comments](archive/source-comments/0286-irreversible-confirmation-copy-must-survive-translation-gaps.md).
- **ADR-0287:** Higher-risk operations cannot accidentally reuse light confirmation language. See [archived source comments](archive/source-comments/0287-confirmation-risk-is-explicit-and-fails-closed.md).
- **ADR-0288:** Each new action starts from a clean gate without waiting for an effect. See [archived source comments](archive/source-comments/0288-token-and-form-state-reset-during-render-for-safe-reopening.md).

## Sources

- [ADR-0283 — Decorative state colors use theme-aware solid role tokens](archive/pre-consolidation/0283-decorative-state-colors-use-theme-aware-solid-role-tokens.md)
- [ADR-0284 — Confirmation tests preserve real i18n and use the native input setter](archive/pre-consolidation/0284-confirmation-tests-preserve-real-i18n-and-use-the-native-input-setter.md)
- [ADR-0285 — Confirmation reset is tested at assignment time, not only after effects](archive/pre-consolidation/0285-confirmation-reset-is-tested-at-assignment-time-not-only-after-effects.md)
- [ADR-0286 — Irreversible confirmation copy must survive translation gaps](archive/pre-consolidation/0286-irreversible-confirmation-copy-must-survive-translation-gaps.md)
- [ADR-0287 — Confirmation risk is explicit and fails closed](archive/pre-consolidation/0287-confirmation-risk-is-explicit-and-fails-closed.md)
- [ADR-0288 — Token and form state reset during render for safe reopening](archive/pre-consolidation/0288-token-and-form-state-reset-during-render-for-safe-reopening.md)
