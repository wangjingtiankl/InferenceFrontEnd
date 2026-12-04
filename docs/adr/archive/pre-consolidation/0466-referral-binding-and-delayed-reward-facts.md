---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0466-referral-binding-and-delayed-reward-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 24a7f1d708c2aae2e45290d11194db8e689e4c18f1e64e8ff54f2ad5d0662041
---

# Frontend ADR-0466: Referral binding and delayed reward facts

## Context

Referral tests cover binding, idempotency, self-referral setup, and the boundary before any money moves.

## Decision

A binding is a once-ever invitee-to-inviter fact keyed by the inviter org UUID. It issues no money. Reward rows depend on a settled first top-up aging without refund; the mock has no top-up flow, so the test stops at the binding fact.

## Consequences

No grant appears early, repeated binding is a no-op, and self-referral can be tested without mutating the demo org.

See [archived source comments](archive/source-comments/0466-referral-binding-and-delayed-reward-facts.md).
