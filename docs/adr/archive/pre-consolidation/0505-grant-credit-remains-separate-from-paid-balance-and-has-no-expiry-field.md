---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0505-grant-credit-remains-separate-from-paid-balance-and-has-no-expiry-field.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 21f4b73868993c034c6a4c60ff50aec11ccd942804121780e83fc678c0b48764
---

# Frontend ADR-0505: Grant credit remains separate from paid balance and has no expiry field

## Context

Grant and paid prepaid balance are distinct facts.

## Decision

grantCents is a sibling figure, never blended into paid balance, and no expiry is published.

## Consequences

The console cannot misstate paid funds or invent expiry policy.

See [archived source comments](archive/source-comments/0505-grant-credit-remains-separate-from-paid-balance-and-has-no-expiry-field.md).
