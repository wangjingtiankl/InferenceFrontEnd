---
status: accepted
date: 2026-12-04
consolidates:
  - "0067"
  - "0068"
  - "0069"
  - "0070"
  - "0071"
  - "0072"
---

# Frontend ADR-0561: Design depth, elevation, and theme fallbacks

## Context

This domain record consolidates ADR-0067 through ADR-0072. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0067 — Paper depth comes from hairlines before shadow.** Use a 1px translucent outline plus 2px micro-shadow, with the outline as the primary depth cue.
- **ADR-0068 — Landing philosophy token source.** Keep the Enterprise Black palette as a single-source mirror in the root token layer.
- **ADR-0069 — Accent roles and alpha-modifier channel tokens.** Store RGB channel triplets; map text to -ink, fills/borders to -solid, rings to base hue, and keep on-accent text AA-safe in both themes.
- **ADR-0070 — Light theme remapping keeps terminal dark.** Remap semantic surfaces and accents for light mode while explicitly preserving --enterprise-terminal as dark.
- **ADR-0071 — Dark elevation uses borders and glow.** Replace dark paper shadows with borders, luminance and subtle outer glow; keep duplicate overrides semantically aligned.
- **ADR-0072 — Dark fallbacks for legacy white and code surfaces.** Map legacy white to semantic surfaces and keep code blocks dark while allowing explicit component overrides.

## Consequences

- **ADR-0067:** Theme changes must preserve the hairline hierarchy; removing the border weakens the paper effect. See [archived source comments](archive/source-comments/0067-paper-depth-comes-from-hairlines-before-shadow.md).
- **ADR-0068:** Landing color changes flow from tokens; direct literals bypass theme and tooling contracts. See [archived source comments](archive/source-comments/0068-landing-philosophy-token-source.md).
- **ADR-0069:** Modifiers work without losing theme remapping; hue/role changes must preserve contrast. See [archived source comments](archive/source-comments/0069-accent-roles-and-alpha-modifier-channel-tokens.md).
- **ADR-0070:** Light token changes must not lighten the terminal or code contrast breaks. See [archived source comments](archive/source-comments/0070-light-theme-remapping-keeps-terminal-dark.md).
- **ADR-0071:** Dark hierarchy must not rely on invisible shadows. See [archived source comments](archive/source-comments/0071-dark-elevation-uses-borders-and-glow.md).
- **ADR-0072:** Legacy classes remain usable without per-file migration; explicit dark:bg-white can override intentionally. See [archived source comments](archive/source-comments/0072-dark-fallbacks-for-legacy-white-and-code-surfaces.md).

## Sources

- [ADR-0067 — Paper depth comes from hairlines before shadow](archive/pre-consolidation/0067-paper-depth-comes-from-hairlines-before-shadow.md)
- [ADR-0068 — Landing philosophy token source](archive/pre-consolidation/0068-landing-philosophy-token-source.md)
- [ADR-0069 — Accent roles and alpha-modifier channel tokens](archive/pre-consolidation/0069-accent-roles-and-alpha-modifier-channel-tokens.md)
- [ADR-0070 — Light theme remapping keeps terminal dark](archive/pre-consolidation/0070-light-theme-remapping-keeps-terminal-dark.md)
- [ADR-0071 — Dark elevation uses borders and glow](archive/pre-consolidation/0071-dark-elevation-uses-borders-and-glow.md)
- [ADR-0072 — Dark fallbacks for legacy white and code surfaces](archive/pre-consolidation/0072-dark-fallbacks-for-legacy-white-and-code-surfaces.md)
