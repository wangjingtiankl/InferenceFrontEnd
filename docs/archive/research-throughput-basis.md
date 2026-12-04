---
doc-type: archive
status: point-in-time
archived-from: docs/research/throughput-basis.md
last-verified: 2026-10-18
verified-against: 84e0ef0bfd5db105a5c9d225c92e4bf7dec3058d
agent-audience: context
---
# per-card 吞吐与显存实测数据盘点 — 能否支撑「TPS + 并发 + 上下文 → 卡数/带」

## 结论（一句话）

**内部实测：0 条。外部公开：12 张产品卡里只有 3 张（H100 / H20 / H800）有可直接使用的换算基准，A10G 与 A6000 是条件可用，A800 / L20 / 4090D / 4090-48G 没有任何可用数据。**
换算公式今天可以写，但必须显式带「外推/占位」标记，否则就是 ADR-0041 那个 ~3k tok/s 假设换了个地方继续用。

---

## 0. 为什么这条路径先卡住

需求输入（`slo.targetTps` / `slo.concurrency` / 上下文）在后端只被读了一处：`gpu-sizing/service.ts:1005-1039` 的 `computeServerlessEstimate`，而且方向是**从卡数算 TPS**，不是从 TPS 算卡数：

```ts
// src/modules/gpu-sizing/service.ts:1005-1011
const throughputPerGpu = resolved?.entry.throughputEstimate ?? 0
estimatedTps = Math.floor((throughputPerGpu * plan.gpuCount) / slo.concurrency)
// :1021-1026 同一常数再折成 元/百万token
const aggregateThroughput = throughputPerGpu * plan.gpuCount
```

`targetTps` 唯一的作用是在 `:1028-1032` 生成一条 warning，不参与任何选型或算卡决策。要做反向换算，先要有一个可信的 `throughputPerGpu(card, model, quant, ctx, concurrency)`；本文件盘点它现在能不能有。

---

## 1. 内部实测：管道齐全，数据为零

### 1.1 `tokensPerGpuSec` 的数据形状（可以复用，但不能立刻换算）

同名的东西有四个，别混：

| 形态 | 位置 | 是否落库 |
|---|---|---|
| DB 列 `tokens_per_gpu_sec` | `migrations/20261014_02_analytics_eval_throughput.sql`、`analytics/schema.ts:1046` | 表存在、写入器存在、**全仓 0 行** |
| fact 字段 `tokensPerGpuSec` | `analytics/service.ts:1054` | 经 `recordEvalThroughputSample`(`:2345-2377`) 落库 |
| 配置项 `tokensPerGpuSec` | `eval/config.ts:86`，**数组出厂即 `[]`**(`:231`) | 否 |
| 线上 stamp `throughput.tokensPerGpuSec` | `eval/service/schemas.ts:466` | 在 `eval_runs.quote` jsonb 里 |

**口径（重要，是它能当基准的关键）** —— `eval/service/legs.ts:819-820`：

```ts
tokensPerGpuSec:
  scoredWallSeconds > 0 ? tally.scoredTokens / scoredWallSeconds / legGpuCount : 0,
```

- 分子 `scoredTokens` **只含 completion（decode）token**，prefill 不计（`legs.ts:415-434`）
- 分母 `scoredWallSeconds` 是计费窗口（`ready` → 最后一个响应），不含开机/卸载
- 除以 `legGpuCount`，所以**单位恒为 decode token/s/卡**
- `tokenSource='estimated'` 的行**永远不能用于标定**（`analytics/eval-throughput-window.ts:20-24`）

这个口径和 TensorRT-LLM 的 `output tokens/sec/GPU` **是同一个量纲**，可以直接换算。

**查表键是 5 元组精确匹配**（`eval/service/tiers.ts:70-77`）：

```
gpuType × gpuCount × paramRange × maxOutputTokens × concurrency
```

**没有 `contextLength` 这一维** —— `src/modules/eval/` 全目录 grep `contextLength` 无命中。上下文长度不在评测吞吐的键里，显存也不在（显存只在选型表里）。这是换算「上下文 → 卡数」时最硬的一道结构性缺口。

