import { Link } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { Button } from '@/components/ui/button'

export function Landing() {
  const { user } = useAuth()
  return (
    <div className="min-h-screen bg-[oklch(1_0_0)] text-[oklch(0.21_0.015_55)]">
      <header className="sticky top-0 z-40 border-b border-[oklch(0.92_0.01_75)] bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
        <div className="mx-auto flex h-[52px] max-w-[1440px] items-center justify-between gap-4 px-4">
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
              <Button variant="ghost" size="sm" className="h-8 rounded-xl">Sign in</Button>
            </Link>
            <Link to="/register">
              <Button size="sm" className="h-8 rounded-xl bg-[oklch(0.58_0.14_35)] text-white hover:bg-[oklch(0.52_0.14_35)] shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]">Create account</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 pb-16">
        {/* hero */}
        <div className="grid gap-10 py-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-14">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.62_0.07_145)]" />
              Enterprise-grade · Org-isolated · Secure
            </div>
            <h1 className="font-['Source_Serif_4'] text-[clamp(2rem,5vw,3rem)] font-bold leading-[0.95] tracking-[-0.02em] text-balance text-[oklch(0.21_0.015_55)]">
              One console for the full LLM loop
            </h1>
            <p className="max-w-[60ch] text-pretty text-sm leading-7 text-[oklch(0.50_0.02_55)]">
              From weights to deployment to streaming inference — one secure, org-scoped workspace for the entire model lifecycle.
              Upload, detect, plan, deploy, and stream — fully observable at every step.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to={user ? '/dashboard' : '/login'}>
                <Button size="lg" className="h-10 rounded-xl bg-[oklch(0.58_0.14_35)] px-6 text-white hover:bg-[oklch(0.52_0.14_35)] shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]">
                  {user ? 'Open console →' : 'Enter console →'}
                </Button>
              </Link>
              <a href="/openapi.yaml" target="_blank" rel="noreferrer">
                <Button size="lg" variant="outline" className="h-10 rounded-xl bg-white">
                  <span className="font-mono text-xs">API Docs</span>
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
                  <div className="mt-1.5 font-mono text-xs text-[oklch(0.50_0.02_55)]">70B · Ready</div>
                </div>
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { k: 'Models', v: '1', sub: 'Active' },
                    { k: 'Deployments', v: '0', sub: 'Running' },
                    { k: 'Inference', v: 'Live', sub: 'Streaming' },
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
                    <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">Ready → Streaming</span>
                    <span className="ml-auto rounded-full bg-zinc-900 px-2 py-0.5 font-mono text-xs text-white">Live</span>
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-900 p-3 font-mono text-xs leading-5 text-zinc-100">
                  <div className="text-zinc-400"># lifecycle</div>
                  <div>Upload → Detect → Validate → Deploy</div>
                  <div>Streaming inference in seconds</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* lifecycle */}
        <div className="space-y-6 border-t border-[oklch(0.92_0.01_75)] pt-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-['Source_Serif_4'] text-2xl font-bold tracking-tight text-[oklch(0.21_0.015_55)]">One path, fully observable</h2>
            <p className="max-w-[55ch] font-mono text-xs leading-5 text-[oklch(0.50_0.02_55)]">Each stage is observable — clear status, clear handoff, full lineage.</p>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white p-5 shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
              <div className="font-mono text-xs font-medium tracking-wide text-[oklch(0.58_0.14_35)]">Model</div>
              <div className="mt-2 font-['Source_Serif_4'] text-balance text-lg font-bold leading-none tracking-tight">Weights → Version</div>
              <p className="mt-2 text-sm leading-6 text-[oklch(0.50_0.02_55)]">Upload once, detect architecture automatically, track validation to ready.</p>
              <div className="mt-4 flex flex-wrap gap-1.5 font-mono text-xs">
                {['upload', 'detect', 'validate', 'ready'].map((s, i) => (
                  <span key={s} className="inline-flex items-center gap-1.5">
                    <span className={i < 3 ? 'rounded-full bg-[oklch(0.62_0.07_145)] px-2 py-1 text-white' : 'rounded-full border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-2 py-1'}>{s}</span>
                    {i < 3 && <span className="text-[oklch(0.92_0.01_75)]">→</span>}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-5">
              <div className="font-mono text-xs font-medium tracking-wide text-[oklch(0.58_0.14_35)]">Deploy</div>
              <div className="mt-2 font-['Source_Serif_4'] text-lg font-bold leading-none tracking-tight">Sizing → Ready</div>
              <p className="mt-2 text-sm leading-6 text-[oklch(0.50_0.02_55)]">Right-size automatically, deploy with confidence, scale on demand.</p>
              <div className="mt-4 rounded-xl border border-[oklch(0.88_0.01_75)] bg-white p-3">
                <div className="flex items-center justify-between font-mono text-xs text-[oklch(0.50_0.02_55)]">
                  <span>creating</span> <span>provisioning</span> <span>loading</span> <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-white">ready</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-[oklch(0.92_0.01_75)]">
                  <div className="h-1.5 w-full rounded-full bg-[oklch(0.58_0.14_35)]" />
                </div>
                <div className="mt-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">Auto-scale to zero when idle · Instant warm-up</div>
              </div>
            </div>

            <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white p-5 shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
              <div className="font-mono text-xs font-medium tracking-wide text-[oklch(0.58_0.14_35)]">Training</div>
              <div className="mt-2 font-['Source_Serif_4'] text-balance text-lg font-bold leading-none tracking-tight">Dataset → Model → Optimize</div>
              <p className="mt-2 text-sm leading-6 text-[oklch(0.50_0.02_55)]">Curate datasets, run training jobs, optimize for deployment — full lineage preserved.</p>
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-2 font-mono text-xs">
                  <span>Datasets</span> <span className="text-[oklch(0.50_0.02_55)]">Curated</span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-zinc-900 px-3 py-2 font-mono text-xs text-white">
                  <span>Training jobs</span> <span className="text-zinc-400">Managed</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-3 py-2 font-mono text-xs">
                  <span>Optimization</span> <span className="text-[oklch(0.50_0.02_55)]">Quantized</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* capabilities */}
        <div className="mt-8 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white p-5">
            <div className="font-['Source_Serif_4'] text-base font-bold tracking-tight">Secure by design</div>
            <p className="mt-2 text-sm leading-6 text-[oklch(0.50_0.02_55)]">
              Console access is session-secured. Inference is key-authenticated — isolated, auditable, and revocable. Real-time streaming for instant interaction.
            </p>
            <div className="mt-4 overflow-auto rounded bg-zinc-900 p-3 font-mono text-xs leading-5 text-zinc-100">
              <div className="text-zinc-400"># inference — streaming</div>
              <div>curl -H &quot;Authorization: Bearer sk-...&quot; \</div>
              <div>&nbsp;&nbsp;https://api.example.com/v1/chat/completions \</div>
              <div>&nbsp;&nbsp;-d &apos;&#123;&quot;model&quot;: &quot;my-deployment&quot;, &quot;stream&quot;: true&#125;&apos;</div>
            </div>
          </div>
          <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-5">
            <div className="font-['Source_Serif_4'] text-base font-bold tracking-tight">GPU · Billing · Observability</div>
            <p className="mt-2 text-sm leading-6 text-[oklch(0.50_0.02_55)]">Transparent pricing, detailed usage tracking, and full observability — all org-scoped.</p>
            <div className="mt-4 grid gap-3">
              <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-3">
                <div className="font-mono text-xs text-[oklch(0.50_0.02_55)]">GPU Catalog — on-demand capacity</div>
                <div className="mt-2 flex gap-2 font-mono text-xs">
                  <span className="rounded-full bg-zinc-900 px-2 py-1 text-white">A100-80GB</span>
                  <span className="rounded-full border bg-white px-2 py-1">H100-80GB</span>
                  <span className="rounded-full border bg-white px-2 py-1">L40S</span>
                </div>
              </div>
              <div className="rounded-xl bg-zinc-900 p-3 font-mono text-xs leading-5 text-zinc-100">
                <div>Usage tracking per org · per day</div>
                <div>Billing and observability — real-time</div>
              </div>
            </div>
          </div>
        </div>

        {/* final cta */}
        <div className="mt-8 rounded-[24px] border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-['Source_Serif_4'] text-xl font-bold tracking-tight">Ready to ship your model?</div>
              <p className="mt-1 max-w-[55ch] text-sm leading-6 text-[oklch(0.50_0.02_55)]">Start in minutes. Secure by default, production-ready from day one — trusted by teams shipping to production.</p>
            </div>
            <div className="flex gap-3">
              <Link to={user ? '/dashboard' : '/login'}>
                <Button size="lg" className="h-10 rounded-xl bg-[oklch(0.58_0.14_35)] px-6 text-white hover:bg-[oklch(0.52_0.14_35)] shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]">
                  Enter console
                </Button>
              </Link>
              <Link to="/register">
                <Button size="lg" variant="outline" className="h-10 rounded-xl bg-white">Create account</Button>
              </Link>
            </div>
          </div>
        </div>

        <footer className="mt-10 border-t border-[oklch(0.92_0.01_75)] pt-6 font-mono text-xs leading-5 text-[oklch(0.50_0.02_55)]">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span>© 2026 InferenceAndTrain · Secure · Reliable · Production-grade</span>
            <span className="text-[oklch(0.92_0.01_75)]">·</span>
            <a href="/openapi.yaml" className="underline decoration-[oklch(0.92_0.01_75)] underline-offset-2 hover:decoration-[oklch(0.50_0.02_55)]">API Docs</a>
          </div>
        </footer>
      </main>
    </div>
  )
}
