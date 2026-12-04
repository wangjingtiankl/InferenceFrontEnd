---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0058-console-cutover-does-not-rebuild-backend-dependencies.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: dd0134abc64c5147c5f61ec215dc929f7d4175bae08617cc8c59d1d32bd9b393
---

# Frontend ADR-0058: Console cutover does not rebuild backend dependencies

## Context

A console release should not restart/rebuild the backend, environment or Caddy configuration.

## Decision

Recreate only caddy with docker compose up -d --no-deps caddy and leave backend images/config, remote .env and Caddyfile unchanged.

## Consequences

Blast radius stays on console artifacts; omitted --no-deps can unexpectedly restart dependencies.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/release-console.mjs:18`, `scripts/release-console.mjs:19`, `scripts/release-console.mjs:20`

```text
// 它只重建 caddy 容器（`docker compose up -d --no-deps caddy` —— 不带起依赖，
// 后端容器不被顺手重建）；不改后端的镜像与配置、不改远端 .env、不改 Caddyfile
// —— 换 console 产物不该顺手改别的。
```