### 1.2 覆盖率：全部为空

`eval.throughputTiers` 与 `eval.resolutionTiers` 出厂都是 `[]`，且这是**被测试钉死的结构拒绝**，不是待办（`test/eval-throughput-source.test.ts`）。

全仓 `tokensPerGpuSec` 字面量**只有测试夹具**：

- `test/eval-quote.test.ts:65,90-100` — `TOKENS_PER_GPU_SEC = 100`，注释自陈「取整数值，方便手算」
- `test/eval-throughput-source.test.ts:124,163,245` — `24`，`source: 'analytics window 2026-10-13'`（这个窗口并不存在）
- `test/eval-throughput-window.test.ts:108-127` — `seedSlice()` 造 `scoredTokens: rate, scoredWallSeconds: 1` 的合成行

卡型 × 模型 × 上下文的实测覆盖：**全表 NONE**。迁移文件自己写明了原因（`migrations/20261014_02_analytics_eval_throughput.sql:5-8`）：*"The platform has never measured that number."*

平台自己的文档同证（`docs/product.md:798` §O5 第 3 条）：

> **Per-card token throughput has never been measured — and every card-vs-API percentage in this document depends on it.**

并点名唯一锚点是 ADR-0041 的**设计假设**，不是测量（`docs/adr/0041-...:31`）：`~3k tok/s per card` @ ¥1.65/h → `≈¥0.15/1M tokens`。

### 1.3 `SizingEntry.throughputEstimate`：接口现成，但**永远是手写**

定义在 `gpu-sizing/service.ts:86-87`，键是 `{ family, paramRange }` —— **不带 gpuType，也不带上下文**，所以它本来就不是 per-card 量。

四条独立证据证明它从未被测量：

1. `gpu-sizing/mock.ts:6-9` 自陈：*"conservative dev defaults — production overrides the whole table"*
2. `migrations/20261014_02_analytics_eval_throughput.sql:6-8`：该表是*"a TRAINING throughput figure over conservative dev defaults"*
3. `docs/adr/0004-...:46`：*"These are rough and must be updated with real benchmark data."*
4. `test/eval-throughput-source.test.ts:10-13` 用源码扫描**禁止** eval 模块引用 `throughputEstimate`

现有值全在 `gpu-sizing/mock.ts`：llama 3-7B `800`、7-13B `500`、30-70B `120`、70B+ `60`；qwen 0-3B `3000`（`mock.ts:800`，和 ADR-0041 的 ~3k 高度接近，疑似从假设倒填）；非 LLM 九个 family 全 `0`。

⚠️ `training-billing/service.ts:905-906` 把这些手写常数取均值后标成 `confidence: 'empirical'` —— 全仓唯一一处把手写常量叫成实测的地方。若要复用换算，这条要改。

### 1.4 运行遥测：**今天查不到 per-card 历史吞吐**

NodeAgent（Go）**已经在采集**算吞吐需要的原料：

| 指标 | 来源 | 位置 |
|---|---|---|
| `nodeagent.vllm.prompt_tokens_total` | `vllm:prompt_tokens[_total]` | `telemetry/vllm.go:200` |
| `nodeagent.vllm.generation_tokens_total` | `vllm:generation_tokens[_total]` | `telemetry/vllm.go:202` |
| `nodeagent.vllm.ttft/itl/e2e_avg_seconds` | `_sum/_count` | `vllm.go:160-164` |
| `nodeagent.vllm.kv_cache_usage` | `kv_cache_usage_perc` | `vllm.go:145` |

管道**是活的**（不是脚手架）：`docs/provider-playbook.md:897` 记录了 2026-09-21 AutoDL RTX4090 实跑，`analytics_node_metrics` 落了 2276 行；`deploy/autodl/config.yaml:46-48` 上报 15 s/次；vLLM 的 `metricsProbe` 已配好（`serving-dispatch/vllm-args.ts:306`）。

但**查不出 per-card**，四个独立的阻塞点：

