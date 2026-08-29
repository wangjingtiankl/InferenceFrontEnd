import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { useOrg } from '@/stores/org'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { HealthProbe } from '@/components/HealthProbe'
import { IconButton } from '@/components/ui/icon-button'
import { cn } from '@/lib/utils'
import { MoreHorizontal, X } from 'lucide-react'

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

  // Mobile: 5 primary by nav order (slice 0-5) + More drawer for remaining 6
  const mobilePrimary = nav.slice(0, 5)
  const mobileOverflow = nav.slice(5)

  return (
    <div className="min-h-screen bg-surface-sunken text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-control focus:bg-clay focus:px-4 focus:py-2 focus:text-white focus:shadow-clay-glow focus:outline-none"
      >
        跳至主内容
      </a>

      {/* header — single sticky row; org context inline with tooltip not second bar */}
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
        <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] bg-clay font-mono text-xs font-bold tracking-widest text-white">
              IA
            </span>
            <div className="leading-none">
              <div className="font-serif text-[14.5px] font-bold tracking-tight">InferenceAndTrain</div>
              <div className="font-mono text-xs tracking-wide text-ink-muted">Enterprise LLM Platform</div>
            </div>
            <span className="ml-2 hidden sm:inline-flex">
              <HealthProbe />
            </span>
          </div>

          {active && (
            <div className="hidden items-center gap-2 lg:inline-flex">
              <span
                title="Org-isolated workspace"
                className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface-sunken px-2.5 py-1 font-mono text-xs text-ink-muted"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-sage" aria-hidden="true" /> 当前组织
              </span>
              <span className="font-mono text-xs text-ink-muted">{active.name}</span>
              <span className="font-mono text-xs text-ink-muted opacity-30" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-xs text-ink-muted">{active.id.slice(0, 8)}…</span>
            </div>
          )}

          <div className="ml-auto flex items-center gap-2.5">
            <select
              value={activeOrgId ?? ''}
              onChange={(e) => switchOrg(e.target.value)}
              className="h-9 rounded-xl border border-line bg-surface px-3 text-sm hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus:border-clay"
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
                className="h-9 w-32 rounded-xl border-line bg-surface font-mono text-sm hover:bg-surface-sunken focus-visible:ring-clay focus-visible:border-clay"
                aria-label="新建组织名"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!newOrg.trim() || creating}
                className="rounded-xl bg-ink text-white hover:bg-ink/90"
              >
                创建
              </Button>
            </form>
            <div className="hidden text-sm text-ink-muted sm:block">{user?.email}</div>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await logout()
                navigate('/login')
              }}
              className="rounded-xl text-ink-muted hover:bg-surface-sunken hover:text-ink"
            >
              退出
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px] gap-8 px-4 py-6">
        {/* rail — desktop lg:block */}
        <aside className="hidden w-[220px] shrink-0 lg:block" aria-label="侧边栏">
          <nav className="sticky top-[64px]" aria-label="桌面侧边栏导航">
            <div className="rounded-card border border-line bg-surface p-2 shadow-paper">
              <div className="px-3 pb-2 pt-1">
                <div className="font-mono text-xs font-bold tracking-wide text-ink-muted">导航</div>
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
                        ? 'bg-clay text-white shadow-clay-glow'
                        : 'text-ink-subtle hover:bg-surface-sunken hover:text-ink',
                    )
                  }
                >
                  <span className="font-medium tracking-tight">{dashboardNav.label}</span>
                  <span className="font-mono text-xs tracking-wide opacity-60">{dashboardNav.sub}</span>
                </NavLink>
              </div>

              <div className="mx-2 my-3 h-px bg-line" aria-hidden="true" />

              {railGroups.map((group, idx) => (
                <div key={group.heading}>
                  <div className="px-3 py-1 font-mono text-xs tracking-wide text-ink-muted">{group.heading}</div>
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
                              ? 'bg-clay text-white shadow-clay-glow'
                              : 'text-ink-subtle hover:bg-surface-sunken hover:text-ink',
                          )
                        }
                      >
                        <span className="font-medium tracking-tight">{n.label}</span>
                        <span className="font-mono text-xs tracking-wide opacity-60">{n.sub}</span>
                      </NavLink>
                    ))}
                  </div>
                  {idx < railGroups.length - 1 && <div className="mx-2 my-3 h-px bg-line" aria-hidden="true" />}
                </div>
              ))}
            </div>
          </nav>
        </aside>

        {/* main — very light content area (bg-surface-sunken) with white cards + paper shadow */}
        <main
          id="main"
          tabIndex={-1}
          className="min-w-0 flex-1 pb-16 outline-none focus-visible:ring-2 focus-visible:ring-clay lg:pb-0"
          aria-label="主内容"
        >
          <div className="rounded-[24px] border border-line bg-surface p-5 shadow-paper-lg sm:p-6">
            <Outlet />
          </div>
          <div className="mt-4 flex flex-wrap gap-2 font-mono text-xs text-ink-muted">
            <span className="rounded-full border border-line bg-surface px-2.5 py-1">
              Org-isolated <span aria-hidden="true">·</span> Secure
            </span>
            <span className="rounded-full border border-line bg-surface-sunken px-2.5 py-1">
              Models <span aria-hidden="true">·</span> Deployments <span aria-hidden="true">·</span> Training
            </span>
          </div>
        </main>
      </div>

      {/* bottom bar — fixed bottom-0 lg:hidden, 5 primary + More drawer, no snap-mandatory, with fade hint */}
      <nav
        aria-label="移动端底部导航"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-surface lg:hidden"
      >
        <div className="relative flex items-center gap-1 px-2 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <div className="flex flex-1 items-center gap-1 overflow-x-auto pr-2">
            {mobilePrimary.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-medium transition-colors',
                    isActive
                      ? 'bg-clay text-white'
                      : 'border border-line bg-surface-sunken text-ink',
                  )
                }
              >
                {n.label}
              </NavLink>
            ))}
          </div>

          <div className="relative flex shrink-0 items-center">
            <IconButton
              aria-label="更多导航"
              aria-expanded={mobileMoreOpen}
              onClick={() => setMobileMoreOpen((v) => !v)}
              className="border border-line bg-surface text-ink hover:bg-surface-sunken"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            {mobileMoreOpen && (
              <div className="absolute bottom-full right-0 mb-2 flex min-w-[160px] flex-col gap-1 rounded-card border border-line bg-surface p-1 shadow-paper">
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="font-mono text-xs tracking-wide text-ink-muted">更多</span>
                  <IconButton aria-label="关闭更多导航" onClick={() => setMobileMoreOpen(false)} size="sm">
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </IconButton>
                </div>
                <div className="h-px bg-line" aria-hidden="true" />
                {mobileOverflow.map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    onClick={() => setMobileMoreOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'rounded-xl px-3 py-2 text-xs font-medium',
                        isActive ? 'bg-clay text-white' : 'border border-line bg-surface-sunken text-ink',
                      )
                    }
                  >
                    {n.label} <span aria-hidden="true">·</span> {n.sub}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-12 top-0 h-full w-8 bg-gradient-to-l from-surface to-transparent"
          />
        </div>
      </nav>
    </div>
  )
}
