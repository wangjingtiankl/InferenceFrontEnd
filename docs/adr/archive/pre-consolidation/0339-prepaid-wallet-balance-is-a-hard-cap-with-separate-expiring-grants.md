---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0339-prepaid-wallet-balance-is-a-hard-cap-with-separate-expiring-grants.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b55d364c5a3315a898b928b138cc32a8ce1cf32a00a8de9a22762b878c6ebdf5
---

# Frontend ADR-0339: Prepaid wallet balance is a hard cap with separate expiring grants

## Context

Metered usage spends a pooled prepaid balance, while platform grant credit is a separate expiring ledger spent before paid balance. The backend does not send a grant arrival date.

## Decision

Treat paid balance as the spending cap with no overdraft, show grant credit separately, include both ledgers in the low-balance total, and mention expiry without inventing an arrival date.

## Consequences

A blended figure cannot hide grant expiry, and users with grant credit are not incorrectly urged to top up.

See [archived source comments](archive/source-comments/0339-prepaid-wallet-balance-is-a-hard-cap-with-separate-expiring-grants.md).
