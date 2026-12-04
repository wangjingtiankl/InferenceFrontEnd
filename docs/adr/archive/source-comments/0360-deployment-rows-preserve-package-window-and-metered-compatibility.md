---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0360-deployment-rows-preserve-package-window-and-metered-compatibility.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a2e6dd3a8191a77a1756811896e5fe71eb6cc400fb7c4aa52dfbaded65900623
---

# Frontend ADR-0360: Deployment rows preserve package-window and metered compatibility

## Context

Prepaid reserved endpoints remain keepWarm during a package window, while metered rows no longer carry idle-timeout machine facts.

## Decision

Let the package window govern reserved rows and do not invent idle-timeout or machine details for metered rows.

## Consequences

Legacy and current billing modes remain displayable without exposing obsolete machine facts.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/DeploymentList.tsx:164`

```text
/* 预付端点 keepWarm，期内不缩容 —— 支配这行的是包期窗口。
                      按量行没有包期，也不再有空闲超时（#47：行里不再有机器事实）。 */
```
