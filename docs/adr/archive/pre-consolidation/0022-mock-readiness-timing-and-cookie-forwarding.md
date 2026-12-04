---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0022-mock-readiness-timing-and-cookie-forwarding.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 80db6bfc1cc336d208c98b6c658a538a806cf46b24c0c5b514ce47de712b3add
---

# Frontend ADR-0022: Mock readiness timing and cookie forwarding

## Context

The recorder waits for deployment readiness, polls from Node, and must reproduce the Secure mock session cookie.

## Decision

Align waits with creating 2s, provisioning 3s, loading 3s and the UI poll interval; log in from Node and forward the cookie.

## Consequences

Timing, cookie, or polling changes require recorder updates or the ready shot can be missed.

See [archived source comments](archive/source-comments/0022-mock-readiness-timing-and-cookie-forwarding.md).
