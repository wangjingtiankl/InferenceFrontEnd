---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0118-gateway-caller-retry-policy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 35756491e7a0577f20f126e78f6a4c85c04c8a4bd8d0d883f3f5becbf3f200c1
---

# Frontend ADR-0118: Gateway caller retry policy

## Context

Gateway inference can return or throw typed 503 cold-start and 429 rate-limit responses in either wire dialect.

## Decision

Keep gatewayFetch retry-free, normalize all dialects through the shared classifier, hold cold starts with an abortable timer, retry exactly once, and surface the retried response or error unchanged while arming rate-limit countdowns from the one parsed Retry-After value.

## Consequences

Cold starts cannot loop indefinitely, SaasKit and gateway errors behave identically, aborts clean up timers and listeners, and callers receive typed errors without duplicate policy logic.

See [archived source comments](archive/source-comments/0118-gateway-caller-retry-policy.md).
