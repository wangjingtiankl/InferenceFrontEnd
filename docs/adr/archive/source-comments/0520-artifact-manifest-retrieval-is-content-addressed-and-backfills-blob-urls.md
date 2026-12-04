---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0520-artifact-manifest-retrieval-is-content-addressed-and-backfills-blob-urls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 58c6c6481b4bdc5398b6ffde8170c00e19e15da0a11db91eed36e73afbdcbe02
---

# Frontend ADR-0520: Artifact manifest retrieval is content-addressed and backfills blob URLs

## Context

Manifest download derives refs from the caller manifest; mock blobs are populated by PUT.

## Decision

fakeManifest and GET share one source. Listing backfills each referenced sha so returned URLs do not 404. Mock URLs are same-origin; production uses presigned cross-origin links.

## Consequences

Retrieval is consistent even for manifest refs without separate PUT.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/artifacts.ts:187`, `mock/handlers/registry/artifacts.ts:188`, `mock/handlers/registry/artifacts.ts:189`, `mock/handlers/registry/artifacts.ts:191`, `mock/handlers/registry/artifacts.ts:192`, `mock/handlers/registry/artifacts.ts:201`

```text
// gh #198 的取回出口。sha 集合只从调用方自己组织的 manifest 里读，请求体里没有
// sha 这一说（键空间是内容寻址的 blobs/{sha256}）；fakeManifest 与 manifest GET 同
// 一来源，两个端点不会各说各话。
// manifest 里有引用就意味着字节在库里，而 mock 的 blobs map 只由 PUT 填充：列文件时
// 补上它蕴含的那一行，否则本条响应刚交出去的 url 会在 /__mock/blob/:sha 上 404。
// 同源相对 url：Blob 取字节这一腿在 mock 与生产同形（生产是真桶的预签名跨源链接）。
```
