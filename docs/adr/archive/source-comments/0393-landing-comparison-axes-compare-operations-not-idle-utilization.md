---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0393-landing-comparison-axes-compare-operations-not-idle-utilization.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0e54fed62f4b8c392ed01f24a3aa76dbc13222088e51a729f71ec28e6cea5e8c
---

# Frontend ADR-0393: Landing comparison axes compare operations, not idle utilization

## Context

compare.tsx labels the public legacy-GPU comparison and explains its axes.

## Decision

Compare operational dimensions and workload outcomes; do not use idle utilization or unsupported machine-specific advantages as the axis.

## Consequences

The comparison supports the reserved-access value proposition without inventing benchmark data.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/compare.tsx:3`, `src/pages/landing/compare.tsx:5`, `src/pages/landing/compare.tsx:7`, `src/pages/landing/compare.tsx:8`, `src/pages/landing/compare.tsx:9`, `src/pages/landing/compare.tsx:10`, `src/pages/landing/compare.tsx:11`, `src/pages/landing/compare.tsx:12`, `src/pages/landing/compare.tsx:13`

```text
// 从三行降到一行：数据边界那一行不迁移（主张归块 01 的三段边界，对照位再复述一遍
// 伪比较；它那格标 ✓「无闲置、免运维」与紧邻的倍数并排，连读即违规。
// **这一行为什么不再拿闲置当轴（2026-10-18）**：块 04 的包天/包周/包月/包季是预付一价，
// 期内常驻保温（`keepWarm`，openapi ADR-0041），租户侧不存在「端点空闲归零」——
// 唯一会缩容到零的 metered 路径是 operator-only。所以闲置那笔设备钱在两列都是同一笔
// 不可压缩的支出，我们那格的包价还高于读者自己那套的月成本。拿它当对比轴等于宣布
// 「我们赢了」，而实际差额几乎全在运维人力（算账盒的 `opsShare` 就是这个数）。轴因此
// 换成运维与全含价。「闲置那天也在价里」必须留在 ours 那格（docs/landing-copy.md §2.5
// 第一条）——它现在是全含价的组成部分，不是这一行的卖点。
```
