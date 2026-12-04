---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0429-retrieval-filenames-and-downloads-follow-presigned-blob-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 28fb9dac53ea29de2bad264e41d6c0f96032418ed8a63a579743f098c3f774bd
---

# Frontend ADR-0429: Retrieval filenames and downloads follow presigned Blob semantics

## Context

RetrievalDialog downloads model objects stored under content-addressed backend keys.

## Decision

Use originalPath as the visible filename and fetch a presigned URL as a Blob before download. Do not rely on a[download] for a cross-origin object URL or expose blobs/{sha256} as the user filename.

## Consequences

Browsers download the intended artifact name and the flow works with backend object storage.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/model-detail/RetrievalDialog.tsx:2`, `src/pages/model-detail/RetrievalDialog.tsx:3`, `src/pages/model-detail/RetrievalDialog.tsx:4`

```text
// 为什么不是「一行直链」：a[download] 只在同源 Blob URL 上生效，而 originalPath（上传时
// 的路径名）是这条出口唯一的可读文件名 —— 后端签不出 response-content-disposition，对象
// 本体叫 blobs/{sha256}。所以这里必须走 @/lib/presign-download，文件名才算真的落对。
```
