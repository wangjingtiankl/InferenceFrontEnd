---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0014-nginx-runtime-template-substitution.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 70d99c23210722c38576c17007325e6003006129960443d7aea9c64a4f9d896b
---

# Frontend ADR-0014: nginx runtime template substitution

## Context

The nginx image renders templates at container start and must preserve nginx variables.

## Decision

Pass only intended variables to envsubst and default CSP_CONNECT_SRC to empty so an unset placeholder cannot leak into CSP.

## Consequences

Runtime origin changes need environment changes, not rebuilds; missing defaults can emit an invalid literal source.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `Dockerfile:22`, `Dockerfile:23`, `Dockerfile:26`, `Dockerfile:27`

```text
# Entrypoint envsubst's /etc/nginx/templates/*.template → conf.d/.
# ${BACKEND_UPSTREAM} is substituted; nginx's own $vars stay literal.
# envsubst only substitutes vars defined in the container — without this default,
# a literal "${CSP_CONNECT_SRC}" would leak into the CSP header. Empty = same-origin only.
```
