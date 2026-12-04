---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0027-ipv4-loopback-for-container-health-checks.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2b1061fc3275f9e5465babc9176625c2b7e6ba729e0fbae7e5b8c8e4ea932c21
---

# Frontend ADR-0027: IPv4 loopback for container health checks

## Context

nginx binds IPv4 while localhost may resolve to IPv6 ::1 in the container.

## Decision

Use 127.0.0.1 for the local health check.

## Consequences

A localhost check can fail despite healthy nginx; address-family changes require updating it.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `docker-compose.yml:19`

```text
# 127.0.0.1 not localhost — container localhost is ::1, nginx binds IPv4 only
```
