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
import { NAV_GROUPS, NAV_ITEMS } from '@/lib/nav'
import { cn } from '@/lib/utils'
import { MoreHorizontal, X } from 'lucide-react'

const nav = NAV_ITEMS

const dashboardNav = nav[0]!
const byTo: Record<string, (typeof nav)[number]> = Object.fromEntries(nav.map((n) => [n.to, n]))
const NAV_RECENT_KEY = 'nav_recent'
const HEADER_PRIMARY_TOS = ['/dashboard', '/models', '/deployments', '/playground', '/training'] as const
const MOBILE_OVERFLOW_TOS = ['/datasets', '/quantization', '/gpu', '/keys', '/billing', '/observability'] as const

// enterprise sharp nav — 0 radius, hairline #222225, indigo focus
const pillLinkBase =
  'inline-flex h-7 items-center border border-transparent px-3 font-mono text-xs font-medium tracking-tight motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]'
const pillRailBase =
  'flex h-8 items-center justify-between border border-transparent px-3 font-mono text-xs font-medium tracking-tight motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]'

export function Layout() {
  const { user, logout } = useAuth()
  const { orgs, activeOrgId, switchOrg, createOrg, refresh } = useOrg()
  const [newOrg, setNewOrg] = useState('')
  const [creating, setCreating] = useState(false)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const [recents, setRecents] = useState<string[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const raw = window.localStorage.getItem(NAV_RECENT_KEY)
      const parsed = raw ? (JSON.parse(raw) as string[]) : []
      const list = Array.isArray(parsed) ? parsed.filter((t) => t !== dashboardNav.to && byTo[t]).slice(0, 4) : []
      return list
    } catch {
      return []
    }
  })

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(NAV_RECENT_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as string[]
        if (Array.isArray(parsed) && parsed.length) {
          const filtered = parsed.filter((t) => t !== dashboardNav.to && byTo[t]).slice(0, 4)
          setRecents(filtered)
          if (filtered.length !== parsed.length || filtered.some((v, i) => v !== parsed[i])) {
            try {
              window.localStorage.setItem(NAV_RECENT_KEY, JSON.stringify(filtered))
            } catch {
              // ignore
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    const path = location.pathname
    const sorted = [...nav].sort((a, b) => b.to.length - a.to.length)
    const matched = sorted.find((n) => path === n.to || path.startsWith(`${n.to}/`))
    const to = matched ? matched.to : null
    if (!to || to === dashboardNav.to || !byTo[to]) return
    setRecents((prev) => {
      const next = [to, ...prev.filter((p) => p !== to)].slice(0, 4)
      if (next.length === prev.length && next.every((v, i) => v === prev[i])) return prev
      try {
        window.localStorage.setItem(NAV_RECENT_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }, [location.pathname])

  const active = orgs.find((o) => o.id === activeOrgId)

  const headerPrimary = HEADER_PRIMARY_TOS.map((to) => byTo[to]!).filter(Boolean) as typeof nav
  const mobilePrimary = headerPrimary
  const mobileOverflow = MOBILE_OVERFLOW_TOS.map((to) => byTo[to]!).filter(Boolean) as typeof nav
  const dedupedRecents = recents.filter((t) => t !== dashboardNav.to && byTo[t])

  return (
    <div className="min-h-screen bg-[#000] text-[#FAFAFA]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-none focus:bg-[#FAFAFA] focus:px-4 focus:py-2 focus:text-[#000] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
      >
        跳至主内容
      </a>

      {/* header — enterprise 55px hairline #222225 like Landing */}
      <header className="sticky top-0 z-40 flex h-[55px] items-center border-b border-[#222225] bg-[#000]">
        <div className="mx-auto flex w-full max-w-[1280px] items-center gap-3 px-4 sm:px-6 lg:gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-7 w-7 items-center justify-center border border-[#222225] bg-[#FAFAFA] font-mono text-xs font-bold tracking-widest text-[#000]">
              IA
            </span>
            <div className="leading-none">
              <div className="font-mono text-xs font-bold tracking-tight text-[#FAFAFA]">InferenceAndTrain</div>
              <div className="font-mono text-xs tracking-wide text-[#A1A1AA]">Enterprise LLM Platform</div>
            </div>
            <span className="ml-2 hidden sm:inline-flex">
              <HealthProbe />
            </span>
          </div>

          {active && (
            <div className="hidden items-center gap-2 lg:inline-flex">
              <span
                title="Org-isolated workspace"
                className="inline-flex items-center gap-1.5 border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs text-[#A1A1AA]"
              >
                <span className="h-1.5 w-1.5 rounded-none bg-[#6366F1]" aria-hidden="true" /> 当前组织
              </span>
              <span className="font-mono text-xs text-[#A1A1AA]">{active.name}</span>
              <span className="font-mono text-xs text-[#A1A1AA] opacity-30" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-xs text-[#A1A1AA]">{active.id.slice(0, 8)}…</span>
            </div>
          )}

          {/* header inner nav — enterprise sharp — 5 primary Build+Run */}
          <nav aria-label="顶部主导航" className="hidden items-center gap-1 xl:flex">
            {headerPrimary.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/dashboard' || n.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'inline-flex h-7 items-center border border-transparent px-3 font-mono text-xs font-medium tracking-tight motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]',
                    isActive ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'text-[#A1A1AA] hover:border-[#222225] hover:text-[#FAFAFA]',
                  )
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex min-w-0 flex-nowrap items-center gap-2.5">
            <span className="shrink-0">
              <ThemeToggle />
            </span>
            <span className="shrink-0">
              <CommandPalette />
            </span>
            <select
              value={activeOrgId ?? ''}
              onChange={(e) => switchOrg(e.target.value)}
              className="h-8 max-w-[160px] shrink-0 truncate border border-[#222225] bg-[#111113] px-3 font-mono text-xs text-[#FAFAFA] hover:border-[#3f3f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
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
              className="hidden shrink-0 items-center gap-1 md:flex"
            >
              <Input
                placeholder="新建组织"
                value={newOrg}
                onChange={(e) => setNewOrg(e.target.value)}
                className="h-8 w-28 border-[#222225] bg-[#111113] font-mono text-xs placeholder:text-[#71717a] hover:border-[#3f3f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] focus-visible:border-[#6366F1] lg:w-32"
                aria-label="新建组织名"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!newOrg.trim() || creating}
                className="h-8 border border-[#FAFAFA] bg-[#FAFAFA] px-4 font-mono text-xs text-[#000] hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
              >
                创建
              </Button>
            </form>
            <div className="hidden shrink-0 font-mono text-xs text-[#A1A1AA] sm:block">{user?.email}</div>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await logout()
                navigate('/login')
              }}
              className="h-8 shrink-0 border border-transparent font-mono text-xs text-[#A1A1AA] hover:border-[#222225] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
            >
              退出
            </Button>
          </div>
        </div>
      </header>

      {/* outer enterprise shell — border-[#222225] max-w-[1280px], gap-px bg-[#222225] */}
      <div className="mx-auto flex w-full max-w-[1280px] gap-px bg-[#222225] border-x border-b border-[#222225] max-lg:border-x-0 max-lg:border-b-0">
        {/* rail — enterprise sharp */}
        <aside className="hidden w-[220px] shrink-0 border-r border-[#222225] bg-[#000] lg:block" aria-label="侧边栏">
          <nav className="sticky top-[55px] max-h-[calc(100vh-55px)] overflow-y-auto p-3" aria-label="桌面侧边栏导航">
            <div className="space-y-4">
              {dedupedRecents.length > 0 ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] text-[#71717a] uppercase">最近访问</p>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          window.localStorage.removeItem(NAV_RECENT_KEY)
                        } catch {
                          // ignore
                        }
                        setRecents([])
                      }}
                      className="mr-3 font-mono text-[10px] tracking-wide text-[#71717a] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
                    >
                      清除
                    </button>
                  </div>
                  <div className="space-y-1">
                    {dedupedRecents.map((to) => {
                      const n = byTo[to]
                      if (!n) return null
                      return (
                        <NavLink
                          key={`recent-${n.to}`}
                          to={n.to}
                          end={n.to === '/dashboard' || n.to === '/'}
                          className={({ isActive }) =>
                            cn(
                              pillRailBase,
                              isActive
                                ? 'border-[#6366F1] bg-[#6366F1] text-white'
                                : 'border-transparent font-mono text-xs text-[#71717a] hover:border-[#222225] hover:text-[#FAFAFA]',
                            )
                          }
                        >
                          <span className="font-medium tracking-tight">{n.label}</span>
                          <span className="font-mono text-xs tracking-wide opacity-60">{n.sub}</span>
                        </NavLink>
                      )
                    })}
                  </div>
                </div>
              ) : null}
              {/* 总览 Dashboard solo with separation */}
              <div className="space-y-1 border-b border-[#1a1a1e] pb-2 mb-2">
                <NavLink
                  to={dashboardNav.to}
                  end
                  className={({ isActive }) =>
                    cn(
                      pillRailBase,
                      isActive ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'text-[#A1A1AA] hover:border-[#222225] hover:text-[#FAFAFA]',
                    )
                  }
                >
                  <span className="font-medium tracking-tight">{dashboardNav.label}</span>
                  <span className="font-mono text-xs tracking-wide opacity-60">{dashboardNav.sub}</span>
                </NavLink>
              </div>

              <div className="h-px bg-[#222225]" aria-hidden="true" />

              {NAV_GROUPS.map((group) => (
                <div key={group.heading} className="space-y-2">
                  <p className="px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] text-[#71717a] uppercase">{group.heading}</p>
                  <div className="space-y-1">
                    {group.items.map((n) => (
                      <NavLink
                        key={n.to}
                        to={n.to}
                        end={n.to === '/'}
                        className={({ isActive }) =>
                          cn(
                            pillRailBase,
                            isActive ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'text-[#A1A1AA] hover:border-[#222225] hover:text-[#FAFAFA]',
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

        {/* main — enterprise bg-[#000] */}
        <main
          id="main"
          tabIndex={-1}
          className="min-w-0 flex-1 bg-[#000] p-5 pb-16 outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:p-6 lg:pb-6"
          aria-label="主内容"
        >
          <div key={location.pathname} className="motion-route">
            <Outlet />
          </div>
          <div className="mt-6 flex flex-wrap gap-2 font-mono text-xs text-[#71717a]">
            <span className="border border-[#222225] bg-[#111113] px-2.5 py-1">
              Org-isolated <span aria-hidden="true">·</span> Secure
            </span>
            <span className="border border-[#222225] bg-[#111113] px-2.5 py-1">
              Models <span aria-hidden="true">·</span> Deployments <span aria-hidden="true">·</span> Training
            </span>
          </div>
        </main>
      </div>

      {/* bottom bar — enterprise */}
      <nav
        aria-label="移动端底部导航"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#222225] bg-[#000] lg:hidden"
      >
        <div className="relative flex items-center gap-1 px-2 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <div className="flex flex-1 items-center gap-1 overflow-x-auto pr-8 scrollbar-none [-ms-overflow-style:none] [scrollbar-width:none]">
            {mobilePrimary.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/'}
                className={({ isActive }) =>
                  cn(
                    pillLinkBase + ' whitespace-nowrap px-3 py-1.5',
                    isActive
                      ? 'border-[#6366F1] bg-[#6366F1] text-white'
                      : 'border-[#222225] bg-[#000] text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA]',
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
              className="border border-[#222225] bg-[#000] text-[#FAFAFA] hover:border-[#3f3f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            {mobileMoreOpen && (
              <div className="absolute bottom-full right-0 mb-2 flex min-w-[160px] flex-col gap-1 border border-[#222225] bg-[#000] p-1 shadow-none">
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="font-mono text-xs tracking-wide text-[#A1A1AA]">更多</span>
                  <IconButton
                    aria-label="关闭更多导航"
                    onClick={() => setMobileMoreOpen(false)}
                    size="sm"
                    className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </IconButton>
                </div>
                <div className="h-px bg-[#222225]" aria-hidden="true" />
                {NAV_GROUPS.map((group) => {
                  const items = group.items.filter((it) => mobileOverflow.some((m) => m.to === it.to))
                  if (!items.length) return null
                  return (
                    <div key={group.heading} className="space-y-1">
                      <p className="px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] text-[#71717a] uppercase">{group.heading}</p>
                      {items.map((n) => (
                        <NavLink
                          key={n.to}
                          to={n.to}
                          onClick={() => setMobileMoreOpen(false)}
                          className={({ isActive }) =>
                            cn(
                              'flex h-8 items-center border px-3 font-mono text-xs font-medium tracking-wide motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]',
                              isActive ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'border-[#222225] bg-[#000] text-[#FAFAFA] hover:border-[#3f3f46]',
                            )
                          }
                        >
                          {n.label} <span aria-hidden="true">·</span> {n.sub}
                        </NavLink>
                      ))}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-12 top-0 h-full w-8 bg-gradient-to-l from-[#000] to-transparent"
          />
        </div>
      </nav>
    </div>
  )
}
