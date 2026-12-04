---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0381-landing-use-case-rotation-is-deterministic-and-accessible.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c325c07f8318b5339673da370f540664fcd47cee2a5fe8577cc8e67748db2a93
---

# Frontend ADR-0381: Landing use-case rotation is deterministic and accessible

## Context

UseCaseDirectory rotates examples on the landing page with autoplay, hover, focus, and reduced-motion behavior.

## Decision

Use a nine-second interval only for the first visible directory instance, pause on pointer or keyboard interaction, respect reduced motion, and restore autoplay only after the reason for pausing ends. Keep the first tabbable item from forcing a second duplicate timer.

## Consequences

The story remains understandable without animation, assistive and keyboard users are not surprised, and hidden directories do not consume timers.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/UseCaseDirectory.tsx:9`, `src/pages/landing/UseCaseDirectory.tsx:10`, `src/pages/landing/UseCaseDirectory.tsx:11`, `src/pages/landing/UseCaseDirectory.tsx:18`, `src/pages/landing/UseCaseDirectory.tsx:19`, `src/pages/landing/UseCaseDirectory.tsx:111`, `src/pages/landing/UseCaseDirectory.tsx:112`, `src/pages/landing/UseCaseDirectory.tsx:132`

```text
// 用例目录（块 02 的证明位）自动轮替周期 — 进度线动画 .landing-uc-progress（index.css）与此同周期。
// 9s：详情卡最长一条配方句 176 个汉字，中文默读约 5–7 字/秒，读完要 25–35s，9s 是
// 「读不完但能抓住主张」的折中（此前 5s 连主张都抓不住）。完全读完需要手动点击切换。
// 自动轮替：悬停/聚焦暂停、滚出视口停摆、鼠标点击即切并停掉本轮挂载的自动轮替（进度线同停）；
// prefers-reduced-motion 停用自动轮换与进度线，只留点击。ARIA tabs：roving tabindex + 方向键/Home/End 换项。
// 鼠标点击（detail>0）：置位 userPaused，本轮挂载内自动轮替与进度线一并停住，
// 并 blur 掉焦点（不留点击产生的 focus ring）；键盘激活（detail===0）不暂停、保留焦点
/* 激活项的轮替进度线 — key=active 重挂重启；悬停/聚焦/离屏/点击后与计时器同停 */
```
