# 02 — 语义设计 token 落地

**What to build:** 把 `DESIGN.md` 里已经写好的设计系统变成代码里可被消费的 token——在 Tailwind 配置与全局样式中新增语义色阶、圆角档位、阴影档位、字号档位。**只新增，不改动任何现有消费点**，因此本票据零视觉变化，构建通过即可验收。

**Why this matters:** 当前 994 处硬编码 `oklch(` 字面量与 277 处 Tailwind 默认色并存成两套色彩体系（暖灰 oklch vs 冷灰 zinc）；7 种圆角、3 种 H1 尺度、4 种错误样式全部靠手写。设计系统一直停留在 Markdown 里——`DESIGN.md` 中 90% 的规则都是对的，但从未变成 token、组件或可被强制的规则。这套 token 是 06–13 全部迁移票据的地基。

**Blocked by:** None — can start immediately.

**Status:** done

- [x] 语义色阶由现有全局 CSS 变量派生，命名与 `DESIGN.md` 的 Paper × Clay × Sage 体系一致，至少覆盖：ink / ink-muted / ink-subtle / line / line-strong / surface / surface-sunken / clay / sage
- [x] 圆角档位至少覆盖：控件、卡片、行、药丸；并在配置层提供覆盖默认圆角的机制（为 14 号票据的契约收紧预留）
- [x] 阴影档位至少覆盖：paper（卡片静置）、paper-lg（悬浮 / 主操作）、clay-glow（主按钮）
- [x] 字号档位覆盖 H1 / H2 / H3 / 正文 / 辅助文字 / 等宽，消除现有 3 种 H1 尺度并存
- [x] 新增后 `pnpm typecheck && pnpm build` 通过，且**视觉无任何变化**（旧形式仍然可用）
- [x] 更新 `AGENTS.md`：补一节设计约束（禁止裸圆角、禁止硬编码颜色、禁止 Tailwind 默认色），并修正现有文档中把颜色变量描述为 HSL 的错误——本项目用的是 OKLCH
