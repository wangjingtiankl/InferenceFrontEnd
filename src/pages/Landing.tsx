import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Copy,
  Check,
  Terminal,
  Database,
  Search,
  Rocket,
  Layers,
  GraduationCap,
  Wallet,
  Activity,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  RotateCcw,
} from 'lucide-react'
import { useAuth } from '@/stores/auth'

const CURL = 'curl https://api.infertrain.ai/v1/chat/completions \\'
const CURL2 = '  -H "Authorization: Bearer sk-..." -d \'{"model":"my-qwen-7b"}\''

type Feature = { n: string; title: string; desc: string; mono: string; bold?: boolean }
const FEATURES: Feature[] = [
  { n: '01', title: '始终在检测', desc: '5 级 Fallback，无需手写 config — 14 家族自动识别', mono: '// detect · 14 families' },
  { n: '02', title: '每个模型都有最优解', desc: 'sizing/plan 自动选卡 + 并行度 + 成本预览', mono: '// sizing/plan · auto' },
  { n: '03', title: '训练即版本 · 产物即v2', desc: 'SFT / LoRA / DPO 10 态，产物自动 v2', mono: '// training · 10 states', bold: true },
  { n: '04', title: '兼容一切，不改代码', desc: 'OpenAI / Anthropic 双协议，SDK 零改动', mono: '// openai / anthropic' },
  { n: '05', title: '它会记住', desc: 'ModelVersion 缓存，二次部署秒开', mono: '// ModelVersion · cache' },
  { n: '06', title: '开箱即用，也可覆盖', desc: '手动指定 GPU / 量化，422 给建议', mono: '// override · 422 hints' },
  { n: '07', title: '按量计费', desc: '仅 forward-pass 计费，加载 / 空闲不计', mono: '// billing · per-token' },
]

const PROCESS_STEPS = [
  {
    id: 'p1',
    n: '01',
    label: '01 上传',
    title: '一键上传 · 自动成版',
    before: ['本地打包 · 手动传 S3', '配置散在脚本里', '版本靠人工记录'],
    after: ['infertrain push 一键直传', 'sha256 校验 · 自动沉淀 v1', '权重即资产 · 可回溯'],
    saving: '省 15min/次 · 0 配置',
    mono: '// push · sha256 · v1',
  },
  {
    id: 'p2',
    n: '02',
    label: '02 检测选卡',
    title: '自动选型 · 零试错',
    before: ['人肉看 config 猜架构', '错配 OOM 重试', '换卡重写配置'],
    after: ['5 级 Fallback 自动兜底', '自动识别 Llama 7B · 置信度 0.98', '422 带建议 · 拒绝静默失败'],
    saving: '省 $38/次试错',
    mono: '// detect · 14 families · 422',
  },
  {
    id: 'p3',
    n: '03',
    label: '03 部署伸缩',
    title: '4m → 11s 就绪',
    before: ['手选 GPU 型', '冷启动 4m 空烧', '常驻不敢关'],
    after: ['sizing/plan → L4 x1 $0.42/h', 'BlobCache 1.1s 命中', '闲时缩零 · $0'],
    saving: '4m → 11s · 闲时 $0',
    mono: '// sizing · 1.1s cache',
  },
  {
    id: 'p4',
    n: '04',
    label: '04 推理',
    title: '0 改代码上 API',
    before: ['自写网关', 'SDK 不兼容', '500 无重试'],
    after: ['OpenAI / Anthropic 双协议', 'gateway SSE · sk-* 鉴权', '503 / 429 带 Retry-After'],
    saving: '0 改代码 · 即插即用',
    mono: '// openai · sse · retry',
  },
  {
    id: 'p5',
    n: '05',
    label: '05 训练迭代',
    title: '训练即新版本',
    before: ['手搭数据集脚本', '训完手动拷权重', '版本混乱'],
    after: ['数据集就绪 · 12k 行', 'SFT / LoRA / DPO 10 态', '自动 v2 · 一键再部署'],
    saving: '省半天运维 · 二次 1.1s',
    mono: '// training · auto v2',
  },
] as const

const TABS = [
  { id: '01', label: '01 push 权重', title: 'push 权重', term: ['› infertrain push ./my-qwen-7b', '  hashing · sha256 4.2 GB', '  POST /artifacts/blobs/init-upload → 201', '  PUT S3 presigned → 200', '  POST /artifacts/blobs/complete → 201', '  version v1 · lineage: upload ✓'], code: `POST /models/:id/versions\n{\n  "blobId": "sha256:abc…",\n  "lineage": "upload"\n}` },
  { id: '02', label: '02 检测', title: '检测', term: ['› infertrain detect v1', '  probing config.json · 4.2 GB', '  family: LlamaForCausalLM 7B', '  confidence: 0.98 · warm: vLLM', '  alternatives: TGI · TRT-LLM', '  → available ✓'], code: `GET /models/:id/versions/:v\n{\n  "detectionResult": {\n    "family": "LlamaForCausalLM",\n    "confidence": 0.98\n  }\n}` },
  { id: '03', label: '03 部署', title: '部署 · 9 态', term: ['› infertrain deploy v1 --gpu L4', '  sizing/plan → L4 x1 $0.42/h', '  creating → provisioning → loading', '  BlobCache hit 4.2 GB → 1.1s', '  health /ready → 200', '  https://my-qwen-7b.infertrain.ai ✓'], code: `POST /deployments\n{\n  "modelVersionId": "v1",\n  "gpuType": "L4",\n  "state": "ready"\n}` },
  { id: '04', label: '04 推理 SSE', title: '推理 · SSE', term: ['› gatewayFetch("/v1/chat/completions", sk-…)', '  model: deployment.name', '  stream: true · SSE', '  data: {"delta":{"content":"Hello"}}', '  503 cold_start → Retry-After 5s', '  200 stream · [DONE] ✓'], code: `for await (const chunk of readSSE(res)) {\n  console.log(chunk)\n}\n// 429 retryAfter · org-scoped` },
  { id: '05', label: '05 量化', title: '量化', term: ['› infertrain quant v1 --bits 4', '  method: awq · group 128', '  vram: 14 GB → 4.1 GB', '  valid: A100 · L4 · 4090', '  POST /quantization → 202', '  v2 · quantized ✓'], code: `POST /quantization\n{\n  "baseVersionId": "v1",\n  "method": "awq",\n  "bits": 4\n}` },
  { id: '06', label: '06 训练', title: '训练', term: ['› infertrain train --dataset ds1', '  queued → provisioning → running', '  checkpointing → finalizing', '  outputVersionId: v2', '  SFT · LoRA · DPO 10 states', '  completed ✓'], code: `POST /training/jobs\n{\n  "datasetId": "ds1",\n  "method": "lora",\n  "state": "running"\n}` },
  { id: '07', label: '07 账单', title: '账单', term: ['› infertrain billing --from 2026-08-01', '  inference: ¥42.30 · 1.2M tokens', '  training: ¥18.00 · 3 GPU·h', '  total: ¥60.30 in range', '  GET /billing/inference/usage', '  by org · by day ✓'], code: `GET /billing/inference/usage\n?startDate=2026-08-01\n{\n  "cost": 42.3,\n  "tokens": 1200000\n}` },
]

