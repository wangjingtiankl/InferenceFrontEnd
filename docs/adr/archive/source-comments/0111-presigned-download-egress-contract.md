---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0111-presigned-download-egress-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e3ffffe67e1cc9e953ccca26c0f0fa8f6495295701fd856c2e3e0ae3bad48177
---

# Frontend ADR-0111: Presigned download egress contract

## Context

Presigned bucket URLs bypass normal API transport and the backend cannot supply a human-readable Content-Disposition filename.

## Decision

Fetch directly without cookies or envelope peeling, stream into a Blob, preserve originalPath through a download anchor, report progress and typed failures, and wait through Chromium's handoff before revoking the object URL.

## Consequences

Downloads keep human filenames, credentials never ride to the bucket, aborts remain aborts, CORS failures are explicit rather than hidden by direct-link fallback, and cleanup does not cancel Chromium downloads.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/presign-download.test.ts:1`, `src/lib/presign-download.test.ts:3`, `src/lib/presign-download.test.ts:4`, `src/lib/presign-download.test.ts:5`, `src/lib/presign-download.test.ts:6`, `src/lib/presign-download.test.ts:7`, `src/lib/presign-download.test.ts:8`, `src/lib/presign-download.test.ts:9`, `src/lib/presign-download.test.ts:10`, `src/lib/presign-download.test.ts:11`, `src/lib/presign-download.test.ts:12`, `src/lib/presign-download.test.ts:13`, `src/lib/presign-download.test.ts:14`, `src/lib/presign-download.test.ts:15`, `src/lib/presign-download.test.ts:16`, `src/lib/presign-download.test.ts:17`, `src/lib/presign-download.test.ts:18`, `src/lib/presign-download.test.ts:19`, `src/lib/presign-download.test.ts:20`, `src/lib/presign-download.test.ts:22`, `src/lib/presign-download.test.ts:23`, `src/lib/presign-download.test.ts:24`, `src/lib/presign-download.test.ts:25`, `src/lib/presign-download.test.ts:26`, `src/lib/presign-download.test.ts:43`, `src/lib/presign-download.test.ts:44`, `src/lib/presign-download.test.ts:45`, `src/lib/presign-download.test.ts:50`, `src/lib/presign-download.test.ts:51`

```text
// downloadPresignedBlob — the customer egress leg (gh #198).
// Why this leaf exists at all: the backend (SaasKit 2.4.0) signs no
// response-content-disposition, so the bucket object's own name is
// `blobs/{sha256}` and `originalPath` is the only human filename on the wire.
// A direct <a href> to the presigned URL would land every download as 64 hex
// chars — so this suite pins the Blob-URL anchor with `a.download = filename`
// as the CONTRACT, not an implementation detail. Pinned with it:
//   - credentials:'omit' — the authorization is the signed URL itself; the
//     session cookie must not ride to the bucket (gatewayFetch's discipline).
//   - an AbortError passes through as-is, both the pre-aborted check and a
//     fetch that rejects with one — never wrapped in PresignDownloadError.
//   - the two failure codes: PRESIGN_NETWORK (fetch threw, no status — CORS
//     and outage are indistinguishable there) and PRESIGN_STATUS (non-ok,
//     carrying the status).
//   - the stream is consumed chunk by chunk and onBytes sees the cumulative
//     byte count against the declared content-length (0 = unknown).
//   - remove + revoke wait out the 1000ms handoff window after the click —
//     0ms reproduces a cancelled download on Chromium (source comment), so
//     the delay itself is part of the contract.
// Streaming responses come from sseResponse — the one shared getReader()-body
// double in src/test/fetch-stub.ts (stubResponse carries no body); its
// `data: <frame>\n\n` framing just gives the test deterministic chunk sizes.
// Fake timers run for the whole suite so the module's 1000ms cleanup timer is
// never a live real timer leaking into a neighbouring test.
// jsdom implements no object-URL registry — these two seams (restored in
// afterEach, also when jsdom has nothing there) are the suite's only way
// to observe the assembled Blob and the revoke.
// Clicking an <a href> is navigation, which jsdom does not implement —
// the suite only needs to know the anchor WAS clicked.
```

### `src/lib/presign-download.ts:1`, `src/lib/presign-download.ts:2`, `src/lib/presign-download.ts:3`, `src/lib/presign-download.ts:4`, `src/lib/presign-download.ts:6`, `src/lib/presign-download.ts:7`, `src/lib/presign-download.ts:8`, `src/lib/presign-download.ts:9`, `src/lib/presign-download.ts:10`, `src/lib/presign-download.ts:11`, `src/lib/presign-download.ts:26`, `src/lib/presign-download.ts:30`, `src/lib/presign-download.ts:40`, `src/lib/presign-download.ts:41`, `src/lib/presign-download.ts:74`, `src/lib/presign-download.ts:75`, `src/lib/presign-download.ts:76`

```text
// Presigned GET → 本地文件。`.oxlintrc.json` 例外清单里登记的模块：这里的裸 fetch 不是
// 抄近路，而是三条契约各排除一次 apiFetch/gatewayFetch —— url 是存储桶的跨源预签名链接
// （buildUrl 会给它拼上 /api 前缀）、响应是对象本体没有 envelope 可 peel、授权已签在 URL
// 里所以不得带 cookie（credentials:'omit'，与 gatewayFetch 同纪律）。
// 为什么不直接把 <a href> 指向那条 URL：`download` 属性在同源 Blob URL 上才生效，而
// `originalPath` 是这条出口唯一的可读文件名 —— 后端 SaasKit 2.4.0 签不出
// response-content-disposition，对象本体叫 `blobs/{sha256}`（openapi.yaml 的 /files 描述）。
// 也就是说「落地文件名是人的名字而不是 64 位十六进制」就是本模块存在的全部理由；把它退化成
// 直链，等于把 gh #198 花一整条 issue 换回来的那半件事扔掉。代价是一份内存副本，上限 4 GiB
// （ADR-0045 pin 上限），单文件一次性取完。
/** 每收到一块调一次：已收字节与声明总长（总长 0 = 未知，调用方只显示绝对数）。 */
/** 取回一个预签名对象并另存为 `filename`。失败一律抛出，不静默降级回直链。 */
// CORS 与断网在这一条上不可分辨（TypeError，无 status）。桶侧没放 GET 就是这个形状，
// 所以宁可显式失败也不能改回直链 —— 降级会让文件名问题连同 CORS 一起被藏起来。
// 交出去之后不能马上收：Chromium 会在同一轮任务里才把下载真正接手，此时 remove +
// revoke 会让它判成 cancelled（0ms 定时器实测复现）。下载一旦开始就不再引用这个 URL 对象，
// 所以缓冲只需盖住「点击 → 开始」，不是盖住整个传输。
```