1. **没有卡型号。** `nvidia-smi` 只查 5 个字段，**没有 `name`/`uuid`**（`hardware/nvidia_linux.go:26`）；`DeviceMetrics` 无型号字段（`hardware/hardware.go:19-35`）；OTLP resource 只有 `service.name`/`gpu.node.id`/`service.version`（`telemetry/telemetry.go:373-379`）。唯一的 per-device 键 `device=<int>` 是 NVML 行号，**重启后不保证稳定**（`nvidia_linux.go:34-35`）。
2. **没有查询面。** analytics 模块**零路由**（`analytics/module.ts:10-12`："analytics is a write-only fact sink"）。全仓除写入器外无人读 `analytics_node_metrics` / `analytics_runtime_samples`，没有 HTTP、没有导出、没有聚合函数。
3. **算成了但没人用。** `RuntimeMetrics.TokensPerSecond`（`container/metricscol.go:186-195`）确实算了 Δtoken/Δt，写进 `analytics_runtime_samples.tokens_per_second` —— 一张**没有任何读者**的表。
4. **per-node ≠ per-card。** vLLM 的 `generation_tokens_total` 是整个容器的聚合，**无 `device` 标签**。要 per-card 只能除 `gpu_count`，那是平均值，不是测量。

保留期也封顶：`analytics_node_metrics` / `analytics_runtime_samples` **30 天**（`scripts/ops-retention.sh:56-57`），`analytics_inference_requests` 90 天。

**可用的 join 链已经通了**：`analytics_inference_requests.node_id` → `analytics_node_lifecycle.gpu_type/gpu_count`。而且 `analytics_inference_requests` 已带**预计算的 `decode_tps`**（`analytics/schema.ts:94`，由 `api-gateway/forward.ts:272-277` 从 `completion_tokens / ((e2e_ms - ttft_ms)/1000)` 算出）。也就是说：**per-request 解码速率已经在库里了，只是缺卡型号维度和一个查询面。**

### 1.5 没有任何基准/标定脚本

`package.json:6-17` 无 `bench`。`scripts/` 里最接近的几个都不测吞吐：`net-probe/` 测带宽、`suanli-tp2-boot.mts` 只测 vLLM TP2 能否启动（NCCL 是否干净）、`cost-census.ts` 测价格、`dogfood-report.sql` 汇总 token **量**而非速率。

**结论：内部没有一个函数能产出 per-card decode 吞吐。** 唯一的机制是跑真评测腿再读 fact 行。

---

## 2. 外部公开数据：按平台的 12 张产品卡对齐

平台的权威卡表是 `gpu-sizing/config.ts:100-115` 的 `DEFAULT_PRICING_TABLE.membership`（12 张可售卡 + 3 个别名）。**必须按这张表对齐** —— 按「主流卡」找数据会漏掉一半产品卡。

| 卡 | 归属 | 外部数据 | 可用于换算？ |
|---|---|---|---|
| H100-80GB | 80G-H | **TensorRT-LLM 官方表** | ✅ 首选 |
| H800-80GB | 80G | **lmdeploy/vLLM/SGLang 三引擎实测** | ✅ 首选 |
| H20 | 96G | **Qwen 官方表** | ✅ 首选（须换算口径） |
| A10G | 24G | TrueFoundry / arXiv 2511.16682 | ⚠️ 条件可用 |
| RTXA6000-48GB | 48G | Database Mart 单表 | ⚠️ 仅 ≤14B 短上下文 |
| A100-80GB | 80G | Azure / Silex / arXiv | ⚠️ 仅 8B 有官方表 |
| A800-80GB | 80G | **无** | ❌ |
| L20 | 48G | **无** | ❌ |
| RTX4090D | 24G | **无**（作为独立 SKU） | ❌ |
| RTX4090-48GB | 48G | 仅单流（concurrency=1） | ❌ 不可反推并发 |
| RTX4090 | 24G | Cloudrift | ⚠️ 第三方 |
| L40S | 48G | 仅 2 个孤立点 | ⚠️ 很弱 |

### 2.1 可直接使用的三个首选

**(1) NVIDIA TensorRT-LLM `perf-overview`（官方，最佳机器可读来源）**
`https://raw.githubusercontent.com/NVIDIA/TensorRT-LLM/main/docs/source/developer-guide/perf-overview.md`

