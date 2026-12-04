---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0428-adapter-versions-inherit-base-detection-facts-with-provenance.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c9848827b0431a03c28749c78ba5e3f92241bcfae0aad2a50fbd2668b88da6f0
---

# Frontend ADR-0428: Adapter versions inherit base detection facts with provenance

## Context

AdapterUploadCard and VersionsCard expose adapter lineage and model-detection metadata.

## Decision

Create adapters against a base version and copy its detection facts; label inherited facts beside the adapter instead of presenting them as independent adapter detection.

## Consequences

Parameter and architecture facts remain trustworthy, and adapter bytes never replace base-model evidence.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/model-detail/AdapterUploadCard.tsx:86`, `src/pages/model-detail/AdapterUploadCard.tsx:87`, `src/pages/model-detail/AdapterUploadCard.tsx:88`

```text
// ADR-0045 adapter path: fine_tune + parentVersionId — the backend copies
// the parent's detectionResult and lands the version `available` under
// this model row (adapter manifests cannot run detection).
```

### `src/pages/model-detail/VersionsCard.test.tsx:1`, `src/pages/model-detail/VersionsCard.test.tsx:2`, `src/pages/model-detail/VersionsCard.test.tsx:4`, `src/pages/model-detail/VersionsCard.test.tsx:5`, `src/pages/model-detail/VersionsCard.test.tsx:6`, `src/pages/model-detail/VersionsCard.test.tsx:7`, `src/pages/model-detail/VersionsCard.test.tsx:8`, `src/pages/model-detail/VersionsCard.test.tsx:10`, `src/pages/model-detail/VersionsCard.test.tsx:11`

```text
// 版本表里的**事实来源**标注（gh #65，2026-10-25 决定：adapter 继承 base 的事实，
// 来源要标在事实旁边）。
// 事故形态：适配器版本的 `detectionResult` 是**基础版本的**—— 后端两条路都复制 base 的
// 那一份（手动上传 `createVersionFromBlobs`、训练派生 `detectTrainedOutput`），所以
// 「识别为 llama · 24 GB」讲的是 base 权重的形状，不是适配器的。适配器自己只有一份
// 增量权重，没有形状可言。控制台若只在 lineage 列写「适配器」，读者读到的仍然是
// 「这是这个适配器的事实」—— 事实旁边必须写明它是谁的。
// 这条守卫钉两件事：适配器行标出「继承自基础版本 #N」，基础版本自己的事实不标
// （没有歧义，标了只是噪音）。
```

### `src/pages/model-detail/VersionsCard.tsx:100`, `src/pages/model-detail/VersionsCard.tsx:101`, `src/pages/model-detail/VersionsCard.tsx:254`

```text
// ADR-0045 lineage badge — fine_tune rows are BYO adapters mounted on a
// base version (tooltip names the parent), everything else is base weights.
/**
 * 事实的来源标注 —— 适配器版本的那一格事实**说的是基础版本的形状**，不是它自己的。
 *
 * 后端两条路都复制 base 的 `detectionResult`（手动上传的 `createVersionFromBlobs`、
 * 训练派生的 `detectTrainedOutput`），所以「继承」是事实而不是推断；来源必须标在事实
 * 旁边 —— 只在 lineage 列写「适配器」不够：那一列讲的是这个版本的来路，读者读到的
 * 却是「识别为 llama · 24 GB」这样的数，会当成适配器自己的。基础版本自己的事实没有
 * 歧义，不标（噪音）。
 */
```
