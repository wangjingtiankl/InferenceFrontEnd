import { Link } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/button'

export function Landing() {
  const { user } = useAuth()
  return (
    <div className="min-h-screen bg-[oklch(1_0_0)] text-[oklch(0.21_0.015_55)]">
      <header className="sticky top-0 z-40 border-b border-[oklch(0.92_0.01_75)] bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[oklch(0.58_0.14_35)] font-mono text-sm font-bold leading-none text-white">
              IA
            </span>
            <span className="hidden sm:block">
              <span className="block font-['Source_Serif_4'] text-sm font-bold leading-none tracking-tight">InferenceAndTrain</span>
              <span className="block font-mono text-xs leading-none text-[oklch(0.50_0.02_55)]">Enterprise LLM Platform</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/login">
              <Button variant="ghost" size="sm" className="!h-11 rounded-xl px-5">Sign in</Button>
            </Link>
            <Link to="/register">
              <Button size="sm" className="!h-11 rounded-xl bg-[oklch(0.58_0.14_35)] px-5 text-white hover:bg-[oklch(0.52_0.14_35)] shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]">Create account</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 pb-16">
        {/* hero */}
        <div className="grid gap-10 py-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-14">
          <div className="space-y-5">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[oklch(0.62_0.07_145)]" />
              <span>企业级 <span aria-hidden="true">·</span> 组织隔离 <span aria-hidden="true">·</span> 安全可控</span>
              <span className="text-[oklch(0.92_0.01_75)]">/</span>
              <span>Enterprise-grade <span aria-hidden="true">·</span> Org-isolated <span aria-hidden="true">·</span> Secure</span>
            </div>
            <h1 className="font-['Source_Serif_4'] text-[clamp(2rem,5vw,3rem)] font-bold leading-[0.95] tracking-[-0.02em] text-balance text-[oklch(0.21_0.015_55)]">
              One console for the full LLM loop
            </h1>
            <p className="font-['Source_Serif_4'] text-balance text-lg font-semibold leading-tight tracking-tight text-[oklch(0.21_0.015_55)]">
              一个控制台，贯通大模型全链路
            </p>
            <p className="max-w-[60ch] text-pretty text-sm leading-7 text-[oklch(0.50_0.02_55)]">
              From weights to deployment to streaming inference — one secure, org-scoped workspace for the entire model lifecycle.
              Upload, detect, plan, deploy, and stream — fully observable at every step.
            </p>
            <p className="max-w-[60ch] text-pretty text-sm leading-7 text-[oklch(0.50_0.02_55)]">
              从权重到部署再到流式推理——安全、组织隔离的工作空间覆盖模型全生命周期。上传、检测、规划、部署、流式调用，每一步都清晰可观测。
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to={user ? '/dashboard' : '/login'}>
                <Button size="lg" className="h-10 rounded-xl bg-[oklch(0.58_0.14_35)] px-6 text-white hover:bg-[oklch(0.52_0.14_35)] shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]">
                  {user ? 'Open console →' : 'Enter console →'}
                </Button>
              </Link>
              <a href="/openapi.yaml" target="_blank" rel="noreferrer" title="OpenAPI 3.1 YAML">
                <Button size="lg" variant="outline" className="h-10 rounded-xl bg-white">
                  <span className="font-mono text-xs">OpenAPI 规范 <span aria-hidden="true">·</span> Spec</span>
                </Button>
              </a>
            </div>
          </div>

          {/* console mock */}
          <div className="rounded-[24px] border border-[oklch(0.92_0.01_75)] bg-white p-3 shadow-[0_8px_24px_oklch(0_0_0/0.04)] lg:p-4">
            <div className="flex items-center gap-2 border-b border-[oklch(0.92_0.01_75)] px-2 pb-3">
              <span className="h-2.5 w-2.5 rounded-full bg-[oklch(0.92_0.01_75)]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[oklch(0.92_0.01_75)]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[oklch(0.58_0.14_35)]" />
              <span className="ml-auto font-mono text-xs text-[oklch(0.50_0.02_55)]">/dashboard</span>
              <span className="rounded-full bg-[oklch(0.62_0.07_145)] px-2 py-0.5 font-mono text-xs text-white">Live</span>
            </div>
            <div className="grid gap-3 pt-3 sm:grid-cols-[160px_1fr]">
              <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-2">
                <div className="space-y-1">
                  {[
                    { cn: '总览', en: 'Dashboard', active: true },
                    { cn: '模型', en: 'Models' },
                    { cn: '部署', en: 'Deployments' },
                    { cn: '演练场', en: 'Playground' },
                  ].map((it) => (
                    <div
                      key={it.en}
                      className={
                        it.active
                          ? 'rounded-xl bg-[oklch(0.58_0.14_35)] px-3 py-2 text-xs font-medium text-white shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]'
                          : 'rounded-xl px-3 py-2 text-xs text-[oklch(0.42_0.015_55)]'
                      }
                    >
                      <span>{it.cn}</span> <span className={it.active ? 'opacity-60' : 'text-[oklch(0.50_0.02_55)]'}>{it.en}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 rounded-xl border border-[oklch(0.88_0.01_75)] bg-white p-2.5">
                  <div className="font-mono text-xs text-[oklch(0.50_0.02_55)]">llama-3-70b</div>
                  <div className="mt-1 h-1 rounded-full bg-[oklch(0.98_0.012_75)]">
                    <div className="h-1 w-[68%] rounded-full bg-[oklch(0.62_0.07_145)]" />
                  </div>
                  <div className="mt-1.5 font-mono text-xs text-[oklch(0.50_0.02_55)]">70B <span aria-hidden="true">·</span> Ready</div>
                </div>
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { k: 'Models', v: '1', sub: 'Active' },
                    { k: 'Deployments', v: '0', sub: 'Scaled to zero' },
                    { k: 'Inference', v: 'Live', sub: 'On demand' },
                  ].map((c) => (
                    <div key={c.k} className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white p-3">
                      <div className="font-mono text-xs text-[oklch(0.50_0.02_55)]">{c.k}</div>
                      <div className="mt-1 font-['Source_Serif_4'] text-lg font-bold leading-none tracking-tight">{c.v}</div>
                      <div className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">{c.sub}</div>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white p-3">
                  <div className="font-mono text-xs font-medium text-[oklch(0.21_0.015_55)]">Deployments</div>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.62_0.07_145)]" />
                    <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">Ready <span aria-hidden="true">→</span> Streaming</span>
                    <span className="ml-auto rounded-full bg-zinc-900 px-2 py-0.5 font-mono text-xs text-white">Live</span>
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-900 p-3 font-mono text-xs leading-5 text-zinc-100">
                  <div className="text-zinc-400"># lifecycle</div>
                  <div>Upload <span aria-hidden="true">→</span> Detect <span aria-hidden="true">→</span> Validate <span aria-hidden="true">→</span> Deploy</div>
                  <div>Streaming inference in seconds</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* lifecycle */}
        <div className="space-y-6 border-t border-[oklch(0.92_0.01_75)] pt-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-['Source_Serif_4'] text-2xl font-bold tracking-tight text-[oklch(0.21_0.015_55)]">一条链路，全程可观测</h2>
              <p className="font-['Source_Serif_4'] text-sm font-semibold tracking-tight text-[oklch(0.42_0.015_55)]">One path, fully observable</p>
            </div>
            <div className="max-w-[55ch] space-y-1 font-mono text-xs leading-5 text-[oklch(0.50_0.02_55)]">
              <p>每阶段可观测——状态清晰、交接明确、血缘完整。</p>
              <p>Each stage is observable — clear status, clear handoff, full lineage.</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
            <div className="grid divide-y divide-[oklch(0.92_0.01_75)] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
              <div className="min-w-0 p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-medium tracking-wide text-[oklch(0.58_0.14_35)]">模型 <span aria-hidden="true">·</span> Model</span>
                  <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">01</span>
                </div>
                <div className="mt-2 font-['Source_Serif_4'] text-balance text-lg font-bold leading-none tracking-tight">Weights <span aria-hidden="true">→</span> Version</div>
                <p className="mt-2 text-sm leading-6 text-[oklch(0.50_0.02_55)]">Upload once, detect architecture automatically, track validation to ready.</p>
                <div className="mt-4 flex flex-wrap gap-1.5 font-mono text-xs">
                  {['upload', 'detect', 'validate', 'ready'].map((s, i) => (
                    <span key={s} className="inline-flex items-center gap-1.5">
                      <span className={i < 3 ? 'rounded-full bg-[oklch(0.62_0.07_145)] px-2 py-1 text-white' : 'rounded-full border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-2 py-1'}>{s}</span>
                      {i < 3 && <span className="text-[oklch(0.92_0.01_75)]" aria-hidden="true">→</span>}
                    </span>
                  ))}
                </div>
              </div>
              <div className="min-w-0 bg-[oklch(0.98_0.012_75)] p-5 lg:bg-white">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-medium tracking-wide text-[oklch(0.58_0.14_35)]">部署 <span aria-hidden="true">·</span> Deploy</span>
                  <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">02</span>
                </div>
                <div className="mt-2 font-['Source_Serif_4'] text-lg font-bold leading-none tracking-tight">Sizing <span aria-hidden="true">→</span> Ready</div>
                <p className="mt-2 text-sm leading-6 text-[oklch(0.50_0.02_55)]">Right-size automatically, deploy with confidence, scale on demand.</p>
                <div className="mt-4 rounded-xl bg-white p-3 shadow-sm">
                  <div className="flex items-center justify-between font-mono text-xs text-[oklch(0.50_0.02_55)]">
                    <span>creating</span> <span>provisioning</span> <span>loading</span> <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-white">ready</span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-[oklch(0.92_0.01_75)]">
                    <div className="h-1.5 w-full rounded-full bg-[oklch(0.58_0.14_35)]" />
                  </div>
                  <div className="mt-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">Auto-scale to zero when idle <span aria-hidden="true">·</span> 冷启动瞬时预热</div>
                </div>
              </div>
              <div className="min-w-0 p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-medium tracking-wide text-[oklch(0.58_0.14_35)]">训练 <span aria-hidden="true">·</span> Training</span>
                  <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">03</span>
                </div>
                <div className="mt-2 font-['Source_Serif_4'] text-balance text-lg font-bold leading-none tracking-tight">Dataset <span aria-hidden="true">→</span> Model <span aria-hidden="true">→</span> Optimize</div>
                <p className="mt-2 text-sm leading-6 text-[oklch(0.50_0.02_55)]">Curate datasets, run training jobs, optimize for deployment — full lineage preserved.</p>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between rounded-xl bg-[oklch(0.98_0.012_75)] px-3 py-2 font-mono text-xs">
                    <span>数据集 <span aria-hidden="true">·</span> Datasets</span> <span className="text-[oklch(0.50_0.02_55)]">已整备 Curated</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-zinc-900 px-3 py-2 font-mono text-xs text-white">
                    <span>训练任务 <span aria-hidden="true">·</span> Training jobs</span> <span className="text-zinc-400">托管 Managed</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[oklch(0.98_0.012_75)] px-3 py-2 font-mono text-xs">
                    <span>优化 <span aria-hidden="true">·</span> Optimization</span> <span className="text-[oklch(0.50_0.02_55)]">已量化 Quantized</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* capabilities */}
        <div className="mt-8 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="min-w-0 rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white p-5">
            <div className="font-['Source_Serif_4'] text-base font-bold tracking-tight">安全设计 <span aria-hidden="true">·</span> Secure by design</div>
            <p className="mt-2 max-w-[60ch] text-sm leading-6 text-[oklch(0.50_0.02_55)]">
              控制台会话安全，推理密钥鉴权——隔离、可审计、可吊销。
            </p>
            <p className="mt-1 max-w-[60ch] text-sm leading-6 text-[oklch(0.50_0.02_55)]">
              Console access is session-secured. Inference is key-authenticated — isolated, auditable, revocable.
            </p>
            <div className="mt-4 overflow-auto rounded bg-zinc-900 p-3 font-mono text-xs leading-5 text-zinc-100">
              <div className="text-zinc-400"># inference — streaming</div>
              <div>curl -H &quot;Authorization: Bearer sk-...&quot; \</div>
              <div>&nbsp;&nbsp;https://api.example.com/v1/chat/completions \</div>
              <div>&nbsp;&nbsp;-d &apos;&#123;&quot;model&quot;: &quot;my-deployment&quot;, &quot;stream&quot;: true&#125;&apos;</div>
            </div>
          </div>
          <div className="min-w-0 rounded-2xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-5">
            <div className="font-['Source_Serif_4'] text-base font-bold tracking-tight">算力 <span aria-hidden="true">·</span> 计费 <span aria-hidden="true">·</span> 可观测 — GPU <span aria-hidden="true">·</span> Billing <span aria-hidden="true">·</span> Observability</div>
            <p className="mt-2 max-w-[60ch] text-sm leading-6 text-[oklch(0.50_0.02_55)]">透明计费、精细用量统计与全方位可观测——按组织隔离。</p>
            <p className="mt-1 max-w-[60ch] text-sm leading-6 text-[oklch(0.50_0.02_55)]">Transparent pricing, detailed usage tracking, and full observability — org-scoped.</p>
            <div className="mt-4 grid gap-3">
              <div className="rounded-xl bg-white p-3">
                <div className="font-mono text-xs text-[oklch(0.50_0.02_55)]">GPU 目录 <span aria-hidden="true">·</span> GPU Catalog — on-demand capacity</div>
                <div className="mt-2 flex gap-2 font-mono text-xs">
                  <span className="rounded-full bg-zinc-900 px-2 py-1 text-white">A100-80GB</span>
                  <span className="rounded-full border bg-white px-2 py-1">H100-80GB</span>
                  <span className="rounded-full border bg-white px-2 py-1">L40S</span>
                </div>
              </div>
              <div className="rounded-xl bg-zinc-900 p-3 font-mono text-xs leading-5 text-zinc-100">
                <div>Usage tracking per org <span aria-hidden="true">·</span> per day</div>
                <div>Billing and observability — real-time</div>
              </div>
            </div>
          </div>
        </div>

        {/* final cta */}
        <div className="mt-8 rounded-[24px] border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-['Source_Serif_4'] text-xl font-bold tracking-tight">准备发布你的模型？</div>
              <div className="font-['Source_Serif_4'] text-sm font-semibold tracking-tight text-[oklch(0.42_0.015_55)]">Ready to ship your model?</div>
              <p className="mt-2 max-w-[55ch] text-sm leading-6 text-[oklch(0.50_0.02_55)]">几分钟内起步。默认安全，开箱即达生产就绪——为生产环境而生。</p>
              <p className="mt-1 max-w-[55ch] text-sm leading-6 text-[oklch(0.50_0.02_55)]">Start in minutes. Secure by default, production-ready from day one — trusted by teams shipping to production.</p>
            </div>
            <div className="flex gap-3">
              <Link to={user ? '/dashboard' : '/login'}>
                <Button size="lg" className="h-10 rounded-xl bg-[oklch(0.58_0.14_35)] px-6 text-white hover:bg-[oklch(0.52_0.14_35)] shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]">
                  进入控制台 / Enter console <span aria-hidden="true">→</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <footer className="mt-10 border-t border-[oklch(0.92_0.01_75)] pt-6 font-mono text-xs leading-5 text-[oklch(0.50_0.02_55)]">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span>© 2026 InferenceAndTrain <span aria-hidden="true">·</span> 安全 <span aria-hidden="true">·</span> 可靠 <span aria-hidden="true">·</span> 生产级 / Secure <span aria-hidden="true">·</span> Reliable <span aria-hidden="true">·</span> Production-grade</span>
            <span className="text-[oklch(0.92_0.01_75)]" aria-hidden="true">·</span>
            <a href="/openapi.yaml" className="underline decoration-[oklch(0.50_0.02_55)] underline-offset-2 hover:decoration-[oklch(0.21_0.015_55)]">OpenAPI 规范 <span aria-hidden="true">·</span> Spec</a>
          </div>
        </footer>
      </main>
    </div>
  )
}
