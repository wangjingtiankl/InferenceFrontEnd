---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0057-clear-old-console-chunks-before-image-copy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 13f2b32c201006bd7e11c74642091708127cd1e3b69b22d873da7f8c7c0af5e0
---

# Frontend ADR-0057: Clear old console chunks before image copy

## Context

COPY onto a previous image leaves removed files, accumulating stale chunks, image size and false mock-key grep hits.

## Decision

Run rm -rf /console/* before copying new dist into the caddy layer.

## Consequences

Each release contains only current chunks; skipping cleanup reintroduces stale code and misleading scans.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/release-console.mjs:12`, `scripts/release-console.mjs:13`, `scripts/release-console.mjs:14`, `scripts/release-console.mjs:15`, `scripts/release-console.mjs:16`

```text
// 叠镜像的那层必须**先清空 /console**（`RUN rm -rf /console/*` 再 `COPY`）：底图是
// 上一次的 latest，COPY 不删旧文件，于是每一版都把上一版的 chunk 留在镜像里 ——
// 2026-10-26 实测：四版之后 /console/assets 591 个文件（当前构建只有 131 个），
// 镜像从 134MB 涨到 203MB，镜像里的旧 chunk 还会让「bundle 里有没有混进 mock
// 演示 key」的 grep 误报（后端仓 gh #252）。
```
