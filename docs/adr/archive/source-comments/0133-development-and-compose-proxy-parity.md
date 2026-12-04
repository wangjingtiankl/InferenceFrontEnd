---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0133-development-and-compose-proxy-parity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6e3837cb1cb5b1c4932a2ed8140c45594fa774a4852389a33fc122b121ab8c1e
---

# Frontend ADR-0133: Development and compose proxy parity

## Context

src/edge-contract.test.ts compares nginx.conf with the Vite proxy table after real proxy and cache incidents.

## Decision

Both edges must cover exactly /api plus /health and /ready, use boundary-anchored matching, and never swallow a console page such as /api-keys; no Accept-header disambiguation is needed.

## Consequences

API requests cannot fall through to the SPA as HTML, hard navigation to pages cannot hit the backend, and development and compose behavior cannot drift.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/edge-contract.test.ts:1`, `src/edge-contract.test.ts:2`, `src/edge-contract.test.ts:3`, `src/edge-contract.test.ts:4`, `src/edge-contract.test.ts:5`, `src/edge-contract.test.ts:6`, `src/edge-contract.test.ts:7`, `src/edge-contract.test.ts:9`, `src/edge-contract.test.ts:10`, `src/edge-contract.test.ts:11`, `src/edge-contract.test.ts:12`, `src/edge-contract.test.ts:14`, `src/edge-contract.test.ts:15`, `src/edge-contract.test.ts:16`, `src/edge-contract.test.ts:17`, `src/edge-contract.test.ts:18`, `src/edge-contract.test.ts:19`, `src/edge-contract.test.ts:20`, `src/edge-contract.test.ts:21`, `src/edge-contract.test.ts:31`, `src/edge-contract.test.ts:51`, `src/edge-contract.test.ts:57`, `src/edge-contract.test.ts:78`, `src/edge-contract.test.ts:119`, `src/edge-contract.test.ts:120`, `src/edge-contract.test.ts:124`, `src/edge-contract.test.ts:125`, `src/edge-contract.test.ts:133`, `src/edge-contract.test.ts:134`, `src/edge-contract.test.ts:135`, `src/edge-contract.test.ts:148`, `src/edge-contract.test.ts:149`

```text
// Edge contract guard for the console's own proxy/cache layer — the
// frontend-side mirror of the backend repo's test/caddy-proxy-table.test.ts.
// Two prod incidents motivate it: (a) edge proxy tables drifted from the API
// route prefixes the app fetches, so a /balances call hit the SPA fallback
// and got 200 text/html; (b) index.html went out with no Cache-Control, so
// browsers heuristic-cached the shell and served it to same-URL API fetches
// (Vary doesn't cover Accept), or pinned a stale shell across redeploys.
// nginx.conf is the prod edge for the console container; vite.config.ts holds
// the authoritative dev proxy table — they must not drift from each other.
// Since the API namespace migration the whole CP API lives under /api
// (backend basePath); /health /ready are root probes.
// The two tables must also agree on HOW they match, not only on WHICH
// prefixes they cover. nginx anchors the boundary (`^/(api|health|ready)
// (?:/|$)`), but a bare '/api' key in Vite is a PREFIX match
// (url.startsWith) — so /api-keys, the console's own page, was proxied to
// the backend and a hard navigation to it 404'd in dev while prod served the
// SPA. The suite now locks the key shape and the no-collision rule, so the
// two tables cannot drift apart again. No Accept-header disambiguation is
// needed: no page path collides with an API prefix.
/** Prefixes the console actually calls — the incident-driven floor. After the
 *  namespace migration that floor is exactly the /api namespace plus the two
 *  root probes; the module routes (/models, /v1/*, …) all live under it. */
/** The ONE legal shape for a vite proxy key: nginx's boundary, spelled for
 *  Vite's regex keys. Vite matches a '^' key with new RegExp(key).test(url)
 *  against path+query, so the boundary has to allow '?' as well as '/' and
 *  end-of-string — otherwise `/api?x=1` would miss the API namespace. */
/** Proxy keys from vite.config.ts `server.proxy` — lines like
 *  `'^/api(?:[/?]|$)':` (or the unanchored `'/api':` this replaced). */
/** Vite's own matcher (vite/src/node/.../proxy.ts): a '^' key is a RegExp, a
 *  string key is url.startsWith — a bare prefix. */
// A stray re-added prefix (e.g. 'models') would swallow the console page
// of the same name; a dropped one would leak API calls into the fallback.
// No Accept: text/html → index.html disambiguation survives: no page path
// collides with an API prefix anymore.
// A bare '/api' key is url.startsWith in Vite: the console's own
// /api-keys page would be proxied to the backend and 404 on a hard
// navigation — the drift this table must not have.
// The invariant the nginx table already had by anchoring, and the dev
// table did not: a page must reach the SPA, never the backend.
```
