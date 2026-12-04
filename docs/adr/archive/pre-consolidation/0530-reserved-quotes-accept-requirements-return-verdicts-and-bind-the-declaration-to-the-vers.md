---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0530-reserved-quotes-accept-requirements-return-verdicts-and-bind-the-declaration-to-the-vers.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ecf11d154cfb777f3cbfbee00b8b61f93bfd098850bee05476b9b3794cfd6760
---

# Frontend ADR-0530: Reserved quotes accept requirements, return verdicts, and bind the declaration to the version arm

## Context

Boundary is requirement in, package out; buyer does not choose a machine.

## Decision

Buyer declares model, speed, context and concurrency for an opaque frozen handle. Purchase needs no plan/idempotency key. Quote always returns 200 for verdicts/reasons/counterfactuals; only malformed 400 or unknown model/version 404 is transport failure. Version family selects speech/token arm and wrong arm is 400. No machine crosses.

## Consequences

Wizard renders unsellability and never sends machine or redundant key fields.

See [archived source comments](archive/source-comments/0530-reserved-quotes-accept-requirements-return-verdicts-and-bind-the-declaration-to-the-vers.md).
