---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0324-organization-member-controls-fail-closed-behind-a-ui-role-gate.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2ad08b93b032e5d77083391a708a1176a53a6142f3e81fdc170eba0091168548
---

# Frontend ADR-0324: Organization member controls fail closed behind a UI role gate

## Context

The backend member mutation routes currently authenticate the caller but do not enforce the caller role. The console therefore owns the only role gate for invitations, role changes, and removals.

## Decision

Only owner or admin roles render mutation controls; other members receive a read-only table. Owners are locked against role change and removal, users cannot remove themselves, role changes confirm before mutating, and destructive removals use danger styling plus confirmation. Locked rows omit inoperative buttons and explain the lock through the badge title.

## Consequences

The UI gate is a necessary security and UX constraint rather than a temporary excuse, must fail closed while role data is unavailable, and should retain its semantics after backend enforcement lands. Backend errors continue to flow through the member error taxonomy.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/OrgMembers.tsx:28`, `src/pages/OrgMembers.tsx:35`, `src/pages/OrgMembers.tsx:63`, `src/pages/OrgMembers.tsx:68`, `src/pages/OrgMembers.tsx:69`, `src/pages/OrgMembers.tsx:165`, `src/pages/OrgMembers.tsx:179`, `src/pages/OrgMembers.tsx:207`

```text
// Role badge palette — existing Badge variants only (no new state colors).
/**
 * 组织成员（/members）— 列表 / 邀请 / 改角色 / 移除。
 * 已知后端缺口（框架代码，勿在前端修）：成员变更路由只挂 requireUser，
 * 不校验调用者角色。因此本页在 UI 层自行把关 —— 邀请表单、角色下拉、移除按钮
 * 仅在 myRole ∈ {owner, admin} 时渲染；普通成员看到只读表格。后端补上角色
 * 校验后此门禁语义不变（后端 409/404 仍按 members.errors.* 透出）。
 */
// UI-level role gate — see file comment (backend does not enforce the caller's role yet).
// 空成员列表自动展开邀请面板，给出明显入口（canonical 列表为主区）
// 空列表自动展开：按 React 的「来源变化时调整状态」写法在渲染期调整，同一次提交即展开（用户仍可手动收起）。
/**
   * UI 层安全闸（后端暂不校验调用者角色，见文件头注释）：
   * - 所有者行完全锁定 — 角色不可改、不可移除（含最后一位所有者自保）。
   * - 自己不能移除自己 — 非所有者自移除同样挡住。
   */
/** 角色值只出现一次：可编辑行渲染行内 select，锁定/只读行渲染 badge。
   *  改角色是权限动作 — select 变更不直接 mutate，先开 ConfirmDialog。 */
/** 移除是破坏性操作 — 危险样式 + ConfirmDialog 二次确认。被闸门拦下的行
   *  （owner 锁定 / 自己）干脆不渲染按钮：禁用按钮仍会被读成"可点但没反应"
   *  （dogfood #7），锁定原因保留在角色徽标的 title 上。 */
```
