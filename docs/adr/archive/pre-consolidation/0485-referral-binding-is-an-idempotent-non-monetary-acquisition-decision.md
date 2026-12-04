---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0485-referral-binding-is-an-idempotent-non-monetary-acquisition-decision.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 82b6a488188f6628703271fe598e0d7f4b9676590eba35b331c45510bf6f2c59
---

# Frontend ADR-0485: Referral binding is an idempotent non-monetary acquisition decision

## Context

Acquisition exposes referral binding after the launch grant was retired; the mock has no top-up or reward-aging flow.

## Decision

Binding records one invitee-to-inviter edge, moves no money, and returns refusals as HTTP 200 decisions. Existing binding is idempotent success; reward stays null because no top-up can advance it.

## Consequences

Signup remains usable, duplicate binding is safe, and no payable mock reward is implied.

See [archived source comments](archive/source-comments/0485-referral-binding-is-an-idempotent-non-monetary-acquisition-decision.md).
