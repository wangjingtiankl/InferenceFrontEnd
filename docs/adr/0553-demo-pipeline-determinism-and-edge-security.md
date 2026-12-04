---
status: accepted
date: 2026-12-04
consolidates:
  - "0019"
  - "0020"
  - "0021"
  - "0022"
  - "0023"
  - "0024"
---

# Frontend ADR-0553: Demo pipeline determinism and edge security

## Context

This domain record consolidates ADR-0019 through ADR-0024. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0019 — Deterministic demo locale pin.** Set LOCALE_KEY to zh in an init script before the app reads it.
- **ADR-0020 — Playwright keepalive preserves media time.** Inject a near-invisible 4px animated dot to keep the compositor producing frames.
- **ADR-0021 — Short focus-capture timeout avoids render stalls.** Use a short focus locator timeout and allow smooth scroll/layout to settle before measuring.
- **ADR-0022 — Mock readiness timing and cookie forwarding.** Align waits with creating 2s, provisioning 3s, loading 3s and the UI poll interval; log in from Node and forward the cookie.
- **ADR-0023 — Deterministic render transcode and trim contract.** Decode exact duration with ffmpeg, trim TRIM_MS, create CFR-30 H264, and keep FPS/TRIM_MS synchronized between render.mjs and schema.ts.
- **ADR-0024 — Resolve Remotion composition per language.** Call selectComposition separately for zh and en while sharing bundle and footage.

## Consequences

- **ADR-0019:** Renaming the key requires updating the recorder or the Chinese master can start in another language. See [archived source comments](archive/source-comments/0019-deterministic-demo-locale-pin.md).
- **ADR-0020:** Removing it or changing capture backends requires revalidating media duration against wall time. See [archived source comments](archive/source-comments/0020-playwright-keepalive-preserves-media-time.md).
- **ADR-0021:** Focus capture must not hang the timeline; timeout and settle delay changes need joint review. See [archived source comments](archive/source-comments/0021-short-focus-capture-timeout-avoids-render-stalls.md).
- **ADR-0022:** Timing, cookie, or polling changes require recorder updates or the ready shot can be missed. See [archived source comments](archive/source-comments/0022-mock-readiness-timing-and-cookie-forwarding.md).
- **ADR-0023:** Encoding, frame-rate, or trim changes require both modules and subtitle/focus mapping to be rechecked. See [archived source comments](archive/source-comments/0023-deterministic-render-transcode-and-trim-contract.md).
- **ADR-0024:** Reusing a zh-resolved composition makes English output byte-identical; per-language resolution is required. See [archived source comments](archive/source-comments/0024-resolve-remotion-composition-per-language.md).

## Sources

- [ADR-0019 — Deterministic demo locale pin](archive/pre-consolidation/0019-deterministic-demo-locale-pin.md)
- [ADR-0020 — Playwright keepalive preserves media time](archive/pre-consolidation/0020-playwright-keepalive-preserves-media-time.md)
- [ADR-0021 — Short focus-capture timeout avoids render stalls](archive/pre-consolidation/0021-short-focus-capture-timeout-avoids-render-stalls.md)
- [ADR-0022 — Mock readiness timing and cookie forwarding](archive/pre-consolidation/0022-mock-readiness-timing-and-cookie-forwarding.md)
- [ADR-0023 — Deterministic render transcode and trim contract](archive/pre-consolidation/0023-deterministic-render-transcode-and-trim-contract.md)
- [ADR-0024 — Resolve Remotion composition per language](archive/pre-consolidation/0024-resolve-remotion-composition-per-language.md)
