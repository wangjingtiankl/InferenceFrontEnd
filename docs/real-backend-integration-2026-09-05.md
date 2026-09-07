---
doc-type: integration-log
status: archived — point-in-time record (2026-09-05); load-bearing env facts lifted into AGENTS.md "Real backend" note
paths-scope: backend
---

# 联调记录 — 控制台 × 真实后端（VITE_MOCK=false）

- 日期：2026-09-05
- 前端：F:\InferenceFrontEnd（master，motion WIP 未动，联调相关文件另行修改）
- 后端：F:\InferenceAndTrain（localhost:3000，`pnpm dev`）
- 环境：PostgreSQL `saaskit-pg`（宿主端口 **5434**，`DATABASE_URL=postgres://saaskit:saaskit@localhost:5434/saaskit`）；MinIO `saaskit-minio`（:9000，bucket `saaskit-blobs`，AK/SK=saaskit/saaskit123）作为真实 S3 语义存储；GPU/运行时无凭证 → composition mock 兜底（GPU 拉起 ~9s 可到 ready，/v1 由 http-behavior fake runtime 提供真实 SSE）。
- openapi：后端 `docs/openapi.yaml` hash `fbce3e7e`；前端 `pnpm sync:openapi && pnpm gen:types` 已同步；`pnpm sync:openapi:check` 干净。

## 一、环境备注（重要）

1. **saaskit-pg 在宿主 5434**（5432 被 tokenmart-postgres 占用）。后端 `.env` 写的 5432 连的不是 saaskit 库 —— 用 `DATABASE_URL=...5434... pnpm dev` 覆盖启动。
2. **session Cookie 带 `Secure`**（@saaskit/module-auth 硬编码，无开关）。浏览器对 `http://localhost` 视为可信来源，**Secure cookie 可正常设置/回传**，控制台登录/会话在 localhost 下可用；但 curl/脚本需手工带 `Cookie: session=...`。
3. **mock 存储的预签名 URL 是死的**（`mock-bucket.s3.mock-region.amazonaws.com`，PUT 永远失败）。真实上传流程需要真存储 —— 本次起 MinIO 并以 `STORAGE_S3_*` 启动后端（.env.example 本来就推荐这个姿势）。
4. **不要在跑 `pnpm dev` 的同时跑全量 `pnpm test`**：dev server 的 lifecycle tick 与测试共用一个库，会把测试造出来、停在 `creating/provisioning` 的部署按"provisioning budget exhausted"打成 failed，导致 deployment-restart-recovery / product-smoke / api-gateway e2e 假失败（本次实测 10 个假失败，停掉 dev server 后复测全绿）。

## 二、契约偏差与修复（逐条，含归属）

