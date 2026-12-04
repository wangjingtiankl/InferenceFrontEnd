---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0446-mock-inference-401-recovery-replaces-stale-demo-keys-only.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 470a62595b104c873de8bdf820742fd762fb6fe9fa27cd62c5cf79ebae448228
---

# Frontend ADR-0446: Mock inference 401 recovery replaces stale demo keys only

## Context

useInferenceRunner includes a local mock-only recovery path for an expired stored key.

## Decision

In the mock environment, replace a stale stored key with the demo key and continue; keep this compatibility path out of production authentication semantics.

## Consequences

Local demos recover after key rotation without weakening real 401 handling.

See [archived source comments](archive/source-comments/0446-mock-inference-401-recovery-replaces-stale-demo-keys-only.md).
