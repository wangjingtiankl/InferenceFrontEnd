---
status: accepted
date: 2026-12-04
consolidates:
  - "0313"
  - "0314"
  - "0315"
  - "0316"
  - "0317"
  - "0318"
---

# Frontend ADR-0602: Evaluation fees, landing structure, pricing guards, and auth authority

## Context

This domain record consolidates ADR-0313 through ADR-0318. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0313 — Evaluation exposes one charged fee and qualified paired results.** chargedCny is the one fee slot; measured cost, rates, cards, and card-seconds are not tenant claims. Partial failure remains visible when money left the wallet, settled-leg breakdowns appear only where the billing model supports them, and an empty settled list on failure is meaningful. Single runs omit base-dependent columns and winners, paired winners use wire averages and paired-test qualification, interval bounds fail safely, and markdown export uses the backend attachment.
- **ADR-0314 — Landing composition has one section model and safe public navigation.** Shared link and footer styling has one owner. Announcements fall back silently to static copy, dismissal is keyed by announcement id, and layout reserves stable height. Public links normalize language prefixes, section numbers and footer anchors derive from LANDING_SECTIONS, POP return from calculator restores a recorded scroll offset while PUSH to root clears it, responsive navigation avoids mid-word wrapping, and duplicate or anonymous-dead console and registration exits are omitted.
- **ADR-0315 — Landing navigation and content structure are machine-guarded.** The top navigation is the sole public docs exit and uses PublicLink; desktop and mobile share NAV_LINKS. Section numbers are derived and contiguous, closing is excluded, announcement CTA targets stay on the public allowlist, retired demo and trial terms are banned even in negations, and documented public locale keys are contracts with ordered-path lookup plus an explicitly asserted retired-key list.
- **ADR-0316 — Public pricing and vocabulary guards prevent claim drift.** One shared ban list covers both public pages, including locale keys and reader-side machine terms, with phrase-level and key-level exceptions only. Active concepts have one canonical term, while sovereignty matches must be either approved or explicitly tracked and tracked entries must still match. Price rows collapse repeated size bands into ranges, expose one selected duration at a time, keep unmeasured rows as quote requests, explain hero-versus-table scope before prices, and display the generator content-anchored publication date.
- **ADR-0317 — Landing serif headings are limited to the bundled glyph subset.** Only the hero h1 receives the serif exception, and its Chinese glyphs must be a subset of the actual woff2 cmap. The test parses cmap directly with Node Brotli, handles untransformed cmap table variants, excludes Latin text served by Source Serif 4, and rejects vacuous passes where no h1 or only an i18n key path was found.
- **ADR-0318 — Authentication closure and attribution preserve backend authority.** VITE_AUTH_CLOSED replaces both forms with maintenance copy, while VITE_REGISTRATION_CLOSED closes only registration, keeps login usable, withdraws sign-up exits, and offers a login route from the closure notice. Protected-route login returns to state.from, and direct registration still records unknown or ref attribution once unless registration is closed.

## Consequences

- **ADR-0313:** The UI must not infer a price before settlement, hide charges after failure, fabricate a second leg, or turn platform measurement records into tenant-facing machine facts. Comparisons and exports must use identical verdict phrasing and the same wire statistics.
- **ADR-0314:** Visitors must not see announcement errors, layout shift, wrong-language links, stale scroll jumps, duplicate primary actions, or protected-route dead ends. Reordering sections must update rail, headers, and footer anchors from the same source, and the closing signature remains outside the numbered decisions.
- **ADR-0315:** Tests must supply array-returning translation stubs and a minimal matchMedia polyfill, must not treat code-sample paths as rendered spec copy, and must fail when a documented key disappears, a retired key returns, a section writes its own literal number, or a public link loses its locale prefix.
- **ADR-0316:** Copy changes cannot silently restore operator jargon, machine capability tables, unqualified sovereignty or zero-retention claims, duplicated synonyms, or stale price framing. The guards are deliberately bounded patterns rather than a substitute for editorial review, and publication dates must change with price content rather than every build.
- **ADR-0317:** Hero copy changes must preserve glyph coverage or expand the font asset deliberately. New serif selectors require updating the guard, and the repository must not maintain a second hand-written character inventory that can drift from the font.
- **ADR-0318:** The build flag must never be treated as the backend authorization mechanism, closing registration must not close login, anonymous users must not receive dead sign-up actions, and attribution must not record a conversion that cannot occur.