单位就是 **output tokens/sec/GPU**（文档 `:63-69` 明写「input tokens are not included」），TP 度数和 ISL/OSL 逐格标注，H100 实测摘录：

| 模型 | 1000/1000 | 8192/1024 | 1024/8192 | 32768/1024 |
|---|---|---|---|---|
| GPT-OSS 20B FP8, **TP1** | 11,557 | 3,366 | 8,617 | 785 |
| GPT-OSS 120B FP8, DEP4 | 4,685 | 1,169 | — | 333 |
| Llama-3.3-70B FP8, **TP2** | 2,209 | 398 | — | — |
| Qwen3-235B-A22B FP8, DEP8 | 1,932 | — | 873 | — |

三个必须写进公式文档的告诫：

- **覆盖的卡只有** H100 SXM 80G / H200 / B200 / GB200 / RTX 6000 Pro Blackwell（`:32-38`）。**没有 A100、没有 L40S、没有 L20、没有 H20、没有 4090/5090、没有 A10G、没有 A800/H800** —— 实测 grep 确认全文 0 命中。
- **覆盖的模型只有** DeepSeek-R1-0528 / Qwen3-235B-A22B / Qwen3-30B-A3B / Llama-3.3-70B / Llama-4-Maverick / GPT-OSS-120B/20B（`:42-58`）。**没有 8B、没有 13-14B、没有 32B**（密集模型）。要 7-8B/13-14B 得另找源。
- 是**饱和离线吞吐**（`:22-24`「fed requests at a high rate / no delay」，max-load）。它回答「多少卡能打满」，不回答「N 个并发用户满足 SLO 要几张卡」。后者的换算必须除以一个 batching factor，而这个 factor 各卡不同。

**(2) `lvhan028/llm_benchmark` —— H800 的最佳来源**
`https://github.com/lvhan028/llm_benchmark`

同一 harness 下 4 个长度档（ShareGPT / 1k→1k / 2k→6k / 6k→2k），实测原始输出已核验（`lmdeploy/H800_v0.9.2.md`，LMDeploy v0.9.2 TurboMind，max-batch-size 1024，`request_rate=inf` 饱和）：

| 模型 (TP) | ShareGPT | 1k→1k | 2k→6k | 6k→2k |
|---|---|---|---|---|
| Qwen3-8B-FP8, TP1 | 14154.26 | 7002.02 | 2850.73 | 1879.20 |
| Qwen3-32B-FP8, TP1 | 4164.80 | 2014.68 | 760.04 | 484.89 |
| Qwen3-30B-A3B-FP8, TP1 | 14617.17 | 6809.20 | 2681.70 | 1848.76 |
| Qwen3-235B-A22B-FP8, TP4 | 6574.43 | 3501.48 | 1729.34 | 1168.66 |

⚠️ 该仓库 README `:79` 在 **A100 段落**下链的是 `lmdeploy/A800_v0.9.2.md` —— 该文件**实测 404**（main 与 master 分支均确认；同目录 `H800_v0.9.2.md` 与 `A100_v0.10.0.md` 均 200）。所以 **A800 没有任何数据**，是断链而非遗漏。

**(3) Qwen 官方 Speed Benchmark —— H20 与 8B/14B/32B 档**
`https://qwen.readthedocs.io/en/latest/getting_started/speed_benchmark.html`

H20-96GB，Qwen3 8B/14B/32B/30B-A3B/235B-A22B，BF16/FP8/AWQ-INT4，输入长度 1/6144/14336/30720/63488/129042，SGLang 0.4.6.post1。摘录（SGLang）：

| 模型 | ISL=1 | 6144 | 30720 | 129042 |
|---|---|---|---|---|
| Qwen3-8B BF16, 1卡 | 81.73 | 296.25 | 832.67 | 1173.32 |
| Qwen3-8B FP8, 1卡 | 150.25 | 516.64 | 1242.24 | 1393.21 |
| Qwen3-14B BF16, 1卡 | 47.10 | 174.85 | 525.80 | 826.15 |
| Qwen3-32B BF16, 1卡 | 20.72 | 77.82 | 240.75 | （1卡放不下，TP2 = 711.40） |

