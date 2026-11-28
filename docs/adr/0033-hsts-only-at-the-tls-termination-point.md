---
status: accepted
date: 2026-11-28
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
