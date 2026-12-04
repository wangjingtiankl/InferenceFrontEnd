---
doc-type: runbook
status: living
owner: demo/
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
watch-paths:
  - demo/scripts/**
  - demo/src/**
  - demo/package.json
  - scripts/check-modal.mjs
---

# demo/ — 产品演示视频管线

全自动"录屏 → Remotion 后制 → 双语 mp4"管线。**Remotion 在本仓库的唯一使用场景**：加工真实录屏；hero 等 UI 动效全部是 CSS/DOM 实现，不在此重建。

```bash
pnpm --dir demo run demo:render   # 一条命令重出全片：spawn dev(VITE_MOCK) → Playwright 录屏 → Remotion 渲染
pnpm --dir demo run record        # 只录屏（demo/out/recording.webm + timeline.json + meta.json）
pnpm --dir demo run render        # 只后制（复用已有录屏），可加 --crf 18
node scripts/check-modal.mjs      # Landing 视频弹层冒烟测试（自起 :5174 dev server）
```

产出（提交进主仓库）：`../public/media/demo.zh.mp4`、`demo.en.mp4`（1080p/30fps，crf 21，各 ~3.4MB）。
中间产物（gitignored）：`out/`（原始 webm、timeline、review 截图）、`public/recording.mp4`。

## 三段结构

1. `scripts/record.mjs` — 杀掉本仓库遗留的 :5173 dev server → spawn `pnpm dev`（VITE_MOCK=true，strictPort）→ 轮询 `/ready` → Playwright chromium（viewport 1920×1080 **1:1**、`colorScheme: 'dark'`、locale 钉 zh）按 7 步故事线操作并逐步打时间戳。t0 = context 创建时刻，先空转 1s 再导航，所以 `视频时间 ≈ wall clock - 0`；注入了一个不可见的持续 CSS 动画逼合成器持续产帧（screencast 只在重绘时出帧，否则静默段会被压缩、字幕失对齐）。
2. `demo/src/` — Remotion 组合（入口 `demo/src/index.ts` → `registerRoot`；`Root.tsx` 定义 `ProductDemo`，zod schema 校验 props）。`ProductDemo` = 2s 片头卡 + footage（`staticFile` + `OffthreadVideo`，每步按 `focusRect` 做 ≤10% 的轻量 push-in）+ 底部字幕条（黑底/等宽/#6366F1 点缀）+ 2.5s 片尾 CTA。禁止在此重建假 UI。
3. `scripts/render.mjs` — ffmpeg 裁掉片头 600ms 空白并转 CFR-30 h264 中间件（webm 的 duration 头不可靠，转码后实测时长传给 `calculateMetadata`）→ `bundle()` 一次 → **每种语言各自 `selectComposition`**（composition 对象会烤住 resolved props，共享会让 en 渲染出 zh 字幕）→ `renderMedia` ×2 → 拷贝到 `../public/media/`。

## 时间线对齐

`timeline.json` 的 `startMs/endMs` 以 t0（context 创建）为原点，与 `meta.json` 同目录。Remotion 侧：片头固定 2s，footage 起点 = 裁掉的 600ms，所以 `成片时刻 = 2 + (startMs - 600)/1000`。改故事线时同步 `TITLES`（zh/en 字幕）。

## 边界与红线

- 依赖（remotion/playwright/ffmpeg-static）只在本目录的 `package.json` / `pnpm-lock.yaml`；`demo/pnpm-workspace.yaml` 的 `packages: ['.']` + `allowBuilds` 让它脱离主应用 workspace 并放行 ffmpeg 下载脚本。**不要把任何 remotion 包引入主应用**（内嵌 Player 会触发 Automators 授权）。
- `mock/` 只读：录屏脚本只调用它的 HTTP 接口，不改行为。
- 登录说明：控制台现在只有手机验证码登录（邮箱/密码表单已于 2026-10-22 删除；种子账号带已验证手机号 `13900139000`，手机 OTP 能进种子 org）。录屏脚本不敲验证码：停在 /login 画面后用 mock 仍存活的 `POST /auth/login` 注入 test@example.com 会话再进控制台。
- Playground 终端固定深底浅字（浅色主题下的对比度问题已修）——录屏仍钉 `colorScheme: 'dark'` 保持全片深色观感一致。