⚠️ **口径警告（页面 Notes 原文）**：`Speed = (tokens_prompt + tokens_generation) / time` —— **是混合的，不是输出 TPS**。且 `batch size = 1`。所以 ISL≥6144 的列**不能直接喂进 decode 侧公式**；ISL=1 那列才是纯解码单流速率。这是它最容易出错的地方。

### 2.2 A800/H800 能否继承 A100/H100 —— 实测否定了继承

`lvhan028` 仓库的价值正在于此：H800 与 A100 **同一 harness、同样 4 个长度档**。已核验 A100 侧（`lmdeploy/A100_v0.9.2.md`）并算比值：

| Qwen3-32B | ShareGPT | 1k→1k | 2k→6k | 6k→2k |
|---|---|---|---|---|
| 原始比 (H800 ÷ A100) | 1.83× | 1.24× | 0.80× | 0.86× |
| **每卡比**（A100 侧 TP2 ÷2） | 3.66× | 2.49× | **1.59×** | **1.72×** |

Qwen3-8B（两边都 TP1）：2.99× / 2.17× / 1.92× / 2.01×。

**三个事实同时成立，缺一不可：**

1. **比值随长度剧烈变化** —— 8B 稳定在 ~2×，32B 在长输出/长输入档掉到原始 0.80–0.86×。任何单一比例常数都会在某些负载上错 2 倍。
2. **精度不可比** —— H800 跑的是 **FP8**（`Qwen3-32B-FP8`），A100 跑的是 **BF16**（`Qwen3-32B`）。A100 物理上没有原生 FP8。
3. **TP 度数不同** —— 32B A100 用 TP2、H800 用 TP1；235B A100 用 TP8、H800 用 TP4。**必须每卡归一化**，否则会把 H100 级优势说大或说小。

**对 A800 的推论**：A800 就是 A100 硅片把 NVLink 从 600 砍到 400 GB/s，HBM 带宽（2039 GB/s SXM）与 FP16 张量吞吐不变。batch-1 decode 是 HBM 带宽瓶颈，所以**`TP1 A800 ≈ TP1 A100` 是物理上站得住的预期**；但没有任何实测，且多卡扩展在残 interconnect 上仍可能为正（houtini 实测 PCIe **x4** 链路上 TP1 34.4 → TP2 48.9，**+42.2%**），所以「砍了 NVLink ⇒ 按比例变慢」同样不安全。
**建议姿态**：A800 只在 TP1 decode 上继承 A100，且必须作为**显式标记的占位值**；**TP≥2 禁止继承**。

### 2.3 上下文的衰减曲线（谁给了曲线，谁只给单点）

| 来源 | 有曲线？ | 说明 |
|---|---|---|
| **TensorRT-LLM** | ✅ 完整 ISL/OSL 网格（1024→32768） | 官方，唯一可直接插值的 |
| **Qwen H20** | ✅ 6 点 | 但混合口径 + batch=1，读作「ISL=X 的请求完成率」 |
| **Azure（见下）** | ✅ 3 个 ISL 档，**prefill/decode 分列** | 官方（云厂商），最好的衰减修正因子 |
| Apolo | ✅ 4 点 | 但 `max_model_len` 是**预留 KV**不是实际消耗，与上者不可混用 |
| Runpod | ❌ | 固定 1 req/s，作者自陈非饱和，**不要用其 implied aggregate 列** |

**Azure 是 TRT-LLM 覆盖不到的卡上最好的上下文修正因子** —— 唯一把 prompt 和 generation TPS **分列在三个 ISL 档**的厂商来源（H100 / H200 / A100-80G / A100-40G，vLLM + Llama-3.1-8B FP16，已核验原文）：

| 卡 | 8B 生成 TPS @短 ISL | @8–12K ISL | **衰减** | @8–12K prompt TPS |
|---|---|---|---|---|
| H200 | 7,464 | 1,635 | **4.6×** | 337,301 |
| H100 | 6,067 | 1,291 | **4.7×** | 254,149 |
| A100-80 | 2,622 | 333 | **7.9×** | 64,526 |
| A100-40G | 2,459 | **39** | **63×** | 7,846 |

