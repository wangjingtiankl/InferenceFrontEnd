---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0185-artifact-upload-and-download-preserve-endpoint-specific-payloads.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 94457f5c8c3ff4f47cbf1f4e65cf59bdbf2c0c136bfd4af79bfadfd7c8f6492f
---

# Frontend ADR-0185: Artifact upload and download preserve endpoint-specific payloads

## Context

The artifact resource covers flat upload init, explicit multipart digs, and manifest retrieval.

## Decision

Keep flat init payloads flat, unwrap each multipart key explicitly, return the manifest response whole, and bypass apiFetch for presigned downloads.

## Consequences

Upload progress and file lists cannot be corrupted by generic wrapper guesses, and presigned egress retains its separate transport contract.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/artifacts.ts:3`, `src/lib/resources/artifacts.ts:4`, `src/lib/resources/artifacts.ts:5`, `src/lib/resources/artifacts.ts:6`, `src/lib/resources/artifacts.ts:8`, `src/lib/resources/artifacts.ts:9`, `src/lib/resources/artifacts.ts:10`, `src/lib/resources/artifacts.ts:11`, `src/lib/resources/artifacts.ts:12`, `src/lib/resources/artifacts.ts:82`

```text
// POST /artifacts/blobs/init-upload → { uploadUrl, blobKey } (flat payload —
// apiFetch's envelope strip leaves it verbatim). PUT to uploadUrl happens at
// the call site (XHR for progress / raw fetch); complete dedups by sha256 →
// { blob: { sha256, … } }.
// Multipart (frontend-contract.md §7.1): init / sign-parts / list-parts / complete /
// abort under /artifacts/blobs/multipart/*. Each fetcher declares its
// post-envelope wire shape and digs its own key — {urls:[…]}, {parts:[…]},
// {blob}, {aborted:true} — the contract shape is kept verbatim so a sibling
// key can't change the parse.
/**
 * GET /artifacts/manifests/:modelId/:versionId/files — 整体返回不 dig：有效期与清单
 * 是同一条契约的两半（弹层要按 expiresInSec 提示「链接还剩多久」），拆开就丢了关系。
 * `files[].url` 的字节取用走 @/lib/presign-download，不经 apiFetch（跨源、无 envelope、
 * 不带凭证）。请求不带 sha 是设计如此：键空间是内容寻址的 `blobs/{sha256}`，集合只从
 * 调用方自己组织的 manifest 里读。
 */
```
