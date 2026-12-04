---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0119-resource-lifecycle-state-registry.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a980525b0d310ee3da62566a2b468071ab9011db5cd31a7b50355da817522311
---

# Frontend ADR-0119: Resource lifecycle state registry

## Context

Deployment, training, evaluation, contract, and playground surfaces need identical lifecycle vocabulary and gating.

## Decision

Keep wire unions and all role sets in one pure type-only module, cover the full deployment enum, distinguish UI flow order from mock progression, and separate gateway-streamable states from playground-entry and cold-start-estimate states.

## Consequences

Pages cannot drift into local state lists, training cancellation and polling stop at the correct boundaries, sleeping deployments remain callable, and stale cold-start estimates do not render after readiness.

See [archived source comments](archive/source-comments/0119-resource-lifecycle-state-registry.md).
