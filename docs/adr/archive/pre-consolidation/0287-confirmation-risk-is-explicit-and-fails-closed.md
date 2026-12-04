---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0287-confirmation-risk-is-explicit-and-fails-closed.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 86cf56512356bb1da0335537260fb1be77a24814d777601efd34c5bf493dc536
---

# Frontend ADR-0287: Confirmation risk is explicit and fails closed

## Context

Actions have different blast radii and not every caller supplies a risk tier.

## Decision

Represent routine/guarded/irreversible risks, refuse to render unconfigured irreversible copy, use low-risk defaults where safe, and reserve red emphasis for Tier 3.

## Consequences

Higher-risk operations cannot accidentally reuse light confirmation language.

See [archived source comments](archive/source-comments/0287-confirmation-risk-is-explicit-and-fails-closed.md).
