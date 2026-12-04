---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0096-control-plane-and-gateway-transport-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9c3fa0403cc11a56880e56ff2575d2bba60df3c2b39a06e4a1f473063adaafa9
---

# Frontend ADR-0096: Control-plane and gateway transport contracts

## Context

The console talks to a cookie-authenticated control plane and a bearer-token gateway with different envelopes, errors, retries, and streaming behavior.

## Decision

Own URL joining, auth refresh, typed error normalization, and SSE parsing centrally. Peel only deterministic data envelopes, stop at the success-envelope boundary, preserve domain fields and sibling payloads, and leave endpoint-specific wrapper digging to resource modules.

## Consequences

Call sites cannot double-prefix /api, leak cookies to arbitrary origins, silently lose payload siblings, or invent wire shapes. Cold-start and rate-limit policy remains above the transport, and the resource boundary is mechanically enforced.

See [archived source comments](archive/source-comments/0096-control-plane-and-gateway-transport-contracts.md).
