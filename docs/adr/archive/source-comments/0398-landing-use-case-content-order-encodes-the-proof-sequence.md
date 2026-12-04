---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0398-landing-use-case-content-order-encodes-the-proof-sequence.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 74b05397fc4dfff17182a73141c41faed7bbbaa947cdb8b59a5ee2e0621c72d7
---

# Frontend ADR-0398: Landing use-case content order encodes the proof sequence

## Context

content.ts defines the landing use-case cards and their display order.

## Decision

Keep concrete workflows before abstract platform claims and preserve the intentional card ordering that moves from user problem to operational proof.

## Consequences

Readers encounter relevant use cases before broad capability language.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/content.ts:2`, `src/pages/landing/content.ts:3`, `src/pages/landing/content.ts:4`, `src/pages/landing/content.ts:5`, `src/pages/landing/content.ts:6`, `src/pages/landing/content.ts:7`, `src/pages/landing/content.ts:8`

```text
// 六条同构卡改为左目录/右详情自动轮替（UseCaseDirectory.tsx）。数组序即目录序：
// 交付那条打头（渠道序 C/C′ → B → A2，docs/landing-copy.md §4）。
// 运营替换点：新增/删改用例前先核对产品既有流程（导入/数据集/SFT/评测/部署/
// 版本），做得到才写；能力属他段（权重可带走/报告即验收）只作脚注回声，不展开
// —— 主张 ≤2 次规则见 docs/landing-copy.md。每条另配「示例输入 → 示例输出」
// （uc*In/uc*Out），只演示行为口径，不带任何指标数字。
// 卡号与图号水印早已收敛掉，所以这里换位不需要动两份 locale 的 key 编号。
```
