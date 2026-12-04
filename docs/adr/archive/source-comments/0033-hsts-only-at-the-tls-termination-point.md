---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0033-hsts-only-at-the-tls-termination-point.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 462e20f3bea337bbb9e1c2f63887a7fc30f02504638cc31113c65c337f39c5bb
---

# Frontend ADR-0033: HSTS only at the TLS termination point

## Context

HSTS is meaningful only when HTTPS reaches this nginx directly.

## Decision

Leave HSTS disabled for HTTP-only or upstream-terminated TLS and enable it explicitly when nginx terminates TLS.

## Consequences

Wrong-topology HSTS can force clients onto an unsupported scheme; TLS changes require revisiting it.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `nginx.conf:20`

```text
# HSTS only where TLS terminates — uncomment when https reaches this nginx:
```
