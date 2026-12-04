---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0027-ipv4-loopback-for-container-health-checks.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b6c1c54f078dc40df042efcbc6e16ac48b019d9847047ccf5e27289743f62542
---

# Frontend ADR-0027: IPv4 loopback for container health checks

## Context

nginx binds IPv4 while localhost may resolve to IPv6 ::1 in the container.

## Decision

Use 127.0.0.1 for the local health check.

## Consequences

A localhost check can fail despite healthy nginx; address-family changes require updating it.

See [archived source comments](archive/source-comments/0027-ipv4-loopback-for-container-health-checks.md).
