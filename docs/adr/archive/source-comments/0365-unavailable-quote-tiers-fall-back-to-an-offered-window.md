---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0365-unavailable-quote-tiers-fall-back-to-an-offered-window.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1ebc9beb8e3b155ab96a6d705b85cff41eb3b9494e285d1a29a462c7476b7c95
---

# Frontend ADR-0365: Unavailable quote tiers fall back to an offered window

## Context

The selected duration may not be available in a newly solved quote.

## Decision

Keep the selection only when offered; otherwise choose the first available tier.

## Consequences

The purchase step cannot retain a duration the current quote cannot sell.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/useReservedPath.ts:152`, `src/pages/deployments/useReservedPath.ts:153`

```text
// Keep the selected window buyable: when the chosen tier is not on
// offer, fall back to the first tier that is.
```
