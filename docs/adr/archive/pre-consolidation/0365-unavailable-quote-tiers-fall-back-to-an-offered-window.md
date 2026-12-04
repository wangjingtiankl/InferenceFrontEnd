---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0365-unavailable-quote-tiers-fall-back-to-an-offered-window.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6a782d23136598f71888ec51ac005d5fd41c3aedd63800687add7fa7416b7732
---

# Frontend ADR-0365: Unavailable quote tiers fall back to an offered window

## Context

The selected duration may not be available in a newly solved quote.

## Decision

Keep the selection only when offered; otherwise choose the first available tier.

## Consequences

The purchase step cannot retain a duration the current quote cannot sell.

See [archived source comments](archive/source-comments/0365-unavailable-quote-tiers-fall-back-to-an-offered-window.md).
