---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0533-reserved-purchase-debits-strictly-before-creation-and-starts-provisioning-immediately.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fb7c6e753effec3bb92dcd8f9fe7d51dad18b98006fc41bda6446ee5a7934253
---

# Frontend ADR-0533: Reserved purchase debits strictly before creation and starts provisioning immediately

## Context

Purchase atomically consumes a quoted arrangement.

## Decision

Project gate applies; price comes only from quote. Name check, strict debit, create occur in order, so refusal leaves no row/handle/ledger. Client never renames arrangement. Payment starts provisioning in purchase. Machine facts stay internal; declared promise freezes and replay ledger marks handle spent.

## Consequences

No free/half-created purchase, one UI request, tenant sees only promise.

See [archived source comments](archive/source-comments/0533-reserved-purchase-debits-strictly-before-creation-and-starts-provisioning-immediately.md).
