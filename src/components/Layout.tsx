import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/stores/auth'
import { useOrg } from '@/stores/org'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { HealthProbe } from '@/components/HealthProbe'
import { IconButton } from '@/components/ui/icon-button'
import { CommandPalette } from '@/components/CommandPalette'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { NAV_ITEMS } from '@/lib/nav'
import { cn } from '@/lib/utils'
import { MoreHorizontal, X } from 'lucide-react'

const nav = NAV_ITEMS

const dashboardNav = nav[0]!
const byTo: Record<string, (typeof nav)[number]> = Object.fromEntries(nav.map((n) => [n.to, n]))
const railGroups: { heading: string; items: typeof nav }[] = [
  {
    heading: '构建 Build',
    items: ['/models', '/datasets'].map((to) => byTo[to]!).filter(Boolean) as typeof nav,
  },
  {
    heading: '运行 Operate',
    items: ['/deployments', '/playground', '/gpu', '/quantization', '/training']
      .map((to) => byTo[to]!)
      .filter(Boolean) as typeof nav,
  },
  {
    heading: '治理 Govern',
    items: ['/keys', '/billing', '/observability'].map((to) => byTo[to]!).filter(Boolean) as typeof nav,
  },
]

// commandcode sharp nav — 0 radius, hairline
const pillLinkBase =
  'inline-flex h-7 items-center border border-transparent px-3 text-xs font-medium tracking-tight motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint'
const pillRailBase =
  'flex h-8 items-center justify-between border border-transparent px-3 text-xs font-medium tracking-tight motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint'

