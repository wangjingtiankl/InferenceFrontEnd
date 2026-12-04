---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0023-deterministic-render-transcode-and-trim-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: dd51401c334adf418bf3735c78232f07f8adbd963e06871288398bc0c22e3f9e
---

# Frontend ADR-0023: Deterministic render transcode and trim contract

## Context

Playwright WebM duration metadata is unreliable, OffthreadVideo needs stable cadence, and blank lead-in must be removed without shifting timestamps.

## Decision

Decode exact duration with ffmpeg, trim TRIM_MS, create CFR-30 H264, and keep FPS/TRIM_MS synchronized between render.mjs and schema.ts.

## Consequences

Encoding, frame-rate, or trim changes require both modules and subtitle/focus mapping to be rechecked.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `demo/scripts/render.mjs:7`, `demo/scripts/render.mjs:8`, `demo/scripts/render.mjs:9`, `demo/scripts/render.mjs:10`, `demo/scripts/render.mjs:26`

```text
// 1. ffmpeg: trim the blank head (TRIM_MS, keeps step mapping trivial) and
//    transcode the Playwright webm to a CFR-30 h264 intermediate so
//    OffthreadVideo seeks deterministically; measure exact duration for the
//    composition length (Playwright webms carry unreliable duration headers).
// Keep in sync with src/schema.ts (plain .mjs cannot import the TS module).
```

### `demo/src/schema.ts:8`, `demo/src/schema.ts:9`, `demo/src/schema.ts:10`

```text
// 2s brand intro, 2.5s CTA outro. The render pipeline trims TRIM_MS of blank
// lead-in off the footage head (ffmpeg -ss), so step wall-times map to footage
// time as `tMs - TRIM_MS`.
```
