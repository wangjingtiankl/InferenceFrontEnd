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

This domain record consolidates ADR-0049 through ADR-0054. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0049 — Point-in-time documentation exemption.** Exempt point-in-time records from current-body rewrite/strike enforcement instead of forcing a false current stamp.
- **ADR-0050 — Generated files are excluded from token debt.** Exclude generated files from the token guard for the same reason as the linter.
- **ADR-0051 — Color debt heuristic balances false positives and coverage.** Treat quote/bracket-adjacent tokens as colors, require boundaries, accept bare 3/4-digit values only with a letter, and retain the numeric three-digit blind spot rather than the noisy regex that made the baseline useless.
- **ADR-0052 — Token-guard category exemptions.** Apply narrow per-category exemptions for canonical viewers, API serialization, localStorage and Playground output while requiring proper JSX display.
- **ADR-0053 — Token baseline format compatibility.** Normalize both layouts and ignore unrelated keys.
- **ADR-0054 — Hook installation is optional outside git checkouts.** Make install-hooks.mjs a successful no-op without git/a checkout while configuring hooks in normal clones.

## Consequences

- **ADR-0049:** Historical records stay tied to their original tree; ordinary docs retain current-truth requirements.
- **ADR-0050:** Type regeneration must not increase the frontend baseline; hand-written source remains fully checked.
- **ADR-0051:** The ratchet detects additions without issue-number noise, but bare #000 can still escape; admitted-gap comments are separate excuses.
- **ADR-0052:** Broad exemptions hide real debt; narrow ones reject legitimate data handling.
- **ADR-0053:** Migrations remain backward-compatible and unknown keys cannot create new debt categories.
- **ADR-0054:** Container installs do not fail for unavailable hooks; local repos still receive the pre-push gate.

