---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0117-telemetry-privacy-and-delivery-budgets.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b6b2399f23ca15c7c4ae18f4bfa72c3bd0ea620b8e8cea102acc676364c84e3b
---

# Frontend ADR-0117: Telemetry privacy and delivery budgets

## Context

Client reporting transports errors, anonymous funnel steps, and anonymous console page views through an unauthenticated ingest endpoint.

## Decision

Never let reporting throw; strip credentials, query strings, body-derived error text, and invalid org ids; keep separate bounded budgets and dedupe windows; use the appVersion wire key; and mount global capture once with beacon/keepalive fallbacks.

## Consequences

Telemetry cannot leak session or tenant data, error storms cannot suppress ordinary page views, public traffic remains anonymous, unload delivery is best-effort, and reports can be tied to a deploy without destabilizing the UI.

See [archived source comments](archive/source-comments/0117-telemetry-privacy-and-delivery-budgets.md).