这张表说明了一件对选型很致命的事：**40 GB 卡在 ~8K 上下文处解码速率直接崩塌**（KV 装不下），80 GB/Hopper 只掉 4–8 倍。衰减是**强非线性且卡型相关**的，用一个全局系数去乘是错的。

### 2.4 明确缺口

**硬缺口（任何公开来源都无可用数字）**

1. **L20-48GB —— 全型号全上下文零数据。** 唯一跑过 L20 的学术工作 gLLM（arXiv 2505.14775）用了 4×L20-48GB 跑 Qwen2.5-14B/32B，但结果全在柱状图里；NVIDIA 无 L20 表；MLPerf 无 L20 条目；无云厂商发过 L20 的 token/s。
2. **A800-80GB —— 全型号全上下文零数据**（实测确认 `lmdeploy/A800_v0.9.2.md` 404）。CSDN 有一篇 4090/A800/H800/H20 横评，但数字全在图里，只剩序数排名。
3. **RTX 4090D-24GB —— 作为独立 SKU 零数据**（所有标 4090D 的命中实为改卡 48GB 或隐含 4090）。
4. **RTX 4090-48GB —— 只有 concurrency=1 的单流解码**，作者明说无并发数据。**单流数无法反推并发服务的卡数。**
5. **A10G + 量化（AWQ/GPTQ-INT4）零数据；A10G 长上下文零数据；A10G TP2（PCIe）零数据。** NVIDIA 在任何地方都没发过 A10G 行（TRT-LLM perf-overview / NIM / NGC / ModelOpt 全无）。
6. **L40S @13-14B 零数据；L40S @7-8B 仅 1 个点**（vLLM issue #5007，vLLM 0.4.2，2024-05，单用户 3115 tok/s）。
7. **H100 @13-14B 零官方数据**（TRT-LLM 完全没有密集小模型档）。
8. **RTX 4090/5090 @7-8B FP16 零数据。**
9. **A100-40G @70B**：FP16 装不下，量化路径无人发布。
10. **MLPerf 里 H20 / L20 / L40S / RTX 卡全部缺席**（LLM 提交只有 A100/H100/H200/B200/B300/MI300X/Gaudi）。

**方法学缺口**

11. **没有任何来源把 A10G / A6000 / 4090D / 4090-48G 放在同一 harness 下**，所以这四张卡无法放到同一标尺上。只有 H800 有两个独立来源互证。
12. **单流解码 TPS 作为独立公布指标极少**：只有 Qwen H20 的 ISL=1 列、TRT-LLM 旧版 GPT-J BS=1 行、Baseten/SGLang batch-1。

**不要用作换算基准的来源**

- vLLM perf-update 博客与 SGLang/LMSYS Llama-3 博客 —— **只有图无数值**（`https://vllm.ai/blog/2024-09-05-perf-update`、`https://www.lmsys.org/blog/2024-07-25-sglang-llama3/`）
- Runpod 的 implied aggregate 列 —— 来源自陈是「测试工具的测量而非 GPU 的测量」
- **任何需要你自己做「总数 ÷ 卡数」的来源** —— 这个除法会掩盖那次跑的是 TP 分片还是副本分片。Red Hat 的 MLPerf v4.1 提交 4.1-0058（Llama2-70B-99.9 FP8，4×L40S）证明差别是实质性的：**2 副本 × TP2 比 1 副本 × TP4 吞吐更高**，原文：*"the throughput gain from doubling tensor-parallelism is typically less than 2x."*

---

## 3. 结论：现在能用什么，置信度多少

### 立刻可用的换算基准