export function Layout() {
  const { user, logout } = useAuth()
  const { orgs, activeOrgId, switchOrg, createOrg, refresh } = useOrg()
  const [newOrg, setNewOrg] = useState('')
  const [creating, setCreating] = useState(false)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    void refresh()
  }, [refresh])

  const active = orgs.find((o) => o.id === activeOrgId)

  // Mobile: 5 primary by nav order (slice 0-5) + More drawer for remaining 6
  const mobilePrimary = nav.slice(0, 5)
  const mobileOverflow = nav.slice(5)

  return (
    <div className="min-h-screen bg-surface-blueprint text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-control focus:bg-ink focus:px-4 focus:py-2 focus:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint"
      >
        跳至主内容
      </a>

      {/* header — commandcode sharp 56px hairline, no pill blur */}
      <header className="sticky top-0 z-40 flex h-14 items-center border-b border-blueprint bg-surface-blueprint">
        <div className="mx-auto flex w-full max-w-[1189px] items-center gap-4 px-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-7 w-7 items-center justify-center border border-blueprint bg-ink font-mono text-xs font-bold tracking-widest text-white">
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
                className="inline-flex items-center gap-1.5 border border-blueprint bg-surface-blueprint px-2.5 py-1 font-mono text-xs text-ink-muted"
              >
                <span className="h-1.5 w-1.5 rounded-none bg-venom" aria-hidden="true" /> 当前组织
              </span>
              <span className="font-mono text-xs text-ink-muted">{active.name}</span>
              <span className="font-mono text-xs text-ink-muted opacity-30" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-xs text-ink-muted">{active.id.slice(0, 8)}…</span>
            </div>
          )}

          {/* header inner nav — commandcode sharp text links, not pills */}
          <nav aria-label="顶部主导航" className="hidden items-center gap-1 xl:flex">
            {nav.slice(0, 5).map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/dashboard' || n.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'inline-flex h-7 items-center border border-transparent px-3 font-mono text-xs font-medium tracking-wide motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint',
                    isActive ? 'border-ink bg-ink text-white' : 'text-ink-muted hover:border-blueprint hover:text-ink',
                  )
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2.5">
            <ThemeToggle />
            <CommandPalette />
            <select
              value={activeOrgId ?? ''}
              onChange={(e) => switchOrg(e.target.value)}
              className="h-8 border border-blueprint bg-surface-blueprint px-3 font-mono text-xs text-ink hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint"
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
                className="h-8 w-32 border-blueprint bg-surface-blueprint font-mono text-xs placeholder:text-ink-muted hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint focus-visible:border-ink"
                aria-label="新建组织名"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!newOrg.trim() || creating}
                className="h-8 border border-ink bg-ink px-4 font-mono text-xs text-white hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint dark:bg-white dark:text-background dark:hover:bg-white/90"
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
              className="h-8 border border-transparent font-mono text-xs text-ink-muted hover:border-blueprint hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint"
            >
              退出
            </Button>
          </div>
        </div>
      </header>

      {/* outer blueprint shell — border-blueprint max-w-[1189px], gap-px bg-border-blueprint between sections */}
      <div className="mx-auto flex w-full max-w-[1189px] gap-px bg-border-blueprint border-x border-b border-border-blueprint max-lg:border-x-0 max-lg:border-b-0">
        {/* rail — commandcode sharp list, no pills */}
        <aside className="hidden w-[220px] shrink-0 border-r border-blueprint bg-surface-blueprint lg:block" aria-label="侧边栏">
          <nav className="sticky top-14 max-h-[calc(100vh-56px)] overflow-y-auto p-3" aria-label="桌面侧边栏导航">
            <div className="space-y-4">
              {/* 总览 */}
              <div className="space-y-1">
                <NavLink
                  to={dashboardNav.to}
                  end
                  className={({ isActive }) =>
                    cn(
                      pillRailBase,
                      isActive ? 'border-ink bg-ink text-white' : 'text-ink-muted hover:border-blueprint hover:text-ink',
                    )
                  }
                >
                  <span className="font-medium tracking-tight">{dashboardNav.label}</span>
                  <span className="font-mono text-xs tracking-wide opacity-60">{dashboardNav.sub}</span>
                </NavLink>
              </div>

              <div className="h-px bg-border-blueprint" aria-hidden="true" />

              {railGroups.map((group) => (
                <div key={group.heading} className="space-y-2">
                  <div className="px-2 py-1 font-mono text-xs tracking-wide text-ink-muted">{group.heading}</div>
                  <div className="space-y-1">
                    {group.items.map((n) => (
                      <NavLink
                        key={n.to}
                        to={n.to}
                        end={n.to === '/'}
                        className={({ isActive }) =>
                          cn(
                            pillRailBase,
                            isActive ? 'border-ink bg-ink text-white' : 'text-ink-muted hover:border-blueprint hover:text-ink',
                          )
                        }
                      >
                        <span className="font-medium tracking-tight">{n.label}</span>
                        <span className="font-mono text-xs tracking-wide opacity-60">{n.sub}</span>
                      </NavLink>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </nav>
        </aside>

        {/* main — no legacy rounded-2xl shadow-paper outside grid; content inherits blueprint surface */}
        <main
          id="main"
          tabIndex={-1}
          className="min-w-0 flex-1 bg-surface-blueprint p-5 pb-16 outline-none focus-visible:ring-2 focus-visible:ring-venom sm:p-6 lg:pb-6"
          aria-label="主内容"
        >
          <div key={location.pathname} className="motion-route">
            <Outlet />
          </div>
          <div className="mt-6 flex flex-wrap gap-2 font-mono text-xs text-ink-muted">
            <span className="border border-blueprint bg-surface-blueprint px-2.5 py-1">
              Org-isolated <span aria-hidden="true">·</span> Secure
            </span>
            <span className="border border-blueprint bg-surface-blueprint px-2.5 py-1">
              Models <span aria-hidden="true">·</span> Deployments <span aria-hidden="true">·</span> Training
            </span>
          </div>
        </main>
      </div>

      {/* bottom bar — fixed bottom-0 lg:hidden, pill nav h-9 rounded-full hover:bg-ink/[0.06] active:bg-ink text-white */}
      <nav
        aria-label="移动端底部导航"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-border-blueprint bg-surface-blueprint lg:hidden"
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
                    pillLinkBase + ' whitespace-nowrap px-3 py-1.5',
                    isActive
                      ? 'border-ink bg-ink text-white'
                      : 'border-blueprint bg-surface-blueprint text-ink hover:border-ink',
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
              className="border border-blueprint bg-surface-blueprint text-ink hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            {mobileMoreOpen && (
              <div className="absolute bottom-full right-0 mb-2 flex min-w-[160px] flex-col gap-1 border border-blueprint bg-surface-blueprint p-1 shadow-none">
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="font-mono text-xs tracking-wide text-ink-muted">更多</span>
                  <IconButton
                    aria-label="关闭更多导航"
                    onClick={() => setMobileMoreOpen(false)}
                    size="sm"
                    className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </IconButton>
                </div>
                <div className="h-px bg-border-blueprint" aria-hidden="true" />
                {mobileOverflow.map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    onClick={() => setMobileMoreOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex h-8 items-center border px-3 font-mono text-xs font-medium tracking-wide motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint',
                        isActive ? 'border-ink bg-ink text-white' : 'border-blueprint bg-surface-blueprint text-ink hover:border-ink',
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
            className="pointer-events-none absolute right-12 top-0 h-full w-8 bg-gradient-to-l from-surface-blueprint to-transparent"
          />
        </div>
      </nav>
    </div>
  )
}
