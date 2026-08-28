import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/stores/auth'
import { useOrg } from '@/stores/org'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { HealthProbe } from '@/components/HealthProbe'
import { cn } from '@/lib/utils'
import { apiFetch } from '@/lib/api'

const nav = [
  { to: '/dashboard', label: '总览', sub: 'Dashboard' },
  { to: '/models', label: '模型', sub: 'Models' },
  { to: '/deployments', label: '部署', sub: 'Deployments' },
  { to: '/playground', label: '演练场', sub: 'Playground' },
  { to: '/datasets', label: '数据集', sub: 'Datasets' },
  { to: '/training', label: '训练', sub: 'Training' },
  { to: '/quantization', label: '量化', sub: 'Quantization' },
  { to: '/gpu', label: '算力市场', sub: 'GPU Catalog' },
  { to: '/keys', label: '密钥', sub: 'API Keys' },
  { to: '/billing', label: '账单', sub: 'Billing' },
  { to: '/observability', label: '观测', sub: 'Observability' },
]

const dashboardNav = nav[0]!
const railGroups: { heading: string; items: typeof nav }[] = [
  {
    heading: '构建 Build',
    items: [
      { to: '/models', label: '模型', sub: 'Models' },
      { to: '/datasets', label: '数据集', sub: 'Datasets' },
    ],
  },
  {
    heading: '运行 Operate',
    items: [
      { to: '/deployments', label: '部署', sub: 'Deployments' },
      { to: '/playground', label: '演练场', sub: 'Playground' },
      { to: '/gpu', label: '算力市场', sub: 'GPU Catalog' },
      { to: '/quantization', label: '量化', sub: 'Quantization' },
      { to: '/training', label: '训练', sub: 'Training' },
    ],
  },
  {
    heading: '治理 Govern',
    items: [
      { to: '/keys', label: '密钥', sub: 'API Keys' },
      { to: '/billing', label: '账单', sub: 'Billing' },
      { to: '/observability', label: '观测', sub: 'Observability' },
    ],
  },
]

function extractModels(raw: unknown): { id: string; name?: string; defaultVersionId?: string | null }[] {
  if (Array.isArray(raw)) return raw as never[]
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>
    if (Array.isArray(o.models)) return o.models as never[]
    if (Array.isArray(o.data)) {
      // data may be Model[] or { models: Model[] }
      const d = o.data as unknown
      if (Array.isArray(d)) return d as never[]
      if (d && typeof d === 'object' && Array.isArray((d as Record<string, unknown>).models))
        return (d as Record<string, unknown>).models as never[]
    }
    const nested = o.data as Record<string, unknown> | undefined
    if (nested && Array.isArray(nested.models)) return nested.models as never[]
    if (nested && Array.isArray(nested.data)) return nested.data as never[]
  }
  return []
}

function unwrapVersions(raw: unknown): { id: string; tag?: string | null; lifecycleState?: string; detectionResult?: unknown }[] {
  if (Array.isArray(raw)) return raw as never[]
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>
    if (Array.isArray(o.versions)) return o.versions as never[]
    if (Array.isArray(o.data)) {
      const d = o.data as unknown
      if (Array.isArray(d)) return d as never[]
      if (d && typeof d === 'object' && Array.isArray((d as Record<string, unknown>).versions))
        return (d as Record<string, unknown>).versions as never[]
    }
    const nested = o.data as Record<string, unknown> | undefined
    if (nested && Array.isArray(nested.versions)) return nested.versions as never[]
  }
  return []
}

