---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0104-shared-display-formatting-and-clipboard-conventions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 379096b4ac22c21cb13ba6e96c1622036b03ff7a14d6c44718729f31052a5bcc
---

# Frontend ADR-0104: Shared display formatting and clipboard conventions

## Context

Prices, counts, byte sizes, identifiers, dates, relative times, and clipboard actions are reused across dense console views.

## Decision

Keep formatters pure and shared, preserve full identifiers in tooltips while shortening display values, show dates in the user locale and timezone, cache locale-specific relative-time formatters, and route clipboard writes through one non-throwing compatibility helper.

## Consequences

Views remain self-consistent and localized, large values are readable, reduced-motion and non-secure-context behavior is predictable, and transport envelope peeling stays outside view helpers.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/format.ts:3`, `src/lib/format.ts:18`, `src/lib/format.ts:33`

```text
/**
 * Formatters — prices/counts. Dates are in @/lib/unwrap (locale-aware) for historical reasons.
 * Use these instead of ad-hoc Intl / toLocaleString / template literals.
 */
/**
 * 取整到「元」的货币显示 —— 给需要屏上自洽的场合（分项之和 == 合计、差额 == 合计 − 包价），
 * 固定 0 位小数。落地页算账钩子与 /calculator 共用，避免两处各自 strip `.00` 漂移。
 */
/**
 * 字节数 → 带单位。产物清单里的 blob 从几十 MB 的适配器到几十 GB 的租户自己存进来的权重，
 * 裸数字（`{n}MB` 那种插值）在这里会读出「988000000 MB」。按 1024 进位、保留 10 以内
 * 一位小数，是为了让「同一个文件」在列表行与下载弹层里给出同一个字符串。
 */
```

### `src/lib/unwrap.test.ts:17`, `src/lib/unwrap.test.ts:18`, `src/lib/unwrap.test.ts:19`, `src/lib/unwrap.test.ts:20`, `src/lib/unwrap.test.ts:26`, `src/lib/unwrap.test.ts:27`

```text
// 2026-11-15 review: five call sites called navigator.clipboard.writeText directly,
// which throws/rejects in a non-secure context (navigator.clipboard is undefined).
// copyText is the single clipboard entry point — it owns the textarea fallback and
// must always RESOLVE (boolean), never reject.
// jsdom has no document.execCommand either, so the fallback fails and the
// contract under test is: the call resolves falsey instead of rejecting.
```

### `src/lib/unwrap.ts:3`, `src/lib/unwrap.ts:4`, `src/lib/unwrap.ts:6`, `src/lib/unwrap.ts:7`, `src/lib/unwrap.ts:8`, `src/lib/unwrap.ts:9`, `src/lib/unwrap.ts:34`, `src/lib/unwrap.ts:50`, `src/lib/unwrap.ts:51`, `src/lib/unwrap.ts:52`, `src/lib/unwrap.ts:67`, `src/lib/unwrap.ts:77`, `src/lib/unwrap.ts:78`, `src/lib/unwrap.ts:79`, `src/lib/unwrap.ts:91`

```text
// Pure view helpers — date/id formatting and clipboard. No envelope peeling.
// Transport adapter (src/lib/transport.ts + src/lib/api.ts) is the sole owner of envelope peeling.
// ID display convention: short code + full tooltip + copy.
// Spec: "有的全量 36 字符 break-all、有的截 8 位、有的截 12 位" → unify to short 8 with middle-ellipsis helper.
// shortId: first N chars (default 8) — for dense lists, matches previous safeSlice(8) behavior but handles null/undefined.
// shortIdMiddle: head…tail (default 4…4) — preserves uniqueness on ULID overlap, for detail views.
// non-secure context fallback
// Relative time — "Xm ago" helpers for secondary line (ID + relative time split).
// formatRelativeTimeLocale buckets the gap, Intl phrases the unit, and the
// absolute timestamp rides along as a locale-formatted title.
// 用户本地时区 — 不再把绝对时间强制转成 UTC 裸展示；绝对值仅保留在 title 里由调用方决定
// CLDR phrases the unit — `narrow` + `always` is the compact "5m ago" / "5分钟前"
// the console ships. Built once per locale: an Intl formatter is not free to
// construct per call, and these run once per list row.
// Sub-minute is ours alone — no Intl unit says "just now".
```
