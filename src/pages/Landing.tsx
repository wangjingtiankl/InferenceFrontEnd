import { Link } from 'react-router-dom'
import { AnnouncementPill } from '@/components/blueprint/AnnouncementPill'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { CornerMarker } from '@/components/blueprint/CornerMarker'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { PricingRow } from '@/components/blueprint/PricingRow'

export function Landing() {
  return (
    <div className="min-h-screen bg-surface-blueprint text-ink">
      <div className="mx-auto max-w-[1440px] px-4 py-6">
        <BlueprintShell className="overflow-hidden">
          {/* Hero — the only drenched moment: full-bleed indigo with inverted hairline grid */}
          <section className="relative overflow-hidden bg-goat text-white">
            {/* inverted hairline grid: white at 15% opacity */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,255,255,0.15) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.15) 1px, transparent 1px)',
                  backgroundSize: '48px 48px',
                }}
              />
              <div className="absolute inset-0 border border-white/15" />
            </div>
            {/* decorative registration marks — inverted to white/15 */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ ['--ink' as unknown as string]: 'rgba(255,255,255,0.15)' } as React.CSSProperties}
            >
              <CornerMarker className="[&>span]:!border-white/15" />
            </div>

            <header className="relative flex h-14 items-center justify-between gap-4 border-b border-white/15 px-6 sm:px-8">
              <Link to="/" className="flex items-center gap-3">
                <span className="inline-flex h-7 w-7 items-center justify-center border border-white/20 bg-white font-mono text-xs font-bold leading-none text-goat">
                  IA
                </span>
                <span className="hidden font-mono text-xs tracking-wide text-white sm:block">
                  InferenceAndTrain <span className="text-white/60">· Enterprise LLM Platform</span>
                </span>
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex h-9 items-center justify-center rounded-pill bg-white px-5 font-mono text-xs font-medium tracking-wide text-goat hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-goat"
              >
                进入控制台 <span aria-hidden="true" className="ml-1">→</span>
              </Link>
            </header>

            <div className="relative grid gap-8 px-6 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-12 lg:grid-cols-[1.15fr_420px]">
              <div className="max-w-[720px]">
                <AnnouncementPill
                  className="border-white/15 bg-white/10 text-white hover:bg-white/15"
                  size="sm"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white" aria-hidden="true" />
                  <span>npm i @inference/sdk</span>
                  <span className="text-white/40" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-white/80">org-scoped · gateway SSE</span>
                </AnnouncementPill>

                <h1 className="mt-6 font-serif text-[56px] font-bold leading-none tracking-[-0.045em] text-white">
                  从权重到 Token 流，
                  <br />
                  一个控制台贯通。
                </h1>
                <p className="mt-3 font-serif text-[20px] font-semibold leading-tight tracking-tight text-white">
                  From weights to token stream — one console.
                </p>
                <p className="mt-4 max-w-[60ch] text-sm leading-7 text-white">
                  上传、检测、规划、部署、流式推理——同一组织工作空间内全链路可观测。Upload once, detect family, plan sizing, deploy, and stream.
                </p>
                <p className="mt-2 max-w-[60ch] font-mono text-xs leading-5 text-white/80">
                  gatewayFetch + readSSE() · model = deployment.name · 503 cold_start + 429 Retry-After · org-scoped ?orgId
                </p>

                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    to="/dashboard"
                    className="inline-flex h-9 items-center justify-center rounded-pill bg-white px-6 font-mono text-sm font-medium text-goat hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-goat"
                  >
                    打开控制台 <span aria-hidden="true" className="ml-1">→</span>
                  </Link>
                  <a
                    href="/openapi.yaml"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center justify-center rounded-pill border border-white/20 bg-white/10 px-5 font-mono text-xs font-medium text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-goat"
                  >
                    OpenAPI 规范 <span aria-hidden="true" className="ml-1">· Spec</span>
                  </a>
                </div>

                <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 font-mono text-xs text-white/70">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" /> HttpOnly 会话
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-white/60" aria-hidden="true" /> Bearer sk-* 推理
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-white/40" aria-hidden="true" /> 组织隔离 org-scoped
                  </span>
                </div>
              </div>
              {/* Right — commandcode-style terminal preview, dark navy on indigo */}
              <div className="hidden lg:block">
                <div className="overflow-hidden border border-white/20 bg-[#11112b] shadow-none">
                  <div className="flex h-8 items-center gap-1.5 border-b border-white/10 bg-white/[0.04] px-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" aria-hidden="true" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" aria-hidden="true" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#27ca3f]" aria-hidden="true" />
                    <span className="ml-2 font-mono text-xs tracking-wide text-white/60">~/project · playground</span>
                  </div>
                  <div className="space-y-3 p-4 font-mono text-xs leading-5">
                    <div className="text-white/90"><span className="text-white/40">›</span> <span className="text-venom">gatewayFetch</span><span className="text-white/60">(</span><span className="text-white">‘/v1/chat/completions’</span><span className="text-white/60">,</span> <span className="text-white/80">sk-****</span><span className="text-white/60">)</span></div>
                    <div className="border border-white/10 bg-white/[0.04] p-3 leading-5 text-white/80">
                      <div className="text-white/50">→ model = deployment.name · <span className="text-venom">stream: true</span></div>
                      <div className="mt-2 text-white">data: {`{"choices":[{"delta":{"content":"Hello"}}]}`}</div>
                      <div className="text-white/60">data: [DONE]</div>
                    </div>
                    <div className="flex items-center gap-2 text-white/50">
                      <span className="h-1.5 w-1.5 bg-venom" aria-hidden="true" /> 503 cold_start → 429 Retry-After · auto retry
                    </div>
                    <div className="border-t border-white/10 pt-3">
                      <div className="flex items-center gap-2 text-white/70"><span className="h-3 w-3 border border-white/20 bg-white/10" aria-hidden="true" /><span>POST /deployments </span><span className="text-venom">201</span></div>
                    </div>
                  </div>
                </div>
                <p className="mt-2 font-mono text-xs tracking-wide text-white/60">Terminal · SSE streaming · org-scoped gateway</p>
              </div>
            </div>
          </section>

          {/* Feature strip — paper grid, no indigo bleed */}
          <BlueprintGrid cols={2} className="gap-px bg-border-blueprint">
            <NumberedRow
              num="01"
              title="模型与版本 · Models"
              description="upload · detect 14 families · lineage:upload → ready"
            />
            <NumberedRow
              num="02"
              title="部署与弹性 · Deployments"
              description="sizing/plan · 9-state · scale-to-zero · 3s 轮询"
            />
            <NumberedRow
              num="03"
              title="流式推理 · Playground"
              description="gatewayFetch · readSSE · 503 cold_start · 429 Retry-After"
            />
            <PricingRow
              title="数据集 · Datasets"
              description="版本化管理，训练任务直接引用 · /datasets"
              features={['versioned', 'scoped']}
            />
            <PricingRow
              title="训练编排 · Training"
              description="托管式任务，10-state，5s 轮询，日志全链路 · /training"
              features={['10-state', '5s poll']}
            />
            <PricingRow
              title="量化与算力 · Quant & GPU"
              description="后量化压缩 + 透明定价 + sizing 自动匹配 · /quantization /gpu"
              badge="/gpu"
              features={['A100', 'H100', 'L40S']}
            />
          </BlueprintGrid>

          <div className="border-t border-blueprint bg-surface-blueprint px-4 py-3 font-mono text-xs leading-5 text-ink-muted">
            <span>© 2026 InferenceAndTrain · 纸张为底，状态为先 · Paper trust, state first</span>
            <span className="mx-2 text-line" aria-hidden="true">
              ·
            </span>
            <Link to="/dashboard" className="underline decoration-ink-muted underline-offset-2 hover:decoration-ink">
              前往控制台 / Dashboard →
            </Link>
          </div>
        </BlueprintShell>
      </div>
    </div>
  )
}
