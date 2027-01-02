---
doc-type: runbook
status: living
owner: demo/
---

# demo/ — 产品演示视频管线

全自动“录屏 → Remotion 后制 → 双语 mp4”管线。Remotion 在本仓库仅用于加工真实录屏；UI 动效全部是 CSS/DOM 实现，禁止在此重建假 UI。

```bash
pnpm --dir demo run demo:render   # spawn dev(VITE_MOCK) → Playwright 录屏 → Remotion 渲染
pnpm --dir demo run record        # 只录屏（产出 demo/out/）
pnpm --dir demo run render        # 只后制（复用已有录屏），可加 --crf 18
node demo/scripts/check-modal.mjs # Landing 视频弹层冒烟测试
```

产出提交到 `public/media/demo.zh.mp4`、`public/media/demo.en.mp4`；中间产物在 gitignored 的 `demo/out/` 与 `demo/public/recording.mp4`。

## 非显式边界与红线

- **隔离 workspace**：`remotion`、`playwright`、`ffmpeg-static` 仅允许安装在 `demo/` 下；`demo/pnpm-workspace.yaml` 使其脱离主应用 workspace。**禁止把任何 remotion 包引入主应用**（内嵌 Player 会触发 Automators 授权）。
- **合成器持续出帧**：录屏时注入不可见的持续 CSS 动画以逼合成器持续产帧，否则 screencast 在静默段会被压缩导致字幕失对齐。
- **双语渲染隔离**：`demo/scripts/render.mjs` 必须每种语言各自 `selectComposition`，因为 composition 对象会固化 resolved props（共享会导致 `en` 渲染出 `zh` 字幕）。
- **登录注入**：控制台只有手机 OTP 登录，但录屏脚本不走验证码，停在 `/login` 后直接调用 `mock/` 保留的 `POST /auth/login` 注入 `test@example.com` 会话。
- **`mock/` 只读**：录屏脚本仅调用 HTTP 接口，不修改 mock 行为。
