---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0033-hsts-only-at-the-tls-termination-point.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 36c0de90738e86c47641620b02fc7c4f35f6c7e1a4a883e0441daf2a391fbba7
---

# Frontend ADR-0033: HSTS only at the TLS termination point

## Context

HSTS is meaningful only when HTTPS reaches this nginx directly.

## Decision

Leave HSTS disabled for HTTP-only or upstream-terminated TLS and enable it explicitly when nginx terminates TLS.

## Consequences

Wrong-topology HSTS can force clients onto an unsupported scheme; TLS changes require revisiting it.

See [archived source comments](archive/source-comments/0033-hsts-only-at-the-tls-termination-point.md).
