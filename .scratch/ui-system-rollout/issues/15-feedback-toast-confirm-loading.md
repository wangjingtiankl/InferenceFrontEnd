# 15 — 操作反馈：轻量提示、危险操作确认、按钮进行中态

**What to build:** 统一三类操作反馈——轻量提示（toast）、危险操作二次确认、按钮自身的进行中状态。

**Why this matters:** 项目目前没有 toast、没有统一的确认弹窗，按钮也没有 loading 态。按钮禁用态仅靠降低不透明度实现，会让主色（clay）偏粉。危险操作（删除 API 密钥、停止部署）缺少二次确认；密钥只展示一次却没有任何"我已保存"的确认环节。

**Blocked by:** 14（契约收紧）

**Status:** done

- [x] 轻量提示组件：成功 / 失败 / 信息三类，自动消失，可堆叠，对读屏可播报，不遮挡关键操作区
- [x] 危险操作二次确认：明确说明后果，键盘可完成（Esc 取消、Enter 确认），关闭后焦点回到触发处
- [x] 按钮支持进行中状态（含防重复提交），且禁用态与进行中态不破坏主色呈现
- [x] 全部破坏性操作接入确认；全部写操作（创建 / 部署 / 提交训练 / 删除）接入进行中状态
- [x] 一次性密钥展示增加"我已保存"确认闭环，避免用户丢失密钥
- [x] 遵循减弱动效偏好
- [x] 守卫脚本通过

**Commit:** b73df72 feat(ui): unified feedback — toast, confirm, button loading, key saved-ack (15)
**Verification:** pnpm typecheck PASS, pnpm build PASS (1922 modules, largest 220kB), pnpm check:tokens 0/0/0/0 PASS
