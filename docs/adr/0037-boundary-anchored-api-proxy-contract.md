---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0037: Boundary-anchored API proxy contract

## Context

A bare Vite /api prefix previously swallowed the console /api-keys page; nginx already uses boundary-anchored routes.

## Decision

Mirror ^/api(?:[/?]|$), ^/health(?:[/?]|$) and ^/ready(?:[/?]|$) in Vite and preserve same-origin cookies or credentialed CORS.

## Consequences

Proxy changes require nginx and edge tests together; unanchored prefixes can send console pages to the backend.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `nginx.conf:91`, `nginx.conf:92`

```text
# All CP API lives under /api (backend basePath); /health /ready are core
# probes. No page path collides with an API prefix anymore.
```

### `vite.config.ts:9`, `vite.config.ts:10`, `vite.config.ts:11`, `vite.config.ts:12`, `vite.config.ts:13`, `vite.config.ts:14`, `vite.config.ts:69`, `vite.config.ts:70`, `vite.config.ts:71`, `vite.config.ts:72`, `vite.config.ts:73`, `vite.config.ts:74`

```text
// Proxy invariant: every CP API lives under /api (backend basePath); /health
// and /ready are core probes at root. No console page path collides with an
// API prefix anymore, so no Accept-header disambiguation is needed. nginx.conf
// mirrors this for the Docker image. HttpOnly `session` cookie flows
// same-origin via `credentials:"include"`. In production, serve frontend and
// API same-origin or set CORS + Allow-Credentials.
// Anchored like nginx's `location ~ ^/(api|health|ready)(?:/|$)`.
// A bare '/api' key is a PREFIX match in Vite (url.startsWith), so
// the console's own /api-keys page was proxied to the backend and a
// hard navigation to it 404'd. Vite tests these keys against
// path+query, so the boundary is '/' , '?' or end-of-string.
// src/edge-contract.test.ts locks the shape and the no-collision rule.
```
