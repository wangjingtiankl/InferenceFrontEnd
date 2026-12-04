---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0051-color-debt-heuristic-balances-false-positives-and-coverage.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 166fa69543d0d4ff84258f80553ec5960bff56cf1977c10f689abf34631c30b3
---

# Frontend ADR-0051: Color debt heuristic balances false positives and coverage

## Context

Raw hex ignores themes/contrast tooling, but issue references and selectors can resemble colors.

## Decision

Treat quote/bracket-adjacent tokens as colors, require boundaries, accept bare 3/4-digit values only with a letter, and retain the numeric three-digit blind spot rather than the noisy regex that made the baseline useless.

## Consequences

The ratchet detects additions without issue-number noise, but bare #000 can still escape; admitted-gap comments are separate excuses.

See [archived source comments](archive/source-comments/0051-color-debt-heuristic-balances-false-positives-and-coverage.md).
