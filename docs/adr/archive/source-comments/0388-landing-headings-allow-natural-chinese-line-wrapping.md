---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0388-landing-headings-allow-natural-chinese-line-wrapping.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b95eb5849d117e3f81eaf3e4a2e32b8dc78cb7f70a9f4ff93a1c6e76e9bb6d4a
---

# Frontend ADR-0388: Landing headings allow natural Chinese line wrapping

## Context

chrome.tsx styles landing heading text containing CJK copy.

## Decision

Use wrapping rules suited to Chinese headings and avoid Latin-style forced unbreakable runs.

## Consequences

Long localized headings fit narrow viewports without clipping or horizontal overflow.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/chrome.tsx:185`

```text
/* keep-all：CJK 标题只在标点/空格处断行（防「控制/台」这类断词）；320px 下确实放不下的
          无标点长题由 break-words 兜底。 */
```