const INFER_TABS = [TABS[0]!, TABS[1]!, TABS[2]!, TABS[3]!] as const
const TRAIN_TABS = [
  {
    id: 'T1',
    label: '数据集',
    title: '数据集',
    term: ['› infertrain dataset create ./my-data', '  rows: 12k · tokens: 2.1M', '  POST /datasets → 201', '  sha256:9f3a… · validated ✓', '  → ds1 ready', '  lineage: dataset ✓'],
    code: `POST /datasets\n{\n  "name": "my-data",\n  "rows": 12000\n}`,
  },
  {
    id: 'T2',
    label: 'SFT / LoRA / DPO',
    title: '训练 · SFT/LoRA/DPO',
    term: ['› infertrain train --dataset ds1 --method lora', '  method: lora · rank 16', '  POST /training/jobs → 201', '  queued → provisioning', '  running · lr 2e-4', '  SFT / LoRA / DPO ✓'],
    code: `POST /training/jobs\n{\n  "datasetId": "ds1",\n  "method": "lora",\n  "rank": 16\n}`,
  },
  {
    id: 'T3',
    label: '10态 checkpoint',
    title: '10态 · checkpoint',
    term: ['› infertrain train watch v2', '  queued → provisioning → running', '  checkpointing → finalizing', '  step 1200 / 1200 · loss 0.42', '  10 states · checkpoint ✓', '  finalizing ✓'],
    code: `GET /training/jobs/:id\n{\n  "state": "checkpointing",\n  "step": 1200,\n  "loss": 0.42\n}`,
  },
  {
    id: 'T4',
    label: '自动 v2',
    title: '产物 · 自动v2',
    term: ['› infertrain versions list', '  outputVersionId: v2', '  lineage: training · ds1', '  ModelVersion v2 ✓', '  → deploy v2 → 1.1s cache', '  https://my-qwen-7b-v2.infertrain.ai ✓'],
    code: `GET /models/:id/versions/v2\n{\n  "id": "v2",\n  "lineage": "training",\n  "datasetId": "ds1"\n}`,
  },
] as const

const TESTIMONIALS = [
  { name: '张工程师 · infra', text: '从手选 GPU 到 sizing/plan 自动出价，部署时间 4m → 11s。', metric: '— 某 AIGC 团队' },
  { name: 'Li · LLM ops', text: 'Anthropic SDK 零改动切到自托管，Gateway SSE 行为与 OpenAI 一致。', metric: '— 海外 SaaS' },
  { name: '王同学 · research', text: 'LoRA 训练产物自动 v2，二次部署直接复用缓存，二次成本接近 0。', metric: '— 高校实验室' },
]

const FAQS = [
  { q: '与自建 vLLM 有何不同？', a: '自建需手写 config、选卡、写 autoscale；InferenceAndTrain 用 5 级 Fallback 自动识别 14 家族，sizing/plan 自动出 L4×1 $0.42/h，并提供 OpenAI/Anthropic 双协议网关与 ModelVersion 二次缓存。' },
  { q: '学习是什么意思？', a: '每次部署的 sizing 选择与冷启动命中都会沉淀为偏好。右上角「已学习 12 条偏好」是真实计数；下次同类权重直接命中最优解，BlobCache 4.2GB → 1.1s，不调不计费。' },
  { q: '支持哪些模型？', a: '14 families 覆盖 Llama3 / Qwen3 / DeepSeek / GLM-4 / Mistral / Yi 等 safetensors / GGUF；未知结构走规则探测 + 置信度输出，422 会给出冲突建议而非静默失败。' },
  { q: '代码会被训练吗？', a: '不会。权重走 presigned S3 直传，sha256 校验后仅作推理/训练输入；网关 SSE 透传，不落盘 prompt。org-scoped 隔离，跨 org 返回 404 而非 403。' },
  { q: '团队如何共享？', a: 'HttpOnly 会话 + org 隔离 + Bearer sk-* 网关鉴权。同一 org 内 deployment.name 即 model，团队成员用同一 sk 前缀零改动切 SDK；用量按 org·by day 聚合。' },
  { q: '价格如何？', a: 'PRO $19/月含 $20 额度，闲时缩零；推理按 forward-pass per-token，加载/空闲不计。Go $1 / Provider $15 / Max 10× $100 / Max 20× $200 阶梯，sizing/plan 预览成本再下单。' },
]

const CHANGELOG = [
  { ver: 'v1.38.0', date: '2026-08-20', tag: 'FEAT', items: ['sizing/plan 支持 DeepSeek-V3 · TP 8 预览', 'Anthropic /v1/messages SSE 补齐 429 retryAfter', 'ModelVersion 缓存命中可视化（BlobCache 1.1s）'] },
  { ver: 'v1.37.2', date: '2026-08-12', tag: 'FIX', items: ['修复 H100 误判为 L4 价格档', '量化 awq 4bit 在 4090 上 valid 校验'] },
  { ver: 'v1.36.0', date: '2026-08-01', tag: 'FEAT', items: ['训练 10 态输出阶段可观测（checkpointing → finalizing）', '计费按日汇总 /billing/inference/usage'] },
]

function Typewriter({ lines, replayKey }: { lines: string[]; replayKey?: number }) {
  const [visibleCount, setVisibleCount] = useState(0)
  const [charCount, setCharCount] = useState(0)
  const prefersReduced = useRef(false)

  useEffect(() => {
    prefersReduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced.current) {
      setVisibleCount(lines.length)
      setCharCount(lines[lines.length - 1]?.length ?? 0)
      return
    }
    let idx = 0
    let c = 0
    setVisibleCount(0)
    setCharCount(0)
    const interval = window.setInterval(() => {
      const cur = lines[idx] ?? ''
      if (c < cur.length) {
        c += 1
        setCharCount(c)
      } else if (idx < lines.length - 1) {
        idx += 1
        c = 0
        setVisibleCount(idx)
        setCharCount(0)
      } else {
        setVisibleCount(lines.length)
        window.setTimeout(() => {
          idx = 0
          c = 0
          setVisibleCount(0)
          setCharCount(0)
        }, 3000)
      }
    }, 28)
    return () => window.clearInterval(interval)
  }, [lines, replayKey])

  return (
    <div className="font-mono text-xs leading-5">
      {lines.map((line, i) => {
        if (i < visibleCount) return <div key={i} className="whitespace-pre text-[#FAFAFA]/90">{line}</div>
        if (i === visibleCount) {
          const partial = line.slice(0, charCount)
          return (
            <div key={i} className="whitespace-pre text-[#FAFAFA]/90">
              {partial}
              <span className="ml-0.5 inline-block h-3 w-1.5 bg-[#6366F1] align-middle motion-reduce:animate-none" style={{ animation: 'cursor-blink 1s step-end infinite' }} aria-hidden="true" />
            </div>
          )
        }
        return null
      })}
    </div>
  )
}

function RhythmBand({ children }: { children?: React.ReactNode }) {
  return (
    <div className="landing-rhythm" aria-hidden="true">
      {children ? (
        <span className="landing-rhythm--inner">{children}</span>
      ) : (
        <span className="landing-rhythm--inner"><i>//</i> — · — · —</span>
      )}
    </div>
  )
}

