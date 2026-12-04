---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0167-eval-quotes-hide-the-price-basis.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e95e9feed3959fee021b730bcc1905e10ec081c59555cb443e3ae4b77f0edcab
---

# Frontend ADR-0167: Eval quotes hide the price basis

## Context

EvalQuoteView restores nullable tier information that the generator loses beside $ref.

## Decision

Expose only the amount and claim, never card, formation, cap, or rate; preserve null for a quote stored before the claim was frozen.

## Consequences

The tenant sees what the evaluation costs and buys without receiving the platform pricing basis.

See [archived source comments](archive/source-comments/0167-eval-quotes-hide-the-price-basis.md).