export function Layout() {
  const { user, logout } = useAuth()
  const { orgs, activeOrgId, switchOrg, createOrg, refresh } = useOrg()
  const [newOrg, setNewOrg] = useState('')
  const [creating, setCreating] = useState(false)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    void refresh()
  }, [refresh])

  const active = orgs.find((o) => o.id === activeOrgId)

  const latestVersionQuery = useQuery({
    queryKey: ['latest-version', activeOrgId],
    enabled: !!activeOrgId,
    retry: 1,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      // 1) list models
      const raw = await apiFetch<unknown>('/models', { orgId: activeOrgId ?? undefined })
      const models = extractModels(raw)
      if (!models.length) return null
      const first = models[0] as { id: string; name?: string }
      // 2) try versions sub-resource; if missing or empty fallback to model itself
      try {
        const vraw = await apiFetch<unknown>(`/models/${first.id}/versions`, {
          orgId: activeOrgId ?? undefined,
        })
        const versions = unwrapVersions(vraw)
        if (versions.length) return { model: first, version: versions[0] }
        return { model: first, version: null }
      } catch {
        return { model: first, version: null }
      }
    },
  })

  const mobileHidden = ['/billing', '/observability']
  const mobilePrimary = nav.filter((n) => !mobileHidden.includes(n.to))
  const mobileOverflow = nav.filter((n) => mobileHidden.includes(n.to))

  return (
    <div className="min-h-screen bg-[oklch(1_0_0)] text-[oklch(0.21_0.015_55)]">
      {/* header — single sticky row; org context inline with tooltip not second bar */}
      <header className="sticky top-0 z-40 border-b border-[oklch(0.92_0.01_75)] bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
        <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] bg-[oklch(0.58_0.14_35)] font-mono text-xs font-bold tracking-widest text-white">
              IA
            </span>
            <div className="leading-none">
              <div className="font-serif text-[14.5px] font-bold tracking-tight">InferenceAndTrain</div>
              <div className="font-mono text-xs tracking-wide text-[oklch(0.50_0.02_55)]">
                模型有血缘 · 档案可溯
              </div>
            </div>
            <Badge
              variant="outline"
              className="ml-2 hidden rounded-full border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-2 py-0 font-mono text-xs tracking-wide text-[oklch(0.50_0.02_55)] sm:inline-flex"
            >
              02 纸张 · 已定版
            </Badge>
            <span className="ml-2 hidden sm:inline-flex">
              <HealthProbe />
            </span>
          </div>

          {active && (
            <div className="hidden items-center gap-2 lg:inline-flex">
              <span
                title="所有请求追加 ?orgId= — 跨组织 404 而非 403"
                className="inline-flex cursor-help items-center gap-1.5 rounded-full border border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] px-2.5 py-1 font-mono text-xs text-[oklch(0.50_0.02_55)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.62_0.07_145)]" /> 当前组织
              </span>
              <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">{active.name}</span>
              <span className="font-mono text-xs text-[oklch(0.85_0.01_75)]">·</span>
              <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">{active.id}</span>
              <span className="group relative inline-flex">
                <span
                  title="所有请求追加 ?orgId= — 跨组织 404 而非 403"
                  className="inline-flex h-5 w-5 cursor-help items-center justify-center rounded-full border border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] font-mono text-[10px] leading-none text-[oklch(0.50_0.02_55)] hover:bg-white"
                >
                  i
                </span>
                <span className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-[oklch(0.21_0.015_55)] px-2 py-1 font-mono text-xs text-white shadow group-hover:block">
                  所有请求追加 ?orgId= — 跨组织 404 而非 403
                </span>
              </span>
            </div>
          )}

          <div className="ml-auto flex items-center gap-2.5">
            <select
              value={activeOrgId ?? ''}
              onChange={(e) => switchOrg(e.target.value)}
              className="h-9 rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-3 text-sm hover:bg-[oklch(0.98_0.012_75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)] focus:border-[oklch(0.58_0.14_35)]"
              aria-label="选择组织"
            >
              <option value="" disabled>
                {orgs.length ? '选择组织…' : '暂无组织'}
              </option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id} title={o.id}>
                  {o.name} ({o.id.slice(0, 8)})
                </option>
              ))}
            </select>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newOrg.trim()) return
                setCreating(true)
                try {
                  await createOrg(newOrg.trim())
                  setNewOrg('')
                } finally {
                  setCreating(false)
                }
              }}
              className="hidden items-center gap-1 md:flex"
            >
              <Input
                placeholder="新建组织"
                value={newOrg}
                onChange={(e) => setNewOrg(e.target.value)}
                className="h-9 w-32 rounded-xl border-[oklch(0.92_0.01_75)] bg-white font-mono text-sm hover:bg-[oklch(0.98_0.012_75)] focus-visible:ring-[oklch(0.58_0.14_35)] focus-visible:border-[oklch(0.58_0.14_35)]"
                aria-label="新建组织名"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!newOrg.trim() || creating}
                className="rounded-xl bg-[oklch(0.21_0.015_55)] text-white hover:bg-[oklch(0.16_0.015_55)]"
              >
                创建
              </Button>
            </form>
            <div className="hidden text-sm text-[oklch(0.50_0.02_55)] sm:block">{user?.email}</div>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await logout()
                navigate('/login')
              }}
              className="rounded-xl text-[oklch(0.50_0.02_55)] hover:bg-[oklch(0.98_0.012_75)] hover:text-[oklch(0.21_0.015_55)]"
            >
              退出
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px] gap-8 px-4 py-6">
        {/* rail — desktop lg:block rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white p-2 shadow-[0_4px_16px_oklch(0_0_0/0.04)] */}
        <aside className="hidden w-[220px] shrink-0 lg:block">
          <nav className="sticky top-[64px]">
            <div className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white p-2 shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
              <div className="px-3 pb-2 pt-1">
                <div className="font-mono text-xs font-bold tracking-[0.14em] text-[oklch(0.50_0.02_55)]">
                  导航
                </div>
              </div>

              {/* 总览 standalone */}
              <div className="space-y-1">
                <NavLink
                  to={dashboardNav.to}
                  end
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors',
                      isActive
                        ? 'bg-[oklch(0.58_0.14_35)] text-white shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]'
                        : 'text-[oklch(0.42_0.015_55)] hover:bg-[oklch(0.98_0.012_75)] hover:text-[oklch(0.21_0.015_55)]',
                    )
                  }
                >
                  <span className="font-medium tracking-tight">{dashboardNav.label}</span>
                  <span className="font-mono text-xs tracking-wide opacity-60">{dashboardNav.sub}</span>
                </NavLink>
              </div>

              <div className="mx-2 my-3 h-px bg-[oklch(0.92_0.01_75)]" />

              {railGroups.map((group, idx) => (
                <div key={group.heading}>
                  <div className="px-3 py-1 font-mono text-xs tracking-[0.14em] text-[oklch(0.50_0.02_55)]">
                    {group.heading}
                  </div>
                  <div className="space-y-1">
                    {group.items.map((n) => (
                      <NavLink
                        key={n.to}
                        to={n.to}
                        end={n.to === '/'}
                        className={({ isActive }) =>
                          cn(
                            'group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors',
                            isActive
                              ? 'bg-[oklch(0.58_0.14_35)] text-white shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]'
                              : 'text-[oklch(0.42_0.015_55)] hover:bg-[oklch(0.98_0.012_75)] hover:text-[oklch(0.21_0.015_55)]',
                          )
                        }
                      >
                        <span className="font-medium tracking-tight">{n.label}</span>
                        <span className="font-mono text-xs tracking-wide opacity-60">{n.sub}</span>
                      </NavLink>
                    ))}
                  </div>
                  {idx < railGroups.length - 1 && (
                    <div className="mx-2 my-3 h-px bg-[oklch(0.92_0.01_75)]" />
                  )}
                </div>
              ))}

              <div className="mx-2 my-3 h-px bg-[oklch(0.92_0.01_75)]" />

              {/* live version card — replaces hard-coded mock */}
              <div className="rounded-xl bg-[oklch(0.98_0.012_75)] p-3">
                <div className="font-mono text-xs font-bold tracking-wide text-[oklch(0.50_0.02_55)]">
                  最新版本
                </div>
                <div className="mt-2">
                  {latestVersionQuery.isLoading ? (
                    <div className="rounded-xl border border-[oklch(0.88_0.01_75)] bg-white p-2.5">
                      <div className="h-3 w-24 animate-pulse rounded bg-[oklch(0.92_0.01_75)]" />
                      <div className="mt-2 h-1 rounded-full bg-[oklch(0.92_0.01_75)]" />
                      <div className="mt-2 h-3 w-20 animate-pulse rounded bg-[oklch(0.92_0.01_75)]" />
                    </div>
                  ) : latestVersionQuery.data?.version ? (
                    <div className="rounded-xl border border-[oklch(0.88_0.01_75)] bg-white p-2.5">
                      <div className="truncate font-mono text-xs font-bold">
                        {(latestVersionQuery.data.version.id as string).slice(0, 12)}
                        {(latestVersionQuery.data.version.tag
                          ? ` · ${latestVersionQuery.data.version.tag}`
                          : '') as string}
                      </div>
                      <div className="mt-1 h-1 rounded-full bg-[oklch(0.62_0.07_145)]" />
                      <div className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">
                        {latestVersionQuery.data.model.name ?? latestVersionQuery.data.model.id.slice(0, 8)} ·{' '}
                        {latestVersionQuery.data.version.lifecycleState ?? '可用'}
                      </div>
                    </div>
                  ) : latestVersionQuery.data?.model ? (
                    <div className="rounded-xl border border-[oklch(0.88_0.01_75)] bg-white p-2.5">
                      <div className="truncate font-mono text-xs font-bold">
                        {latestVersionQuery.data.model.id.slice(0, 12)}
                      </div>
                      <div className="mt-1 h-1 rounded-full bg-[oklch(0.62_0.07_145)]" />
                      <div className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">
                        {latestVersionQuery.data.model.name ?? '模型'} · 暂无版本详情
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-white p-2.5 text-center font-mono text-xs text-[oklch(0.50_0.02_55)]">
                      暂无版本
                    </div>
                  )}
                </div>
                <div className="mt-2 font-mono text-xs leading-4 text-[oklch(0.50_0.02_55)]">
                  模型 → <span className="font-semibold text-[oklch(0.21_0.015_55)]">检测 5 级回退</span> → 估算 →
                  部署
                </div>
              </div>

              <div className="pt-3 text-xs text-[oklch(0.50_0.02_55)]">
                <div>
                  API:{' '}
                  <code className="font-mono text-[oklch(0.21_0.015_55)]">
                    {(import.meta.env.VITE_API_BASE as string | undefined) || '同源 :5173→:3000'}
                  </code>
                </div>
                <div className="mt-1 flex gap-2 font-mono">
                  <a
                    href="/ready"
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-[oklch(0.88_0.01_75)] underline-offset-2 hover:decoration-[oklch(0.58_0.14_35)]"
                  >
                    /ready
                  </a>
                  <span>·</span>
                  <a
                    href="/health"
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-[oklch(0.88_0.01_75)] underline-offset-2 hover:decoration-[oklch(0.58_0.14_35)]"
                  >
                    /health
                  </a>
                </div>
              </div>
            </div>
            <div className="mt-3 rounded-2xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3">
              <div className="font-serif text-xs font-bold">纸张已定版</div>
              <div className="mt-1 text-xs leading-5 text-[oklch(0.50_0.02_55)]">
                纯白 · 格线 · 衬线 + 等宽。黏土主色，鼠尾绿点缀。所有状态卡片皆为血缘档案。
              </div>
            </div>
          </nav>
        </aside>

        {/* main — max-w-[1440px] gap-8 px-4 py-6, featured strip rounded-[24px] border bg-white p-5 sm:p-6 shadow-[0_8px_24px_oklch(0_0_0/0.04)] */}
        <main className="min-w-0 flex-1 pb-16 lg:pb-0">
          <div className="rounded-[24px] border border-[oklch(0.92_0.01_75)] bg-white p-5 shadow-[0_8px_24px_oklch(0_0_0/0.04)] sm:p-6">
            <Outlet />
          </div>
          <div className="mt-4 flex flex-wrap gap-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">
            <span className="rounded-full border border-[oklch(0.92_0.01_75)] bg-white px-2.5 py-1">
              组织隔离 · <span className="font-bold text-[oklch(0.21_0.015_55)]">?orgId=</span>
            </span>
            <span className="rounded-full border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-2.5 py-1">
              14 架构 · 9 部署状态 · 10 训练状态
            </span>
            <span className="rounded-full bg-[oklch(0.58_0.14_35)] px-2.5 py-1 font-bold text-white">
              纸张 · 已定版
            </span>
          </div>
        </main>
      </div>

      {/* bottom bar — fixed bottom-0 lg:hidden, scroll-snap + 8 primary + overflow for Billing/Observability */}
      <nav className="fixed bottom-0 left-0 right-0 flex snap-x snap-mandatory items-center gap-1 overflow-x-auto scroll-smooth border-t border-[oklch(0.92_0.01_75)] bg-white px-2 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] lg:hidden">
        {mobilePrimary.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            className={({ isActive }) =>
              cn(
                'snap-start whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-medium transition-colors',
                isActive
                  ? 'bg-[oklch(0.58_0.14_35)] text-white'
                  : 'border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] text-[oklch(0.21_0.015_55)]',
              )
            }
          >
            {n.label}
          </NavLink>
        ))}
        <div className="relative ml-1 flex snap-start items-center">
          <button
            type="button"
            aria-expanded={mobileMoreOpen}
            aria-label="更多导航"
            onClick={() => setMobileMoreOpen((v) => !v)}
            className="whitespace-nowrap rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-3 py-2.5 text-xs font-medium text-[oklch(0.21_0.015_55)] hover:bg-[oklch(0.98_0.012_75)]"
          >
            …
          </button>
          {mobileMoreOpen && (
            <div className="absolute bottom-full right-0 mb-2 flex flex-col gap-1 rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-1 shadow-[0_4px_16px_oklch(0_0_0/0.08)]">
              {mobileOverflow.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  onClick={() => setMobileMoreOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium',
                      isActive
                        ? 'bg-[oklch(0.58_0.14_35)] text-white'
                        : 'border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] text-[oklch(0.21_0.015_55)]',
                    )
                  }
                >
                  {n.label} · {n.sub}
                </NavLink>
              ))}
            </div>
          )}
        </div>
      </nav>
    </div>
  )
}
