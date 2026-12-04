---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0341-top-up-deep-links-prefill-only-and-disclose-clamping.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3d570b9c89e52e32585b1d86c111fbef266dd270a22c4f9405d1316cd44e2570
---

# Frontend ADR-0341: Top-up deep links prefill only and disclose clamping

## Context

Refill reminders share the topup query parameter with Alipay success/cancel return sentinels, and a calculated shortfall can fall outside the cashier’s accepted range.

## Decision

Accept only positive plain decimal amounts as prefills, preserve sentinel and manual-form behavior, clamp to the same ¥10–¥50,000 server window, disclose adjustment, and never auto-pay from a link.

## Consequences

Deep links remain actionable without confusing return-flow sentinels or charging without customer intent.

See [archived source comments](archive/source-comments/0341-top-up-deep-links-prefill-only-and-disclose-clamping.md).
