---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0199-reserved-purchase-is-requirement-in-and-package-out.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a46e4edefc9f37dcf0a0071815aaf6cd354660ef4a2f529888ab8b6190ab9c3f
---

# Frontend ADR-0199: Reserved purchase is requirement in and package out

## Context

Reserved quote and purchase types, fetchers, and wire tests define the machine-free boundary.

## Decision

Accept only declared usage, return priced tiers or a 200 refusal body, purchase with the opaque quote handle as the idempotency key, replay byte-identical requests without a second debit, and start deployment server-side.

## Consequences

No client machine choice or client-generated idempotency key can alter the purchased arrangement or cause a double charge.

See [archived source comments](archive/source-comments/0199-reserved-purchase-is-requirement-in-and-package-out.md).