export function Landing() {
  const { user } = useAuth()
  const [copied, setCopied] = useState(false)
  const [activeInfer, setActiveInfer] = useState(0)
  const [activeTrain, setActiveTrain] = useState(0)
  const [paused, setPaused] = useState(false)
  const [testimonialIdx, setTestimonialIdx] = useState(0)
  const [replayKey, setReplayKey] = useState(0)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [inferExpanded, setInferExpanded] = useState(false)
  const [trainExpanded, setTrainExpanded] = useState(false)
  const [activeProcess, setActiveProcess] = useState(0)
  const tabsRef = useRef<HTMLDivElement>(null)
  const trainTabsRef = useRef<HTMLDivElement>(null)
  const processTabsRef = useRef<HTMLDivElement>(null)

  // dual helix 5s auto-rotate (infer + train independent) — retained for legacy but hidden
  useEffect(() => {
    if (paused) return
    const m = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (m.matches) return
    const id = window.setInterval(() => {
      setActiveInfer((v) => (v + 1) % INFER_TABS.length)
      setActiveTrain((v) => (v + 1) % TRAIN_TABS.length)
    }, 5000)
    return () => window.clearInterval(id)
  }, [paused])

  // process 5-card auto-rotate 4.5s — single focus
  useEffect(() => {
    if (paused) return
    const m = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (m.matches) return
    const id = window.setInterval(() => {
      setActiveProcess((v) => (v + 1) % PROCESS_STEPS.length)
    }, 4500)
    return () => window.clearInterval(id)
  }, [paused])

  // testimonial auto
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (m.matches) return
    const id = window.setInterval(() => setTestimonialIdx((v) => (v + 1) % TESTIMONIALS.length), 4500)
    return () => window.clearInterval(id)
  }, [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${CURL}\n${CURL2}`)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const curInfer = INFER_TABS[activeInfer]!
  const curTrain = TRAIN_TABS[activeTrain]!
  const curProcess = PROCESS_STEPS[activeProcess]!

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#000] text-[#FAFAFA] antialiased">
      <div className="mx-auto max-w-[1280px] border-x border-[#222225] bg-[#000]">
        {/* Announcement pill — marquee on sm+ */}
        <div className="flex min-w-0 items-center justify-center gap-2 border-b border-[#222225] bg-[#0a0a0a] px-4 py-2 text-center font-mono text-xs leading-5 text-[#A1A1AA]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#6366F1] landing-status-pulse" aria-hidden="true" />
            <span className="text-[#FAFAFA]">新用户赠 $20 额度</span>
          </span>
          <span className="text-[#3f3f46]">·</span>
          <span>冷启动&lt;12s</span>
          <span className="text-[#3f3f46]">·</span>
          <span className="hidden sm:inline">已支持 Llama3 / Qwen3 / DeepSeek</span>
          <span className="sm:hidden">Llama3 · Qwen3 · DeepSeek</span>
        </div>

        {/* Nav */}
        <header className="flex h-[55px] min-w-0 items-center justify-between gap-4 border-b border-[#222225] bg-[#000] px-4 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[#222225] bg-[#FAFAFA] font-mono text-xs font-bold leading-none text-[#000]">IA</span>
            <span className="hidden min-w-0 truncate font-mono text-xs tracking-wide text-[#FAFAFA] sm:block">
              InferenceAndTrain <span className="text-[#A1A1AA]">· Enterprise</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1 sm:gap-2" aria-label="主导航">
            <a href="#features" className="hidden px-2 py-1 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex">功能</a>
            <a href="#pricing" className="hidden px-2 py-1 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex">价格</a>
            <a href="/openapi.yaml" target="_blank" rel="noreferrer" className="hidden px-2 py-1 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex">文档</a>
            <Link to={user ? '/dashboard' : '/login'} className="hidden px-2 py-1 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex">控制台</Link>
            <Link to="/register" className="inline-flex h-9 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full bg-[#FAFAFA] px-5 font-mono text-xs font-medium tracking-wide text-[#000] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]">注册</Link>
          </nav>
        </header>

        {/* Hero 1.15fr:420px · py-16 + indigo 8×3 matrix + metrics */}
        <section className="grid gap-8 border-b border-[#222225] px-4 py-10 sm:px-6 lg:grid-cols-[1.15fr_420px] lg:py-16">
          <div className="min-w-0 max-w-[720px]">
            <div className="inline-flex items-center gap-1.5 border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs text-[#A1A1AA]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1]" aria-hidden="true" /> org-scoped · gateway SSE · scale-to-zero
            </div>
            <h1
              className="mt-6 font-semibold leading-[0.95] tracking-[-0.02em] text-[#FAFAFA] landing-grid-reveal"
              style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif', fontSize: 'clamp(36px, 5vw, 60px)' }}
            >
              你的模型，你的 API。
              <br />
              <span className="text-[#6366F1]">5分钟上线。</span>
            </h1>
            <p className="mt-4 max-w-[60ch] text-sm leading-7 text-[#A1A1AA]" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
              上传权重，得到 OpenAI 兼容接口。闲时缩零，不调不计费。
            </p>
            <p className="mt-2 font-mono text-xs leading-5 text-[#71717a]" aria-hidden="true">// upload once · detect family · plan sizing · deploy · stream</p>

            {/* Hero 结果徽章 · 3 pill */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs leading-none text-[#A1A1AA]">仅 forward-pass 计费</span>
              <span className="inline-flex items-center border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs leading-none text-[#A1A1AA]">冷启动&lt;12s不计费</span>
              <span className="inline-flex items-center border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs leading-none text-[#A1A1AA]">二次部署 1.1s 缓存</span>
            </div>

            {/* copyable curl + grid-reveal + ping-once */}
            <div className="landing-grid-reveal mt-6 flex min-w-0 items-center gap-3 border border-[#2a2a2e] bg-[#111113] p-3">
              <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-xs leading-5 text-[#FAFAFA]">{CURL + '\n' + CURL2}</pre>
              <button
                type="button"
                onClick={handleCopy}
                aria-label={copied ? '已复制' : '复制命令'}
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center border bg-[#000] text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${copied ? 'border-[#6366F1] text-[#6366F1] landing-ping-once' : 'border-[#2a2a2e]'}`}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            {copied ? <p className="mt-1 font-mono text-xs text-[#22c55e] landing-fade-in" role="status">✓ 已复制</p> : null}

            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/register" className="inline-flex h-11 min-h-[44px] items-center justify-center rounded-full bg-[#4338CA] px-6 font-mono text-sm font-medium text-white hover:bg-[#4338CA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]">
                开始使用 <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </Link>
              <a href="#tabs" className="inline-flex h-11 min-h-[44px] items-center justify-center rounded-full border border-[#3f3f46] bg-[#000] px-5 font-mono text-sm font-medium text-[#FAFAFA] hover:border-[#52525b] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">
                观看演示
              </a>
            </div>

            <div className="mt-2 font-mono text-xs text-[#71717a]">新用户赠 $20 · 无需信用卡 · org-scoped 隔离</div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 font-mono text-xs text-[#71717a]">
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#6366F1]" aria-hidden="true" /> HttpOnly 会话</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" aria-hidden="true" /> Bearer sk-* 推理</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#A1A1AA]" aria-hidden="true" /> org-scoped 隔离</span>
            </div>
          </div>

          {/* Right terminal #11112b + 8×3 indigo matrix decoration */}
          <div className="min-w-0 lg:block">
            <div className="relative overflow-hidden border border-[#222225] bg-[#11112b] landing-grid-reveal">
              {/* 8×3靛蓝矩阵底层装饰 */}
              <div className="pointer-events-none absolute inset-0 opacity-[0.28]" aria-hidden="true">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(99,102,241,0.22)_1px,transparent_0)] [background-size:14px_14px]" />
                <div className="absolute bottom-3 right-3 grid grid-cols-8 gap-1.5">
                  {Array.from({ length: 24 }).map((_, i) => (
                    <span
                      key={i}
                      className="h-1.5 w-1.5 bg-[#6366F1]/35"
                      style={{ opacity: 0.35 + (i % 4) * 0.16 }}
                    />
                  ))}
                </div>
              </div>
              <div className="relative flex h-8 items-center gap-1.5 border-b border-[#222225] bg-white/[0.04] px-3">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#27ca3f]" aria-hidden="true" />
                <span className="ml-2 font-mono text-xs tracking-wide text-white/60">~/project · terminal</span>
              </div>
              <div className="relative p-4">
                <Typewriter
                  replayKey={replayKey}
                  lines={[
                    '› infertrain deploy ./my-qwen-7b',
                    '  ● 检测 LlamaForCausalLM 7B',
                    '  → vLLM + L4 x1 $0.42/h',
                    '  → BlobCache 命中 4.2 GB → 1.1s',
                    '  → Ready https://my-qwen-7b.infertrain.ai',
                    '  ✓ 11s 就绪 · 已学习 12 条偏好',
                  ]}
                />
                {/* data-stream progress bar under hashing feel */}
                <div className="landing-data-bar mt-3" aria-hidden="true" />
                <div className="relative mt-4 border border-white/10 bg-white/[0.04] p-3 font-mono text-xs leading-5 text-white/80">
                  {/* corner-pulse */}
                  <span className="landing-corner left-0 top-0 border-l border-t" aria-hidden="true" />
                  <span className="landing-corner right-0 top-0 border-r border-t" aria-hidden="true" />
                  <span className="landing-corner bottom-0 left-0 border-b border-l" aria-hidden="true" />
                  <span className="landing-corner bottom-0 right-0 border-b border-r" aria-hidden="true" />
                  <div className="text-white/50">→ curl api.infertrain.ai/v1/chat/completions</div>
                  <div className="mt-1 text-[#FAFAFA]">{"data: {\"choices\":[{\"delta\":{\"content\":\"Hello\"}}]}"}</div>
                  <div className="text-white/60">data: [DONE]</div>
                </div>
              </div>
            </div>
            <p className="mt-2 font-mono text-xs tracking-wide text-[#71717a]" aria-hidden="true">// terminal · SSE streaming · org-scoped gateway</p>
            {/* Hero 指标条 */}
            <div className="mt-3 grid grid-cols-3 gap-px border border-[#222225] bg-[#222225]">
              <div className="bg-[#000] px-2 py-2 text-center">
                <div className="font-mono text-xs font-medium tracking-wide text-[#FAFAFA]">部署快 10 倍</div>
                <div className="font-mono text-xs text-[#71717a]">4m → 11s</div>
              </div>
              <div className="bg-[#0a0a0a] px-2 py-2 text-center">
                <div className="font-mono text-xs font-medium tracking-wide text-[#FAFAFA]">闲时 0 计费</div>
                <div className="font-mono text-xs text-[#71717a]">scale-to-zero</div>
              </div>
              <div className="bg-[#000] px-2 py-2 text-center">
                <div className="font-mono text-xs font-medium tracking-wide text-[#22c55e]">422 零失败</div>
                <div className="font-mono text-xs text-[#71717a]">带建议</div>
              </div>
            </div>
          </div>
        </section>

        {/* 100px 分隔带 #1 */}
        <RhythmBand><i>//</i> 01 — 推理即接口 · 权重即 API</RhythmBand>

        {/* Logo wall — marquee capable */}
        <section className="border-b border-[#222225] bg-[#000] px-4 py-4 sm:px-6" aria-label="生态">
          <div className="hidden sm:flex items-center justify-between gap-6 font-mono text-xs tracking-wide text-[#A1A1AA]">
            <span>vLLM</span><span className="text-[#52525b]" aria-hidden="true">·</span>
            <span>TGI</span><span className="text-[#52525b]" aria-hidden="true">·</span>
            <span>RunPod</span><span className="text-[#52525b]" aria-hidden="true">·</span>
            <span>Aliyun PAI</span><span className="text-[#52525b]" aria-hidden="true">·</span>
            <span>S3</span><span className="text-[#52525b]" aria-hidden="true">·</span>
            <span>HuggingFace</span>
            <span className="ml-auto hidden items-center gap-2 text-[#6366F1] sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] landing-status-pulse" aria-hidden="true" /> GpuSource · ServingRuntime · TrainingFramework 可插拔</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-xs tracking-wide text-[#A1A1AA] sm:hidden">
            <span>vLLM</span><span className="text-[#52525b]">·</span><span>TGI</span><span className="text-[#52525b]">·</span><span>RunPod</span><span className="text-[#52525b]">·</span><span>Aliyun PAI</span><span className="text-[#52525b]">·</span><span>S3</span><span className="text-[#52525b]">·</span><span>HuggingFace</span>
          </div>
        </section>

        {/* 01-07 grid · H3 20px/400 + stagger + hover — last odd spans 2 */}
        <section id="features" className="border-b border-[#222225]">
          <div className="grid gap-px bg-[#222225] md:grid-cols-2 landing-stagger">
            {FEATURES.map((f, idx) => {
              const isLastOdd = FEATURES.length % 2 === 1 && idx === FEATURES.length - 1
              return (
                <div
                  key={f.n}
                  className={`group min-w-0 p-6 transition-colors duration-150 hover:bg-[#0a0a0a] focus-within:bg-[#0a0a0a] ${isLastOdd ? 'bg-[#0a0a0a] md:col-span-2 border-t border-[#222225]/50' : 'bg-[#000]'}`}
                >
                <div className="font-mono text-xs tracking-wide text-[#6366F1]">// {f.n}</div>
                <h3
                  className={`mt-2 text-xl leading-tight tracking-tight group-hover:text-white ${f.bold ? 'font-semibold text-[#FAFAFA]' : 'font-normal text-[#FAFAFA]'}`}
                  style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif', fontWeight: f.bold ? 600 : 400 }}
                >
                  {f.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#A1A1AA]">{f.desc}</p>
                <p className="mt-2 font-mono text-xs leading-5 text-[#71717a]" aria-hidden="true">{f.mono}</p>
              </div>
              );
            })}
          </div>
        </section>

        {/* 100px 分隔带 #2 */}
        <RhythmBand><i>//</i> 02 — 七项能力 · 一条闭环</RhythmBand>

        {/* 双螺旋 Demo · 推理 + 训练 并列 · lg:grid-cols-2 */}
        <section id="tabs" className="border-b border-[#222225] bg-[#000]">
          <div className="flex min-w-0 items-center gap-2 border-b border-[#222225] bg-[#0a0a0a] px-2 py-2 sm:px-4">
            <span className="hidden font-mono text-xs tracking-wide text-[#71717a] sm:inline">~/project</span>
            <span className="hidden font-mono text-xs tracking-wide text-[#3f3f46] sm:inline">·</span>
            <span className="hidden font-mono text-xs tracking-wide text-[#A1A1AA] sm:inline">全流程对比 · 原来 vs 现在 · 5 步可验</span>
            <span className="font-mono text-xs tracking-wide text-[#71717a] sm:hidden">流程对比</span>
            <span className="ml-auto hidden items-center gap-1.5 font-mono text-xs text-[#22c55e] sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e] landing-status-pulse" aria-hidden="true" />
              已学习 12
            </span>
            <button
              type="button"
              onClick={() => {
                setReplayKey((k) => k + 1)
                setActiveProcess(0)
                setActiveInfer(0)
                setActiveTrain(0)
              }}
              aria-label="重播动画"
              title="重播动画"
              className="hidden shrink-0 items-center gap-1 border border-[#222225] bg-[#000] px-2 py-1 font-mono text-xs text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex"
            >
              <RotateCcw className="h-3 w-3" /> 重播
            </button>
            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              aria-pressed={paused}
              aria-label={paused ? '继续轮播' : '暂停轮播'}
              className="hidden shrink-0 border border-[#222225] bg-[#000] px-2 py-1 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex"
            >
              {paused ? '▶' : '⏸'}
            </button>
          </div>
          <div className="hidden relative grid gap-px bg-[#222225] lg:grid-cols-2">
            {/* 中心绿点连接 · 桌面端悬浮 — legacy hidden, replaced by 5-card comparison below */}
            <div
              className="pointer-events-none absolute left-1/2 top-1/2 z-10 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full border border-[#22c55e]/30 bg-[#0a0a0a] px-3 py-1 font-mono text-xs text-[#22c55e] shadow-sm lg:inline-flex"
              aria-hidden="true"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e] landing-status-pulse" />
              已学习 12
            </div>
            {/* 左：推理螺旋 · push → SSE */}
            <div className="relative min-w-0 overflow-hidden bg-[#000]">
              <div className="border-b border-[#222225] bg-[#0a0a0a] px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-medium tracking-wide text-[#FAFAFA]">推理螺旋</span>
                  <span className="font-mono text-xs tracking-wide text-[#71717a]">push → 检测 → 部署 → SSE</span>
                  <span className="ml-auto font-mono text-xs text-white/30">{String(activeInfer + 1).padStart(2, '0')} / 04</span>
                </div>
                <div
                  ref={tabsRef}
                  role="tablist"
                  aria-label="推理螺旋"
                  className="mt-2 flex min-w-0 items-center gap-1 overflow-x-auto"
                  onMouseEnter={() => setPaused(true)}
                  onMouseLeave={() => setPaused(false)}
                  onFocus={() => setPaused(true)}
                  onBlur={() => setPaused(false)}
                >
                  {INFER_TABS.map((t, i) => (
                    <button
                      key={t.id}
                      role="tab"
                      aria-selected={i === activeInfer}
                      aria-controls={`infer-panel-${t.id}`}
                      id={`infer-tab-${t.id}`}
                      tabIndex={i === activeInfer ? 0 : -1}
                      onClick={() => setActiveInfer(i)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight') {
                          e.preventDefault()
                          setActiveInfer((v) => (v + 1) % INFER_TABS.length)
                        }
                        if (e.key === 'ArrowLeft') {
                          e.preventDefault()
                          setActiveInfer((v) => (v - 1 + INFER_TABS.length) % INFER_TABS.length)
                        }
                      }}
                      className={`shrink-0 whitespace-nowrap border px-2.5 py-1 font-mono text-xs tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${i === activeInfer ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'border-[#222225] bg-[#000] text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA]'}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bg-[#11112b] p-4 sm:p-5">
                <div className="mb-3 flex items-center gap-1.5 border-b border-white/10 pb-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#27ca3f]" aria-hidden="true" />
                  <span className="ml-2 font-mono text-xs tracking-wide text-white/60">~/project · {curInfer.title}</span>
                </div>
                <div className="landing-data-bar mb-3" aria-hidden="true" />
                <div key={curInfer.id} className="landing-fade-in">
                  <div className="space-y-1 font-mono text-xs leading-5 text-white/90">
                    {inferExpanded
                      ? curInfer.term.map((line, idx) => (
                          <div key={idx} className={idx === 0 ? 'text-[#FAFAFA] font-medium' : idx === curInfer.term.length - 1 ? 'text-[#22c55e]' : 'text-white/70'}>
                            {line}
                          </div>
                        ))
                      : (() => {
                          const t = curInfer.term
                          const summary =
                            t.slice(1, -1).find((l) => /family:|sizing\/plan|BlobCache|stream:|model:/.test(l)) || t[1] || ''
                          return (
                            <>
                              <div className="text-[#FAFAFA] font-medium">{t[0]}</div>
                              <div className="text-[#A1A1AA]">{summary}</div>
                              <div className="text-[#22c55e]">{t[t.length - 1]}</div>
                            </>
                          )
                        })()}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setInferExpanded((v) => !v)
                      setPaused(true)
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 border border-[#222225] bg-[#000] px-2.5 py-1 font-mono text-xs text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
                  >
                    {inferExpanded ? '收起' : `展开完整日志 · ${curInfer.term.length}行 + JSON`}
                    <span aria-hidden="true" className={`transition-transform duration-150 ${inferExpanded ? 'rotate-180' : ''}`}>⌄</span>
                  </button>
                </div>
                <div className="relative mt-4">
                  {inferExpanded && (
                    <div id={`infer-panel-${curInfer.id}`} role="tabpanel" aria-labelledby={`infer-tab-${curInfer.id}`} className="relative">
                      <div className="mb-2 font-mono text-xs tracking-wide text-[#71717a]" aria-hidden="true">// {curInfer.title} · JSON 响应</div>
                      <div className="relative">
                        <span className="landing-corner left-0 top-0 border-l border-t" aria-hidden="true" />
                        <span className="landing-corner right-0 top-0 border-r border-t" aria-hidden="true" />
                        <span className="landing-corner bottom-0 left-0 border-b border-l" aria-hidden="true" />
                        <span className="landing-corner bottom-0 right-0 border-b border-r" aria-hidden="true" />
                        <pre className="overflow-x-auto whitespace-pre rounded-none border border-[#222225] bg-[#000] p-3 font-mono text-xs leading-5 text-[#FAFAFA]">{curInfer.code}</pre>
                      </div>
                    </div>
                  )}
                  <div className="mt-3 flex gap-1.5">
                    {INFER_TABS.map((_, i) => (
                      <span key={i} aria-hidden="true" className={`h-1 flex-1 transition-colors duration-150 ${i === activeInfer ? 'bg-[#6366F1]' : i < activeInfer ? 'bg-[#222225]' : 'bg-[#222225]/60'}`} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
            {/* 右：训练螺旋 · 数据集 → v2 */}
            <div className="relative min-w-0 overflow-hidden bg-[#000]">
              <div className="border-b border-[#222225] bg-[#0a0a0a] px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-medium tracking-wide text-[#FAFAFA]">训练螺旋</span>
                  <span className="font-mono text-xs tracking-wide text-[#71717a]">数据集 → SFT/LoRA/DPO → 10态 → v2</span>
                  <span className="ml-auto font-mono text-xs text-white/30">{String(activeTrain + 1).padStart(2, '0')} / 04</span>
                </div>
                <div
                  ref={trainTabsRef}
                  role="tablist"
                  aria-label="训练螺旋"
                  className="mt-2 flex min-w-0 items-center gap-1 overflow-x-auto"
                  onMouseEnter={() => setPaused(true)}
                  onMouseLeave={() => setPaused(false)}
                  onFocus={() => setPaused(true)}
                  onBlur={() => setPaused(false)}
                >
                  {TRAIN_TABS.map((t, i) => (
                    <button
                      key={t.id}
                      role="tab"
                      aria-selected={i === activeTrain}
                      aria-controls={`train-panel-${t.id}`}
                      id={`train-tab-${t.id}`}
                      tabIndex={i === activeTrain ? 0 : -1}
                      onClick={() => setActiveTrain(i)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight') {
                          e.preventDefault()
                          setActiveTrain((v) => (v + 1) % TRAIN_TABS.length)
                        }
                        if (e.key === 'ArrowLeft') {
                          e.preventDefault()
                          setActiveTrain((v) => (v - 1 + TRAIN_TABS.length) % TRAIN_TABS.length)
                        }
                      }}
                      className={`shrink-0 whitespace-nowrap border px-2.5 py-1 font-mono text-xs tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${i === activeTrain ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'border-[#222225] bg-[#000] text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA]'}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bg-[#11112b] p-4 sm:p-5">
                <div className="mb-3 flex items-center gap-1.5 border-b border-white/10 pb-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#27ca3f]" aria-hidden="true" />
                  <span className="ml-2 font-mono text-xs tracking-wide text-white/60">~/project · {curTrain.title}</span>
                </div>
                <div className="landing-data-bar mb-3" aria-hidden="true" />
                <div key={curTrain.id} className="landing-fade-in">
                  <div className="space-y-1 font-mono text-xs leading-5 text-white/90">
                    {trainExpanded
                      ? curTrain.term.map((line, idx) => (
                          <div key={idx} className={idx === 0 ? 'text-[#FAFAFA] font-medium' : idx === curTrain.term.length - 1 ? 'text-[#22c55e]' : 'text-white/70'}>
                            {line}
                          </div>
                        ))
                      : (() => {
                          const t = curTrain.term
                          const summary =
                            t.slice(1, -1).find((l) => /rows:|method:|step |outputVersionId|checkpoint/.test(l)) || t[1] || ''
                          return (
                            <>
                              <div className="text-[#FAFAFA] font-medium">{t[0]}</div>
                              <div className="text-[#A1A1AA]">{summary}</div>
                              <div className="text-[#22c55e]">{t[t.length - 1]}</div>
                            </>
                          )
                        })()}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTrainExpanded((v) => !v)
                      setPaused(true)
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 border border-[#222225] bg-[#000] px-2.5 py-1 font-mono text-xs text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
                  >
                    {trainExpanded ? '收起' : `展开完整日志 · ${curTrain.term.length}行 + JSON`}
                    <span aria-hidden="true" className={`transition-transform duration-150 ${trainExpanded ? 'rotate-180' : ''}`}>⌄</span>
                  </button>
                </div>
                <div className="relative mt-4">
                  {trainExpanded && (
                    <div id={`train-panel-${curTrain.id}`} role="tabpanel" aria-labelledby={`train-tab-${curTrain.id}`} className="relative">
                      <div className="mb-2 font-mono text-xs tracking-wide text-[#71717a]" aria-hidden="true">// {curTrain.title} · JSON 响应</div>
                      <div className="relative">
                        <span className="landing-corner left-0 top-0 border-l border-t" aria-hidden="true" />
                        <span className="landing-corner right-0 top-0 border-r border-t" aria-hidden="true" />
                        <span className="landing-corner bottom-0 left-0 border-b border-l" aria-hidden="true" />
                        <span className="landing-corner bottom-0 right-0 border-b border-r" aria-hidden="true" />
                        <pre className="overflow-x-auto whitespace-pre rounded-none border border-[#222225] bg-[#000] p-3 font-mono text-xs leading-5 text-[#FAFAFA]">{curTrain.code}</pre>
                      </div>
                    </div>
                  )}
                  <div className="mt-3 flex gap-1.5">
                    {TRAIN_TABS.map((_, i) => (
                      <span key={i} aria-hidden="true" className={`h-1 flex-1 transition-colors duration-150 ${i === activeTrain ? 'bg-[#6366F1]' : i < activeTrain ? 'bg-[#222225]' : 'bg-[#222225]/60'}`} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* 5-card 流程对比 — single focus stack */}
          <div
            ref={processTabsRef}
            role="tablist"
            aria-label="全流程对比"
            className="flex items-center gap-1 overflow-x-auto border-b border-[#222225] bg-[#0a0a0a] px-3 py-2"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            {PROCESS_STEPS.map((s, i) => (
              <button
                key={s.id}
                role="tab"
                aria-selected={i === activeProcess}
                aria-controls={`process-panel-${s.id}`}
                id={`process-tab-${s.id}`}
                tabIndex={i === activeProcess ? 0 : -1}
                onClick={() => {
                  setActiveProcess(i)
                  setPaused(true)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') {
                    e.preventDefault()
                    setActiveProcess((v) => (v + 1) % PROCESS_STEPS.length)
                  }
                  if (e.key === 'ArrowLeft') {
                    e.preventDefault()
                    setActiveProcess((v) => (v - 1 + PROCESS_STEPS.length) % PROCESS_STEPS.length)
                  }
                }}
                className={`shrink-0 whitespace-nowrap border px-3 py-1.5 font-mono text-xs tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${i === activeProcess ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'border-[#222225] bg-[#000] text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA]'}`}
              >
                {s.label}
              </button>
            ))}
            <span className="ml-auto hidden items-center gap-1.5 font-mono text-xs text-[#71717a] sm:inline-flex">
              {String(activeProcess + 1).padStart(2, '0')} / 05
            </span>
          </div>
          <div className="relative bg-[#000]">
            <div
              key={curProcess.id}
              id={`process-panel-${curProcess.id}`}
              role="tabpanel"
              aria-labelledby={`process-tab-${curProcess.id}`}
              className="landing-fade-in grid gap-px bg-[#222225] md:grid-cols-[1fr_1fr]"
            >
              <div className="bg-[#18181b] p-5 sm:p-6">
                <div className="font-mono text-xs tracking-wide text-[#71717a]" aria-hidden="true">// before · 原来</div>
                <h3 className="mt-1 text-sm font-medium leading-tight text-[#A1A1AA]" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
                  没有 InferenceAndTrain
                </h3>
                <ul className="mt-3 space-y-1.5 font-mono text-xs leading-5 text-[#71717a]">
                  {curProcess.before.map((b) => (
                    <li key={b} className="flex items-start gap-1.5">
                      <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-[#52525b]" aria-hidden="true" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#ef4444]">✗ 痛 · 手动 · 不可复现</div>
              </div>
              <div className="relative bg-[#6366F1]/10 p-5 sm:p-6">
                <div className="font-mono text-xs tracking-wide text-[#6366F1]" aria-hidden="true">// after · 现在 {curProcess.mono}</div>
                <h3 className="mt-1 text-sm font-semibold leading-tight text-[#FAFAFA]" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
                  {curProcess.title}
                </h3>
                <ul className="mt-3 space-y-1.5 font-mono text-xs leading-5 text-[#FAFAFA]">
                  {curProcess.after.map((a) => (
                    <li key={a} className="flex items-start gap-1.5">
                      <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-[#22c55e]" aria-hidden="true" />
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#22c55e]/30 bg-[#22c55e]/10 px-3 py-1 font-mono text-xs font-medium text-[#22c55e]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e] landing-status-pulse" aria-hidden="true" />
                  {curProcess.saving}
                </div>
              </div>
            </div>
            <div className="flex gap-1.5 border-t border-[#222225] bg-[#000] px-4 py-3">
              {PROCESS_STEPS.map((_, i) => (
                <span key={i} aria-hidden="true" className={`h-1 flex-1 transition-colors duration-150 ${i === activeProcess ? 'bg-[#6366F1]' : i < activeProcess ? 'bg-[#222225]' : 'bg-[#222225]/60'}`} />
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-[#222225] bg-[#0a0a0a] px-3 py-2">
              <button
                type="button"
                onClick={() => {
                  setActiveProcess((v) => (v - 1 + PROCESS_STEPS.length) % PROCESS_STEPS.length)
                  setPaused(true)
                }}
                className="inline-flex items-center gap-1 border border-[#222225] bg-[#000] px-3 py-1.5 font-mono text-xs text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> 上一项
              </button>
              <span className="font-mono text-xs text-white/30">
                {String(activeProcess + 1).padStart(2, '0')} / 05 · {curProcess.label.replace(/^\d+\s/, '')}
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveProcess((v) => (v + 1) % PROCESS_STEPS.length)
                  setPaused(true)
                }}
                className="inline-flex items-center gap-1 border border-[#222225] bg-[#000] px-3 py-1.5 font-mono text-xs text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                下一项 <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          {/* 终点汇合 · ModelVersion */}
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-[#222225] bg-[#0a0a0a] px-4 py-2.5 font-mono text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#A1A1AA]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1]" aria-hidden="true" />
              推理 v1
            </span>
            <span className="text-[#3f3f46]" aria-hidden="true">→</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22c55e]/20 bg-[#22c55e]/10 px-2.5 py-0.5 text-[#22c55e]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e] landing-status-pulse" aria-hidden="true" />
              已学习 12
            </span>
            <span className="text-[#3f3f46]" aria-hidden="true">←</span>
            <span className="inline-flex items-center gap-1.5 text-[#A1A1AA]">
              训练 v2<span className="h-1.5 w-1.5 rounded-full bg-[#6366F1]" aria-hidden="true" />
            </span>
            <span className="hidden text-[#3f3f46] sm:inline" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-[#FAFAFA]">ModelVersion</span>
            <span className="hidden text-[#71717a] sm:inline" aria-hidden="true">// 终点统一</span>
          </div>
          {/* 移动端已学习连接提示 */}
          <div className="flex items-center justify-center gap-1.5 border-t border-[#222225] bg-[#000] px-4 py-1.5 font-mono text-xs text-[#71717a] lg:hidden" aria-hidden="true">
            <span className="h-px w-12 bg-[#222225]" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
            <span className="text-[#22c55e]">已学习 12</span>
            <span className="h-px w-12 bg-[#222225]" />
          </div>
        </section>

        {/* Input → Detect → Deploy flow · dashed + scan dot — 保留为流程衔接 */}
        <section className="border-b border-[#222225] bg-[#000] px-4 py-8 sm:px-6 sm:py-10">
          <p className="text-center font-mono text-xs tracking-wide text-[#71717a]" aria-hidden="true">// 持续学习。每次部署都是信号。</p>
          <div className="mx-auto mt-6 flex max-w-[720px] items-center justify-between gap-2">
            <div className="flex flex-1 flex-col items-center gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center border border-[#222225] bg-[#111113] text-[#A1A1AA]"><Database className="h-5 w-5" /></span>
              <span className="font-mono text-xs tracking-wide text-[#A1A1AA]">Input</span>
              <span className="font-mono text-xs text-[#71717a]">权重 + 数据集</span>
            </div>
            <span className="relative hidden h-px flex-1 overflow-hidden sm:block" aria-hidden="true">
              <span className="absolute inset-0 border-t border-dashed border-[#6366F1]/50" />
              <span className="landing-scan-dot" />
            </span>
            <span className="h-px flex-1 bg-[#222225] sm:hidden" aria-hidden="true" />
            <div className="flex flex-1 flex-col items-center gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center border border-[#4338CA]/30 bg-[#4338CA]/10 text-[#6366F1]"><Search className="h-5 w-5" /></span>
              <span className="font-mono text-xs tracking-wide text-[#FAFAFA]">Detect</span>
              <span className="font-mono text-xs text-[#71717a]">14 families · 5级</span>
            </div>
            <span className="relative hidden h-px flex-1 overflow-hidden sm:block" aria-hidden="true">
              <span className="absolute inset-0 border-t border-dashed border-[#6366F1]/50" />
              <span className="landing-scan-dot" style={{ animationDelay: '1s' }} />
            </span>
            <span className="h-px flex-1 bg-[#222225] sm:hidden" aria-hidden="true" />
            <div className="flex flex-1 flex-col items-center gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center border border-[#222225] bg-[#111113] text-[#A1A1AA]"><Rocket className="h-5 w-5" /></span>
              <span className="font-mono text-xs tracking-wide text-[#A1A1AA]">Deploy</span>
              <span className="font-mono text-xs text-[#71717a]">Ready → stream</span>
            </div>
          </div>
        </section>

        {/* 100px 分隔带 #3 */}
        <RhythmBand><i>//</i> 03 — 定价有锚 · 成本可预期</RhythmBand>

        {/* Pricing · GOAT anchor + hover + badges */}
        <section id="pricing" className="grid gap-6 border-b border-[#222225] bg-[#000] p-4 sm:p-6 lg:grid-cols-[360px_1fr]">
          <div className="min-w-0 overflow-hidden border border-[#4338CA] bg-[#4338CA] p-6 text-white">
            <div className="inline-flex items-center gap-2 border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs tracking-wide text-white/90">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e] landing-status-pulse" aria-hidden="true" /> GOAT · 全网最超值套餐
            </div>
            <div className="mt-3 font-mono text-xs tracking-wide text-white/70">PRO · 推荐</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>$19</span>
              <span className="font-mono text-xs text-white/70">/mo</span>
              <span className="ml-2 font-mono text-xs text-white/50 line-through">$28</span>
              <span className="font-mono text-xs font-medium text-[#a7f3d0]">GOAT $10 限时</span>
            </div>
            <p className="mt-2 font-mono text-xs leading-5 text-white/80">含 $20 额度 · 闲时缩零 · org-scoped · 订阅即得</p>
            <Link to="/register" className="mt-6 inline-flex h-9 min-h-[44px] sm:min-h-0 w-full items-center justify-center rounded-full bg-white px-6 font-mono text-sm font-medium text-[#4338CA] hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              订阅 PRO <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </Link>
            <div className="mt-4 flex flex-wrap gap-1.5 font-mono text-xs">
              <span className="border border-white/20 bg-white/10 px-2 py-0.5">Llama3</span>
              <span className="border border-white/20 bg-white/10 px-2 py-0.5">Qwen3</span>
              <span className="border border-white/20 bg-white/10 px-2 py-0.5">DeepSeek</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs text-white/90">含 $20 额度</span>
              <span className="inline-flex items-center gap-1 border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs text-white/90">闲时缩零</span>
              <span className="inline-flex items-center gap-1 border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs text-white/90">org-scoped</span>
            </div>
          </div>
          <div className="min-w-0 space-y-3">
            <div className="font-mono text-xs tracking-wide text-[#71717a]" aria-hidden="true">// 价格 · 按量计费</div>
            <div className="grid gap-px border border-[#222225] bg-[#222225]">
              {[
                { name: 'Go', price: '$1', desc: '100k tokens · 个人', hl: false },
                { name: 'Provider', price: '$15', desc: '2M tokens · 团队', hl: false },
                { name: 'Pro', price: '$20', desc: '含 $20 额度 · 推荐', hl: true },
                { name: 'Max 10×', price: '$100', desc: '10× 速率 · 生产', hl: false },
                { name: 'Max 20×', price: '$200', desc: '20× 速率 · 企业', hl: false },
              ].map((tier) => (
                <div key={tier.name} className={`flex min-w-0 items-center justify-between gap-4 px-4 py-3 transition-colors duration-150 hover:bg-[#0a0a0a] ${tier.hl ? 'bg-[#111113]' : 'bg-[#000]'}`}>
                  <div className="min-w-0">
                    <div className={`font-mono text-xs font-medium tracking-wide ${tier.hl ? 'text-[#FAFAFA]' : 'text-[#FAFAFA]'}`}>{tier.name} {tier.hl ? <span className="ml-1 border border-[#6366F1]/30 bg-[#6366F1]/15 px-1 py-0 text-xs text-[#6366F1]">推荐</span> : null}</div>
                    <div className="font-mono text-xs text-[#71717a]">{tier.desc}</div>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-semibold tracking-tight text-[#FAFAFA]">{tier.price}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['GLM-4', 'Qwen2.5', 'DeepSeek-V3', 'Llama3.1', 'Mistral', 'Yi'].map((m) => (
                <span key={m} className="border border-[#222225] bg-[#111113] px-2 py-0.5 font-mono text-xs text-[#A1A1AA]">{m}</span>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonials + metrics */}
        <section className="border-b border-[#222225] bg-[#000] p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="font-mono text-xs tracking-wide text-[#71717a]" aria-hidden="true">// 证言</div>
            <div className="flex items-center gap-1">
              <button type="button" aria-label="上一条" onClick={() => setTestimonialIdx((v) => (v - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)} className="inline-flex h-7 w-7 items-center justify-center border border-[#222225] bg-[#000] text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"><ChevronLeft className="h-3.5 w-3.5" /></button>
              <button type="button" aria-label="下一条" onClick={() => setTestimonialIdx((v) => (v + 1) % TESTIMONIALS.length)} className="inline-flex h-7 w-7 items-center justify-center border border-[#222225] bg-[#000] text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"><ChevronRight className="h-3.5 w-3.5" /></button>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <div key={t.name} className={`min-w-0 border p-4 transition-colors duration-150 ${i === testimonialIdx ? 'border-[#6366F1]/40 bg-[#11112b]' : 'border-[#222225] bg-[#0a0a0a]'}`}>
                <p className="text-sm leading-6 text-[#FAFAFA]">“{t.text}”</p>
                <p className="mt-3 font-mono text-xs tracking-wide text-[#A1A1AA]">{t.name}</p>
                <p className="font-mono text-xs text-[#71717a]">{t.metric}</p>
              </div>
            ))}
          </div>

          {/* metrics bar */}
          <div className="mt-6 grid gap-px border border-[#222225] bg-[#222225] md:grid-cols-3">
            <div className="flex min-w-0 flex-col items-center justify-center bg-[#000] px-6 py-6 text-center">
              <div className="font-mono text-xs tracking-wide text-[#6366F1]">速度快 10 倍</div>
              <div className="mt-1 text-sm font-semibold text-[#FAFAFA]" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>4m → 11s 冷启动</div>
              <div className="mt-1 font-mono text-xs text-[#71717a]">median · Llama 7B · L4 · BlobCache 二次缓存</div>
            </div>
            <div className="flex min-w-0 flex-col items-center justify-center bg-[#0a0a0a] px-6 py-6 text-center">
              <Link to="/register" className="inline-flex h-10 items-center justify-center rounded-full bg-[#4338CA] px-8 font-mono text-sm font-medium text-white hover:bg-[#4338CA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">开始使用 <span aria-hidden="true" className="landing-chev ml-1">→</span></Link>
              <p className="mt-2 font-mono text-xs text-[#71717a]">新用户赠 $20 · 无需信用卡</p>
            </div>
            <div className="flex min-w-0 flex-col items-center justify-center bg-[#000] px-6 py-6 text-center">
              <div className="font-mono text-xs tracking-wide text-[#6366F1]">缺陷少 5 倍</div>
              <div className="mt-1 text-sm font-semibold text-[#FAFAFA]" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>422 带建议 · 无静默失败</div>
              <div className="mt-1 font-mono text-xs text-[#71717a]">sizing 校验 · 可观测 · OTLP</div>
            </div>
          </div>
        </section>

        {/* FAQ · P1 · 538px 复用 */}
        <section className="border-b border-[#222225] bg-[#000] px-4 py-8 sm:px-6 sm:py-10" aria-labelledby="faq-title">
          <h2 id="faq-title" className="text-2xl font-medium leading-tight tracking-tight text-[#FAFAFA]" style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif' }}>疑问，都有答案。</h2>
          <p className="mt-2 font-mono text-xs leading-5 text-[#71717a]">团队在安装前通常会问到的所有问题。</p>
          <div className="mt-6 divide-y divide-[#222225] border-y border-[#222225]">
            {FAQS.map((f, i) => {
              const open = openFaq === i
              return (
                <div key={f.q} className="bg-[#000]">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`faq-${i}`}
                    onClick={() => setOpenFaq(open ? null : i)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-inset"
                  >
                    <span className="font-mono text-sm font-medium leading-6 text-[#FAFAFA]">{f.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-[#71717a] transition-transform duration-150 ${open ? 'rotate-180 text-[#FAFAFA]' : ''}`} />
                  </button>
                  <div id={`faq-${i}`} hidden={!open} className={open ? 'landing-fade-in pb-4 font-mono text-xs leading-6 text-[#A1A1AA]' : 'hidden'}>
                    {f.a}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Changelog · P1 · 320 版本 */}
        <section className="border-b border-[#222225] bg-[#0a0a0a] px-4 py-8 sm:px-6" aria-labelledby="changelog-title">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="changelog-title" className="font-mono text-xs tracking-wide text-[#71717a]">// changelog · 已交付 320 版本</h2>
            <a href="/openapi.yaml" target="_blank" rel="noreferrer" className="font-mono text-xs text-[#A1A1AA] underline decoration-[#3f3f46] underline-offset-2 hover:text-[#FAFAFA] hover:decoration-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">openapi.yaml →</a>
          </div>
          <div className="mt-4 grid gap-px border border-[#222225] bg-[#222225]">
            {CHANGELOG.map((c) => (
              <div key={c.ver} className="grid gap-4 bg-[#000] p-4 sm:grid-cols-[140px_1fr]">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-2">
                    <span className={`border px-1.5 py-0.5 font-mono text-xs tracking-wide ${c.tag === 'FEAT' ? 'border-[#6366F1]/30 bg-[#6366F1]/15 text-[#6366F1]' : 'border-[#222225] bg-[#111113] text-[#A1A1AA]'}`}>{c.tag}</span>
                    <span className="font-mono text-xs font-medium text-[#FAFAFA]">{c.ver}</span>
                  </div>
                  <div className="mt-1 font-mono text-xs text-[#71717a]">{c.date}</div>
                </div>
                <ul className="min-w-0 list-disc space-y-1 pl-4 font-mono text-xs leading-5 text-[#A1A1AA]">
                  {c.items.map((it) => <li key={it}>{it}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* CTA 独立段 · 572px 蓝图 */}
        <section className="border-b border-[#222225] bg-[#000] px-4 py-10 sm:px-6 sm:py-14">
          <div className="mx-auto max-w-[760px] text-center">
            <div className="font-mono text-xs tracking-wide text-[#6366F1]">+104k 模型版本已托管</div>
            <h2 className="mx-auto mt-2 max-w-[22ch] text-balance text-3xl font-semibold leading-none tracking-tight text-[#FAFAFA] sm:text-4xl" style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif' }}>
              准备好用你的权重上线了吗？加入 29K 开发者。
            </h2>
            <p className="mx-auto mt-3 max-w-[56ch] font-mono text-xs leading-6 text-[#A1A1AA]">一条命令完成上传、检测、部署与流式推理。闲时缩零，冷启动 &lt;12s，二次复用 BlobCache。</p>
            <div className="mx-auto mt-6 flex max-w-[560px] items-center gap-2 border border-[#222225] bg-[#111113] p-2 text-left">
              <span className="hidden shrink-0 font-mono text-xs text-[#71717a] sm:inline"> $ </span>
              <code className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-xs leading-5 text-[#FAFAFA]">npx infertrain deploy ./my-model --gpu auto</code>
              <Link to="/register" className="hidden shrink-0 items-center justify-center rounded-full bg-[#4338CA] px-5 py-1.5 font-mono text-xs font-medium text-white hover:bg-[#4338CA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex">开始使用 <span aria-hidden="true" className="landing-chev ml-1">→</span></Link>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <Link to="/register" className="inline-flex h-10 items-center justify-center rounded-full bg-[#4338CA] px-8 font-mono text-sm font-medium text-white hover:bg-[#4338CA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:hidden">开始使用 →</Link>
              <a href="/openapi.yaml" target="_blank" rel="noreferrer" className="inline-flex h-10 items-center justify-center rounded-full border border-[#222225] bg-[#000] px-6 font-mono text-xs font-medium text-[#FAFAFA] hover:border-[#3f3f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">阅读文档</a>
              <span className="font-mono text-xs text-[#71717a]">新用户赠 $20 · 无需信用卡 · org-scoped</span>
            </div>
          </div>
        </section>

        {/* Icon strip for P1 completeness */}
        <section className="hidden border-b border-[#222225] bg-[#0a0a0a] px-4 py-3 sm:flex items-center justify-center gap-6 font-mono text-xs tracking-wide text-[#71717a]" aria-hidden="true">
          <span className="inline-flex items-center gap-1.5"><Terminal className="h-3.5 w-3.5" /> Terminal</span>
          <span className="inline-flex items-center gap-1.5"><Database className="h-3.5 w-3.5" /> Datasets</span>
          <span className="inline-flex items-center gap-1.5"><Layers className="h-3.5 w-3.5" /> Models</span>
          <span className="inline-flex items-center gap-1.5"><Rocket className="h-3.5 w-3.5" /> Deploy</span>
          <span className="inline-flex items-center gap-1.5"><GraduationCap className="h-3.5 w-3.5" /> Training</span>
          <span className="inline-flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" /> Billing</span>
          <span className="inline-flex items-center gap-1.5"><Activity className="h-3.5 w-3.5" /> Observability</span>
        </section>

        {/* Footer */}
        <footer className="flex min-w-0 flex-wrap items-center justify-between gap-2 bg-[#0a0a0a] px-4 py-3 font-mono text-xs leading-5 text-[#71717a] sm:px-6">
          <span>© 2026 InferenceAndTrain · From weights to token stream · 权重即 API</span>
          <Link to="/dashboard" className="shrink-0 text-[#A1A1AA] underline decoration-[#3f3f46] underline-offset-2 hover:text-[#FAFAFA] hover:decoration-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">前往控制台 / Dashboard →</Link>
        </footer>
      </div>
    </div>
  )
}
