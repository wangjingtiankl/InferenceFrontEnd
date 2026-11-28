---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0004: API origin and transport prefix contract

## Context

The frontend transport appends /api itself, so configuration must contain only an origin or base prefix.

## Decision

Use an empty VITE_API_BASE for same-origin proxying; a separate API origin requires credentialed CORS.

## Consequences

Including /api doubles the path; split origins must keep cookie credentials and CORS aligned.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `.env.example:2`, `.env.example:3`, `.env.example:4`

```text
# API origin/base ONLY — the transport appends '/api' itself (never include it here).
# "" = same-origin via Vite proxy (recommended for dev, also works if frontend served by API server)
# or http://localhost:3000 for separate deploy (needs CORS + credentials:include, see frontend-contract.md §8)
```