| # | 页面/流程 | 偏差（真实后端行为 vs 前端原实现/mock 行为） | 证据 | 修复 | 归属 |
|---|---|---|---|---|---|
| 1 | openapi | 后端 openapi.yaml 缺 `POST /sizing/serverless-estimate`、`POST /deployments/serverless`（63ae31c 加路由时没更新文档；"Drift = bug"） | grep serverless 无命中 | 后端 docs/openapi.yaml 补两条 path + `SloInput`/`ServerlessEstimate` schema；前端重新 sync+gen:types | 后端（文档补齐，不改行为） |
| 2 | 模型上传 | 前端 `init-upload` 发 `{sha256,sizeBytes,contentType}`，后端 schema 是 `{blobKey}` → 400 core.INVALID_ARGUMENT | service.ts:67（blobKey 必填）实测 400 | ModelDetail/Models 改发 `{blobKey: sha256}` | 前端 |
| 3 | 模型上传 | 前端 `complete` 发 `{sha256,originalPath}`，后端要求 `{sha256,size,originalPath}` → 400 | service.ts:73 | 补 `size` | 前端 |
| 4 | 模型上传 | **没有可用的建 manifest 通道**：`createManifest` 只有 service 层（registerDerivedVersion 内部用），HTTP 无路由；前端伪造 manifestUri 建版本 → 检测读不到 manifest → 版本永远卡 `validating` | 实测：版本 `01M1S4GSD…` 卡 validating；"the mock's presigned URL is inert, staging writes provider-side directly"（acceptance-staging-harness.ts:204） | 后端新增直传路径：`POST /models/:modelId/versions` 接受 `blobs: BlobRef[]`，服务端 `createVersionFromBlobs()` 铸一个 id 同时绑定 manifest key 和版本行 id（沿用 registerDerivedVersion 的不变量），随后走原有同步检测 → available；前端上传后按 `blobs` 建版本 | 后端（补齐文档 §7.1 的流程缺口，加法）+ 前端（改调用） |
| 5 | 模型详情 | `GET /models/:modelId/versions`（版本列表）真实后端不存在（404）；mock 自认 "the real backend has no list-versions route; the console calls it, so the mock fills the gap" | mock/handlers/registry.ts:101；实测 404 | 后端补 `GET /models/:modelId/versions`（?limit=，newest first，排除 soft-deleted；先 getModel → 跨 org 404）；新增测试 `test/model-registry-upload-flow.test.ts`（2 用例）| 后端（补缺口） |
| 6 | 部署向导 | 前端 `POST /sizing/plan` 发 `{modelId,versionId}`，后端要求 `{detection, gpuCatalog}` → 400 | sizingRequestSchema（service.ts:404）实测 400 | Deployments.tsx：先取版本 detectionResult + GET /gpu/catalog（取 `data.catalog`），再传 `{detection, gpuCatalog}`；手动改 GPU 走 `POST /sizing/validate-override` | 前端 |
| 7 | 部署向导 | 前端 `POST /deployments` 发 `{gpuType,gpuCount,...}`，后端要求完整 `plan`（vramBreakdown/runtimeConfig 必填）→ 400 | createDeploymentSchema 实测 400 | 用 sizing plan 原文转发（契约 §7.2 "plan is opaque — forward verbatim"）| 前端 |
| 8 | 部署向导 | **POST /deployments 只建行（creating），bringUp 是显式的**：需要 `PATCH /deployments/:deploymentId {action:'start'}` 才会 provisioning→loading→ready（product-smoke:1014 "PATCH action:start drives the production bring-up path"）。mock 自动推进状态机 → 前端从没调过 start | 实测：不 PATCH 卡 creating 80s+；PATCH 后 ready | Deployments.tsx / ServerlessEstimatePanel：create 后立即 PATCH start 再轮询 | 前端（契约文档 §7.2 "bringUp starts immediately" 措辞与实际不符，已按后端实现为准） |
| 9 | GPU 目录 | `GET /gpu/catalog` 真实形状是 `{catalog:{specs,offerings},pricing}`；前端按 `GpuType[]` 数组消费 → 页面 GPU 列表全空（静默） | 实测 response；Deployments.tsx:101 原 `apiFetch<GpuType[]>` | transport.ts 新增 `peelGpuCatalog()`（specs 合并 offerings 首价 → `{id,name,vramMb,pricePerSecondCny}`）；Deployments/Training/Billing/GpuSelectCards 统一接上 | 前端 |
| 9b | 部署向导 | `gpuTypeCatalogSchema` 要求 `lastRefreshedAt`：向导若只回传 `{specs,offerings}` 会 400（浏览器联调阶段抓包发现） | 页面 fetch 捕获 `path:["gpuCatalog","lastRefreshedAt"] Required` | `gpuCatalogObjectOf` 改为整对象透传（不拆字段） | 前端 |
| 9c | 部署向导 | plan 响应 `{success,data:{plan:{…}}}`：通用 peeler 解不开 `plan`（无 id/name 键）→ 向导显示 `undefined×undefined` | 浏览器实测 | handlePlan 显式解包 `.plan` | 前端 |
| 10 | 账单 | `GET /billing/*/usage` 的日期参数真实为 `startDate`/`endDate`（metering 要求 preset 或成对区间）；契约 §8 写的 `from=&to=` 不存在 | inference-billing/module.ts:224；实测 | Billing/Dashboard/Observability 页面原本已用 startDate/endDate ✓；**契约文档 §8 需改为 startDate/endDate**（本次未改文档，见 TODO）| 文档（无代码改动） |
| 11 | 训练/量化 | `POST /datasets` 的 `schema.fields` 是 **Record<string,string>**（对象）不是数组；量化 options/pre-quantize/select、训练 submit/cancel/resume 与前端一致 | 实测 400→修正后 200 | 无（前端本来就按对象发）| 无 |
| 12 | Playground | 网关 SSE/非流式（Bearer `sk_…`，model=部署名）真实后端可用；503 cold_start/429 Retry-After 语义保留。**dev 下 /v1 需要活的 runtime endpoint**：composition 默认 mock 从 `mock:8080`（死地址）改为 `behavior:'http'` 的 fake runtime（每个 load 起本地端点）→ Playground 端到端可跑 | 实测 SSE `data:{chunk}` + [DONE]；UPSTREAM_ERROR→修复后 200 | 后端 composition.ts 默认换 http-behavior fake runtime；composition-serving-adapter.test.ts 的 loadId pin 同步更新 | 后端（dev 默认，不改 wire 契约） |
| 13 | 认证 | `GET /auth/session` 不存在（404），真实路由是 `GET /auth/me`；契约 §2.1 写的是 /auth/session | 实测 404/200 | 前端 store 本来就是 `/auth/me` 优先 `/auth/session` 兜底 ✓；契约文档待改（无代码改动）| 文档 |
| 14 | org | `POST /orgs` 需要 `slug`；前端 org store 创建时 slugify ✓ | 实测 | 无 | 无 |

## 三、页面验收（VITE_MOCK=false，逐页）

