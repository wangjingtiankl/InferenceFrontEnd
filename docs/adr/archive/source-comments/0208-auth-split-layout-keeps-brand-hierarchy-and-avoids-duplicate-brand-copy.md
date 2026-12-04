---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0208-auth-split-layout-keeps-brand-hierarchy-and-avoids-duplicate-brand-copy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 549031158237602244cec23b94213e63d7d649d0971a16d945c574d31ca1fb7e
---

# Frontend ADR-0208: Auth split layout keeps brand hierarchy and avoids duplicate brand copy

## Context

The desktop auth shell is decorative support for the form, not a second content surface.

## Decision

Keep the brand pane desktop-only and visually subordinate. The Logo is the brand name; do not reintroduce another translated copy of the wordmark.

## Consequences

The form remains the visual focus and brand renames have one source of truth.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/AuthSplitLayout.tsx:35`, `src/components/AuthSplitLayout.tsx:51`

```text
/* 品牌栏 — 桌面端独占；氛围重于信息，视觉重心留给表单 */
/* Logo 就是品牌名 —— 旁挂的文字副本（`landing.brand.enterprise`）随落地页
                重写一并删掉：同一句话在四个文件里各有一份副本，改品牌名要改四处。 */
```