| 基准 | 单位匹配 | 置信度 | 适用 |
|---|---|---|---|
| TRT-LLM `perf-overview` | ✅ 原生 output tok/s/GPU | **中高** | H100；上下文插值最可靠。**但只覆盖 H100/H200/B200/GB200/RTX6000Pro，且无 8B/13-14B/32B 密集模型，且是饱和值** |
| `lvhan028` H800 | ✅ 原生 output tok/s/卡（TP 已标） | **中高** | H800 全型号；四长度档可拟合曲线 |
| Qwen speed benchmark H20 | ⚠️ 混合口径，须换算 | **中** | H20 + 8B/14B/32B 档。**ISL=1 列才可当 decode 用** |
| Azure Llama-3.1-8B | ✅ prefill/decode 分列 | **中**（仅 8B） | A100-80/A100-40/H100/H200 的**上下文衰减修正** |
| TrueFoundry / arXiv 2511.16682 A10 | ⚠️ 引擎版本未标 | **低-中** | A10G 聚合吞吐锚点；无长上下文约束 |
| Database Mart A6000 | ⚠️ 引擎版本未标 | **低** | 仅 ≤14B FP16 @ 100/600 短提示 |

**整体置信度：中低。** 原因不是数据质量差，而是：官方机器可读来源（TRT-LLM）**恰好不覆盖平台 12 张产品卡里的 9 张**；覆盖产品卡最好的 H800/Qwen 全是第三方或模型厂商；**上下文这一维在平台自己的 `tokensPerGpuSec` 键里根本不存在**。

### 建议的换算式（显式标注外推）

```
卡数 = ceil( 目标TPS × 并发 × batchingFactor(卡型, 上下文) / measuredTpsPerGpu(卡型, 模型规模, 量化, TP) )
```

- `measuredTpsPerGpu` 从上表取，**取不到就置 null 并显式返回「无实测」**，不要回落到 `throughputEstimate`
- `batchingFactor` 是饱和→受限的修正，**各卡不同且无公开数据** —— 这是公式里最不确定的一项，TRT-LLM 与 Apolo 对同一现象给出 10% vs 5.6× 的差距，不能混用
- 上下文衰减从 Azure 表按卡型取，**不能用全局系数**

### 要把缺口补上，按依赖顺序（内部）

1. **NodeAgent 采集卡型号** —— `nvidiaSmiQuery`（`hardware/nvidia_linux.go:26`）加 `name,uuid,pci.bus_id`；`DeviceMetrics`（`hardware/hardware.go:19`）加字段；`observeHardware`（`telemetry/metrics.go:432-486`）随 `device` 一起发出。**不做这步，后面全部白做** —— 没有卡型号，任何 per-card 主张都活不下来
2. **给 analytics 一个读面** —— 现在零路由。仿 `evalThroughputWindowEstimate`（`analytics/eval-throughput-window.ts:73-101`，全仓唯一的窗口读先例）加一个按 `(gpu_type, gpu_count, 时间窗)` 聚合的接口
3. **在 fact 上补 `gpu_type`/`gpu_count`** —— 列已存在（`analytics/schema.ts:117-118`）但网关不填（`api-gateway/resolution.ts:263-264` 只设 nodeId/providerId）
4. **给 vLLM 序列加 `device` 标签** —— 或明确接受「per-node 聚合 ÷ gpuCount」并写进文档
5. **调保留期** —— 30 天（`scripts/ops-retention.sh:56-57`）撑不起「历史」

### 两条捷径（都不需要等测量）

- **`analytics_inference_requests.decode_tps` 已经在库里了**（`schema.ts:94`，由 `api-gateway/forward.ts:272-277` 计算）。接上卡型号维度（第 1 步）就有真实 per-request 解码速率，不需要新跑任何基准。
- **`analytics_eval_throughput_samples` 的口径与 TRT-LLM 完全同量纲**（都是 decode tok/s/卡），所以两条数据源可以直接拼成一张表；缺的只是 context 维度和首批真实数据行。

### 别做的事

- 别把 `throughputEstimate` 当基准 —— 它无 gpuType 维、无上下文维、四处自陈是 dev default，ADR-0004 明说「must be updated with real benchmark data」
- 别修 `training-billing/service.ts:906` 那个 `confidence: 'empirical'` 就当校准完成 —— 改标签不等于有数据
- 别让 `SizingEntry.throughputEstimate` 悄悄承接外部标定值而不标注来源与外推关系 —— 那正是 ADR-0041 ~3k tok/s 的翻版
