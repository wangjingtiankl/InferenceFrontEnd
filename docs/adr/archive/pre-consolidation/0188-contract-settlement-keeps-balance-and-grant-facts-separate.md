---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0188-contract-settlement-keeps-balance-and-grant-facts-separate.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 18b2978f1ef29e72eb6e78d91b34f52ad318565c2a71660b605e3e2d7349aa71
---

# Frontend ADR-0188: Contract settlement keeps balance and grant facts separate

## Context

The contracts resource owns orders, prepaid balance, grant remainder, and checkout.

## Decision

Accept a null paid row before first credit, keep grantCents beside it as a separate ledger, ignore retired debt fields, nest ledger keys under balance, and use the server-derived checkout amount with a safe cashier target.

## Consequences

A valid pre-credit state does not become a 404, grants are not added into paid balance, and the UI cannot invent debt, expiry, or payment amounts.

See [archived source comments](archive/source-comments/0188-contract-settlement-keeps-balance-and-grant-facts-separate.md).
