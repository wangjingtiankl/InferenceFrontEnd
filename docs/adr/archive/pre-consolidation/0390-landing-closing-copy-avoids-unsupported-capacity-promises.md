---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0390-landing-closing-copy-avoids-unsupported-capacity-promises.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a32181da5ab03ebe6ab4a2aa89eb1f3337bbb6aaf9ca8b4f0922c887c350f0c8
---

# Frontend ADR-0390: Landing closing copy avoids unsupported capacity promises

## Context

closing.tsx contains the final conversion copy for reserved GPU access.

## Decision

Promise procurement and reserved access without saying idle reserved capacity is free, and keep claims within the published reserved-deployment contract.

## Consequences

The CTA stays persuasive without misrepresenting pricing or reserved-capacity economics.

See [archived source comments](archive/source-comments/0390-landing-closing-copy-avoids-unsupported-capacity-promises.md).
