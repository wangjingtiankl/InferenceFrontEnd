---
status: accepted
date: 2026-12-04
consolidates:
  - "0049"
  - "0050"
  - "0051"
  - "0052"
  - "0053"
  - "0054"
---

# Frontend ADR-0558: Documentation exemptions, token guards, and hook policy

## Context

This domain record consolidates ADR-0049 through ADR-0054. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0049 — Point-in-time documentation exemption.** Exempt point-in-time records from current-body rewrite/strike enforcement instead of forcing a false current stamp.
- **ADR-0050 — Generated files are excluded from token debt.** Exclude generated files from the token guard for the same reason as the linter.
- **ADR-0051 — Color debt heuristic balances false positives and coverage.** Treat quote/bracket-adjacent tokens as colors, require boundaries, accept bare 3/4-digit values only with a letter, and retain the numeric three-digit blind spot rather than the noisy regex that made the baseline useless.
- **ADR-0052 — Token-guard category exemptions.** Apply narrow per-category exemptions for canonical viewers, API serialization, localStorage and Playground output while requiring proper JSX display.
- **ADR-0053 — Token baseline format compatibility.** Normalize both layouts and ignore unrelated keys.
- **ADR-0054 — Hook installation is optional outside git checkouts.** Make install-hooks.mjs a successful no-op without git/a checkout while configuring hooks in normal clones.

## Consequences

- **ADR-0049:** Historical records stay tied to their original tree; ordinary docs retain current-truth requirements. See [archived source comments](archive/source-comments/0049-point-in-time-documentation-exemption.md).
- **ADR-0050:** Type regeneration must not increase the frontend baseline; hand-written source remains fully checked. See [archived source comments](archive/source-comments/0050-generated-files-are-excluded-from-token-debt.md).
- **ADR-0051:** The ratchet detects additions without issue-number noise, but bare #000 can still escape; admitted-gap comments are separate excuses. See [archived source comments](archive/source-comments/0051-color-debt-heuristic-balances-false-positives-and-coverage.md).
- **ADR-0052:** Broad exemptions hide real debt; narrow ones reject legitimate data handling. See [archived source comments](archive/source-comments/0052-token-guard-category-exemptions.md).
- **ADR-0053:** Migrations remain backward-compatible and unknown keys cannot create new debt categories. See [archived source comments](archive/source-comments/0053-token-baseline-format-compatibility.md).
- **ADR-0054:** Container installs do not fail for unavailable hooks; local repos still receive the pre-push gate. See [archived source comments](archive/source-comments/0054-hook-installation-is-optional-outside-git-checkouts.md).

## Sources

- [ADR-0049 — Point-in-time documentation exemption](archive/pre-consolidation/0049-point-in-time-documentation-exemption.md)
- [ADR-0050 — Generated files are excluded from token debt](archive/pre-consolidation/0050-generated-files-are-excluded-from-token-debt.md)
- [ADR-0051 — Color debt heuristic balances false positives and coverage](archive/pre-consolidation/0051-color-debt-heuristic-balances-false-positives-and-coverage.md)
- [ADR-0052 — Token-guard category exemptions](archive/pre-consolidation/0052-token-guard-category-exemptions.md)
- [ADR-0053 — Token baseline format compatibility](archive/pre-consolidation/0053-token-baseline-format-compatibility.md)
- [ADR-0054 — Hook installation is optional outside git checkouts](archive/pre-consolidation/0054-hook-installation-is-optional-outside-git-checkouts.md)
