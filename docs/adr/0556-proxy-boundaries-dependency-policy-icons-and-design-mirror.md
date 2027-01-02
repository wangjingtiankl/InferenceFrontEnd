---
status: accepted
date: 2026-12-04
consolidates:
  - "0037"
  - "0038"
  - "0039"
  - "0040"
  - "0041"
  - "0042"
---

# Frontend ADR-0556: Proxy boundaries, dependency policy, icons, and design mirror

## Context

This domain record consolidates ADR-0037 through ADR-0042. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0037 — Boundary-anchored API proxy contract.** Mirror ^/api(?:[/?]|$), ^/health(?:[/?]|$) and ^/ready(?:[/?]|$) in Vite and preserve same-origin cookies or credentialed CORS.
- **ADR-0038 — Patched undici line for the test dependency chain.** Override undici to the patched line despite being test-only so pnpm audit stays clean.
- **ADR-0039 — Apple touch icon uses an unrounded full-bleed tile.** Screenshot the 180x180 source without pre-rounded corners, using #111113 and the scaled inline mark geometry.
- **ADR-0040 — Standalone Open Graph card source contract.** Keep reproducible 1200x630 sources, raw brand hex outside app tokens, bold sans CJK for preview stability, and bottom corners reserved for the title block.
- **ADR-0041 — (Retired by `8ce202b`) Design-token documentation mirror gate.** Previously required mirrored `DESIGN.md` tokens to match `src/index.css`; retired when `DESIGN.md` and `scripts/check-design-tokens.mjs` were removed.
- **ADR-0042 — (Retired by `8ce202b`) Design mirror scope and exclusions.** Retired alongside ADR-0041 when `DESIGN.md` and `scripts/check-design-tokens.mjs` were removed.

## Consequences

- **ADR-0037:** Proxy changes require nginx and edge tests together; unanchored prefixes can send console pages to the backend.
- **ADR-0038:** Keep the override until the upstream chain adopts a patch; removing it early reintroduces advisory failures.
- **ADR-0039:** Pre-rounding double-masks the icon; favicon changes require regenerating the touch icon.
- **ADR-0040:** Copy/font/brand changes require regenerating both cards; app token changes do not propagate automatically.
- **ADR-0041:** Retired by `8ce202b`; token debt is guarded solely by `pnpm check:tokens`.
- **ADR-0042:** Retired by `8ce202b`; no markdown token mirror remains.

