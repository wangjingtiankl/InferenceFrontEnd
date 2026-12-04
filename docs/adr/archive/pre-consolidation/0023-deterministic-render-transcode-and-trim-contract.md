---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0023-deterministic-render-transcode-and-trim-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 697d377a8d4a671867d1979ca2796c3b2ce83f678951da453d5c4a1aac4a8b06
---

# Frontend ADR-0023: Deterministic render transcode and trim contract

## Context

Playwright WebM duration metadata is unreliable, OffthreadVideo needs stable cadence, and blank lead-in must be removed without shifting timestamps.

## Decision

Decode exact duration with ffmpeg, trim TRIM_MS, create CFR-30 H264, and keep FPS/TRIM_MS synchronized between render.mjs and schema.ts.

## Consequences

Encoding, frame-rate, or trim changes require both modules and subtitle/focus mapping to be rechecked.

See [archived source comments](archive/source-comments/0023-deterministic-render-transcode-and-trim-contract.md).
