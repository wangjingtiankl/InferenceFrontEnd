---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0066-observable-build-identity-across-release-surfaces.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5130faa0605936bec61cd8c16b365235d5c10cdfb33185e548cd3bb357a43d77
---

# Frontend ADR-0066: Observable build identity across release surfaces

## Context

Production drift was visible only through bundle hashes, making the serving commit hard to identify.

## Decision

Pass SOURCE_COMMIT into the build and reuse it for version.json, footer and client-event reports; fall back to git HEAD locally and verify identity plus absence of mock keys before release.

## Consequences

Runtime and telemetry identify one commit; inconsistent SOURCE_COMMIT breaks traceability, and dry runs must not validate stale dist as the new build.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `docker-compose.yml:7`, `docker-compose.yml:8`

```text
# Baked build id — console footer + client-event reports carry it.
# Set to $(git rev-parse --short HEAD) when cutting an RC image.
```

### `Dockerfile:14`, `Dockerfile:15`

```text
# Build identity — baked into the bundle via vite define __BUILD_ID__ (console
# footer + client-event reports). Pass the git sha at image build.
```

### `scripts/release-console.mjs:166`, `scripts/release-console.mjs:167`

```text
// 4. 查身份：这次构建的 version.json 必须自称是 sha，且不能带 mock 的演示 key。
//    dry run 不查 —— 构建还没跑，本地 dist 是上一次的。
```

### `scripts/write-version.mjs:3`, `scripts/write-version.mjs:4`, `scripts/write-version.mjs:5`, `scripts/write-version.mjs:6`, `scripts/write-version.mjs:8`, `scripts/write-version.mjs:9`, `scripts/write-version.mjs:10`

```text
// 事故形态（2026-10-25）：线上控制台比 API 落后 16 天，落地页还在卖已退役的能力
// （目录常驻已热、上传权重），而外部没有任何地方能看出「线上跑的是哪一次构建」——
// 只能去比对 index.html 里的 bundle 哈希。这个文件让部署滞后从外面一眼可见：
// GET /version.json → {"commit":"…","builtAt":"…"}。
// commit 取 SOURCE_COMMIT —— vite define（__BUILD_ID__）用的正是同一个值，所以这个
// 文件、控制台页脚与 client-event 上报的 buildId 讲的是同一次构建；没有这个环境变量
// 时回退到 git HEAD。
```

### `vite.config.ts:61`, `vite.config.ts:62`, `vite.config.ts:63`

```text
// Build identity — git sha (Docker ARG SOURCE_COMMIT) baked into the
// bundle; shown in the console footer and attached to client-event
// reports so first-user bugs are attributable to a deploy. 'dev' fallback.
```