| 页面 | 结果 | 备注 |
|---|---|---|
| Landing/Login/Register | ✅ 浏览器实测 | 真后端 201/200 + Secure-cookie 登录（localhost 可信来源）；登录后跳 /dashboard；错误码 `auth.INVALID_CREDENTIALS` 正常冒泡 |
| Dashboard | ✅ 浏览器实测 | /ready、/deployments、/datasets、/training/jobs、/billing/inference/usage（startDate/endDate）全通；真实组织/1 数据集/1 训练/2 部署 |
| Models | ✅ 浏览器实测 | 列表/建模型（POST /models）✓ |
| ModelDetail | ✅ 浏览器实测 | 版本列表（新路由 #2 可用 + #1 校验中）、多文件上传 UI（presigned PUT → MinIO 200 → complete → blobs 建版本 → 同步检测 available，HTTP 链路验证；浏览器文件选择器受无头浏览器限制）、detection 展示（qwen/high/1000MB/Qwen2ForCausalLM·通过1）、**ServerlessEstimatePanel** |
| Deployments | ✅ 浏览器实测（向导全流程） | GPU 卡片有数据（peelGpuCatalog 修复生效）；plan（detection+catalog）→ create（plan 原文）→ PATCH start → 状态轮询 `creating→provisioning→loading→ready`；向导部署的 `wizard-e2e` 已 ready |
| DeploymentDetail | ✅ 浏览器实测 | 状态轮询、endpointUrl 展示 |
| 冷启动唤醒（HTTP 链路） | ✅ | `scaled_to_zero` 上调用 /v1 → **503 + Retry-After: 30 + api-gateway.COLD_START_IN_PROGRESS**（OpenAI 兼容 `overloaded_error`）；部署自动 `cold_starting→loading→ready`（约 10s），随后 200 + usage 计量。前端 Playground 的 503/429 重试循环由 mock/gateway.test.ts 钉住 |
| ServerlessEstimatePanel | ✅ 浏览器实测 | 选版本 #2 → 刷新估价（TPS 3000 / standard / ¥0.78/MTok / 已就绪徽标）→ 一键部署 → PATCH start → 面板内状态徽标轮询到 **已就绪**，`serverless-…` A10G ready + 查看部署链接；旧部署自动 ready→idle→scaling_down→scaled_to_zero（9 态全走通） |
| Playground | ✅ 浏览器实测 | 部署列表只显示就绪项；粘贴 `sk_…` → 选 wizard-e2e → 流式：首字 30ms / 共 45ms，SSE chunk 原文进流式记录；密钥管理走 /api-keys |
| Datasets | ✅ 浏览器实测 | fe-e2e-sft jsonl·100 行；fields 为对象 |
| Training/TrainingDetail | ✅ 浏览器实测 | job 列表实时轮询；详情页完整（base ids/sft/A10G×1/resume 0/3）；提交→queued→provisioning→running（mock adapter 真时钟）；cancel/resume 路由存在 |
| Quantization | ✅ 浏览器实测 | 选择模型/版本流程正常，options（awq/gptq/bitsandbytes_4bit）已验证 |
| Billing | ✅ 浏览器实测 | 日期区间查询（startDate/endDate）无错误；inference/training/storage 三卡 + 日概览 |
| ApiKeys | ✅ 浏览器实测 | 列表显示既有密钥（sk-… 前缀脱敏）、创建（一次性明文）/吊销路由 ✓ |
| Observability | ✅ 浏览器实测 | 健康探测 30s、用量趋势、按状态看部署（3 scaled_to_zero / 1 ready — 真实数据）|

## 四、Gates

| 仓库 | 命令 | 结果 |
|---|---|---|
| 前端 | `pnpm typecheck` | ✅ |
| 前端 | `npx vitest run` | ✅ 104 passed（含 3 个新 peelGpuCatalog 用例）|
| 前端 | `pnpm build`（含 prebuild check:tokens）| ✅ PASS |
| 前端 | `pnpm sync:openapi:check` | ✅ fbce3e7e |
| 后端 | `pnpm typecheck` | ✅ |
| 后端 | `pnpm test`（DATABASE_URL=5434，dev server 停止时跑）| ✅ **50 files / 759 tests passed, exit 0**（含新增 `test/model-registry-upload-flow.test.ts` 2 用例；composition-serving-adapter 的 dev 默认 pin 已随 http fake runtime 更新）|

## 五、遗留 / 建议

1. 契约文档两处措辞过时：§7.2 "bringUp starts immediately"、§8 `from=&to=`、§2.1 `/auth/session` —— 建议下一版 frontend-contract.md 更新（本次未动文档）。
2. `models/{org}/{model}/versions/{id}/manifest.json` 的 key 布局建议不要写进前端知识（本次修复正好把"前端伪造 manifestUri"的口子收掉了）。
3. mock 上传路径（VITE_MOCK=true）不受本次改动影响：mock 的 handlers 未改，前端发 `{blobKey}` 在 mock 上同样可用（mock 按 sha256 兜底）——contract.test.ts 全绿佐证。
4. 后端 WIP（orchestrator/training-dispatch/llama_factory 等）未提交改动与本任务无关，未触碰。
