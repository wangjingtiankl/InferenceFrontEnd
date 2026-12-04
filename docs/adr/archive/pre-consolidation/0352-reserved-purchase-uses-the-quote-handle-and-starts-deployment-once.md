---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0352-reserved-purchase-uses-the-quote-handle-and-starts-deployment-once.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1e40363d2c6f26530c0b2ae30960a7fe3c6ec8cf95f8ddd21feb358b7d75da95
---

# Frontend ADR-0352: Reserved purchase uses the quote handle and starts deployment once

## Context

The platform freezes the arrangement at quote time, debits the prepaid wallet during purchase and starts the endpoint in that same request. The package is all-inclusive and keepWarm during its window.

## Decision

Send only the opaque handle plus duration, name and optional project; use the handle as the idempotency key, issue no second start request, and expose no purchase retry after a possible partial success.

## Consequences

Replay returns the original deployment without a second debit, while a client retry cannot create a duplicate deployment.

See [archived source comments](archive/source-comments/0352-reserved-purchase-uses-the-quote-handle-and-starts-deployment-once.md).
