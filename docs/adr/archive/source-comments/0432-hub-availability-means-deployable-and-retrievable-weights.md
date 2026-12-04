---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0432-hub-availability-means-deployable-and-retrievable-weights.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 17bbf190a218afd780576918a91925ce38a2c13d37509f6f0ad7d1afda08495e
---

# Frontend ADR-0432: Hub availability means deployable and retrievable weights

## Context

VersionsCard maps hub weight states and retrieval eligibility.

## Decision

Treat hub weights as deployable and retrievable when available; there is no pin intermediate state. Retrieval filtering must retain adapter bytes.

## Consequences

Available models can be acted on immediately and adapter artifacts are not accidentally hidden.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/model-detail/VersionsCard.tsx:133`, `src/pages/model-detail/VersionsCard.tsx:142`

```text
// ADR-0051：hub 权重常驻 hub、可直接部署 —— 没有 Pin 中间态，available 即能部署也能取字节。
/* 取回出口（gh #198）：available 行既能部署也能取字节 —— 可点条件即
                「manifest 里有我们托管的字节」（hub 行的元数据/适配器字节在库里，
                权重走 hub 直读，所以不按任何自托管标记再筛一遍，那样会把适配器漏掉）。 */
```
