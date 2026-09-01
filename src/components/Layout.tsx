import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/stores/auth'
import { useOrg } from '@/stores/org'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { HealthProbe } from '@/components/HealthProbe'
import { IconButton } from '@/components/ui/icon-button'
import { CommandPalette } from '@/components/CommandPalette'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { NAV_GROUPS, NAV_ITEMS } from '@/lib/nav'
import { cn } from '@/lib/utils'
import { MoreHorizontal, X } from 'lucide-react'
import { Breadcrumb } from '@/components/Breadcrumb'

const nav = NAV_ITEMS

const dashboardNav = nav[0]!
const byTo: Record<string, (typeof nav)[number]> = Object.fromEntries(nav.map((n) => [n.to, n]))
const MOBILE_PRIMARY_TOS = ['/dashboard', '/datasets', '/training', '/deployments', '/playground'] as const
const MOBILE_OVERFLOW_TOS = [] as const

// enterprise sharp nav — 0 radius, hairline #222225, indigo focus
const pillLinkBase =
  'inline-flex h-10 items-center border border-transparent px-3 font-mono text-xs font-medium tracking-tight motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]'
const pillRailBase =
  'flex h-10 items-center justify-between border border-transparent px-3 font-mono text-xs font-medium tracking-tight motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]'

export function Layout() {
  const { t } = useTranslation()
  const tr = t as unknown as (k: string, o?: Record<string, unknown>) => string
  const { user, logout } = useAuth()
  const { orgs, activeOrgId, switchOrg, createOrg, refresh } = useOrg()
  const [newOrg, setNewOrg] = useState('')
  const [creating, setCreating] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!showCreate) return
    function onDown(e: MouseEvent) {
      const t2 = e.target as HTMLElement | null
      if (!t2?.closest('[data-create-popover]')) setShowCreate(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setShowCreate(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [showCreate])

  const mobilePrimary = MOBILE_PRIMARY_TOS.map((to) => byTo[to]!).filter(Boolean) as typeof nav
  const mobileOverflow = MOBILE_OVERFLOW_TOS.map((to) => byTo[to]!).filter(Boolean) as typeof nav

  return (
    <div className="min-h-screen bg-[#000] text-[#FAFAFA]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-none focus:bg-[#FAFAFA] focus:px-4 focus:py-2 focus:text-[#000] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
      >
        {t('layout.skipToContent')}
      </a>

      {/* header — enterprise 55px hairline #222225 like Landing */}
      <header className="sticky top-0 z-40 flex min-h-[55px] items-center border-b border-[#222225] bg-[#000]">
        <div className="mx-auto flex w-full max-w-[1280px] items-center gap-2 sm:gap-3 px-4 sm:px-6 lg:gap-4 min-w-0 2xl:max-w-[1650px]">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-3 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
            aria-label={t('layout.backToHome')}
            title={t('layout.backToHomeTitle')}
          >
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[#222225] bg-[#FAFAFA] font-mono text-xs font-bold tracking-widest text-[#000]">
              IA
            </span>
            <span className="hidden min-w-0 leading-none lg:block">
              <span className="block whitespace-nowrap font-mono text-xs font-bold tracking-tight text-[#FAFAFA]">InferenceAndTrain</span>
              <span className="block whitespace-nowrap font-mono text-xs tracking-wide text-[#A1A1AA]">Enterprise LLM Platform</span>
            </span>
          </Link>
          <span className="ml-2 hidden shrink-0 lg:inline-flex">
            <HealthProbe />
          </span>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span className="flex shrink-0 items-center">
              <LanguageSwitch />
            </span>
            <span className="hidden shrink-0 lg:block">
              <ThemeToggle />
            </span>
            <span className="shrink-0">
              <CommandPalette />
            </span>
            <select
              value={activeOrgId ?? ''}
              onChange={(e) => switchOrg(e.target.value)}
              className="h-10 min-w-[140px] w-auto shrink-0 truncate border border-[#222225] bg-[#111113] px-2 font-mono text-xs text-[#FAFAFA] hover:border-[#3f3f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] sm:min-w-[150px] sm:px-2 xl:min-w-[160px] 2xl:min-w-[170px]"
              aria-label={t('layout.selectOrg')}
            >
              <option value="" disabled>
                {orgs.length ? t('layout.selectOrgPlaceholder') : t('layout.noOrg')}
              </option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id} title={o.id}>
                  {o.name} ({o.id.slice(0, 8)})
                </option>
              ))}
            </select>
            <div data-create-popover className="relative hidden shrink-0 sm:flex">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setShowCreate((v) => !v)}
                aria-expanded={showCreate}
                aria-label={t('layout.newOrg')}
                title={t('layout.newOrg')}
                className="h-10 w-10 shrink-0 border border-[#222225] bg-[#111113] p-0 font-mono text-xs text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
              >
                ＋
              </Button>
              {showCreate && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    if (!newOrg.trim()) return
                    setCreating(true)
                    try {
                      await createOrg(newOrg.trim())
                      setNewOrg('')
                      setShowCreate(false)
                    } finally {
                      setCreating(false)
                    }
                  }}
                  className="absolute right-0 top-full z-50 mt-2 flex items-center gap-2 border border-[#222225] bg-[#000] p-2 shadow-lg"
                >
                  <Input
                    placeholder={t('layout.newOrgPlaceholder')}
                    value={newOrg}
                    onChange={(e) => setNewOrg(e.target.value)}
                    className="h-10 w-40 shrink-0 border-[#222225] bg-[#111113] font-mono text-xs placeholder:text-enterprise-subtle hover:border-[#3f3f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] focus-visible:border-[#6366F1]"
                    aria-label={t('layout.newOrgNameAria')}
                    autoFocus
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!newOrg.trim() || creating}
                    className="h-10 shrink-0 whitespace-nowrap border border-[#FAFAFA] bg-[#FAFAFA] px-3 font-mono text-xs text-[#000] hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
                  >
                    {t('layout.create')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowCreate(false)}
                    aria-label={t('layout.close')}
                    className="h-10 w-10 shrink-0 border border-transparent p-0 font-mono text-xs text-enterprise-subtle hover:text-enterprise-text"
                  >
                    ✕
                  </Button>
                </form>
              )}
            </div>
            <div className="hidden max-w-[180px] shrink-0 truncate whitespace-nowrap font-mono text-xs text-[#A1A1AA] 2xl:block" title={user?.email}>
              {user?.email}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await logout()
                navigate('/login')
              }}
              className="h-10 shrink-0 whitespace-nowrap border border-transparent font-mono text-xs text-[#A1A1AA] hover:border-[#222225] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
            >
              {t('layout.logout')}
            </Button>
          </div>
        </div>
      </header>

      {/* outer enterprise shell — border-[#222225] max-w-[1280px], gap-px bg-[#222225] */}
      <div className="mx-auto flex w-full max-w-[1280px] gap-px bg-[#222225] border-x border-b border-[#222225] max-lg:border-x-0 max-lg:border-b-0 2xl:max-w-[1650px]">
        {/* rail — enterprise sharp */}
        <aside className="hidden w-[220px] shrink-0 border-r border-[#222225] bg-[#000] lg:block" aria-label={t('layout.sidebar')}>
          <nav className="sticky top-[55px] max-h-[calc(100vh-55px)] overflow-y-auto p-3" aria-label={t('layout.desktopNav')}>
            <div className="space-y-4">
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
                  {({ isActive }) => (
                    <>
                      <span className="font-medium tracking-tight">{tr(dashboardNav.labelKey)}</span>
                      <span className={cn('font-mono text-[10px] tracking-wide', isActive ? 'text-white/80' : 'text-enterprise-subtle')}>
                        {tr(dashboardNav.subKey)}
                      </span>
                    </>
                  )}
                </NavLink>
              </div>

              <div className="h-px bg-[#222225]" aria-hidden="true" />

              {NAV_GROUPS.map((group) => (
                <div key={group.headingKey} className="space-y-2">
                  <p className="px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] text-enterprise-subtle uppercase">{tr(group.headingKey)}</p>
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
                        {({ isActive }) => (
                          <>
                            <span className="font-medium tracking-tight">{tr(n.labelKey)}</span>
                            <span
                              className={cn('font-mono text-[10px] tracking-wide', isActive ? 'text-white/80' : 'text-enterprise-subtle')}
                            >
                              {tr(n.subKey)}
                            </span>
                          </>
                        )}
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
          aria-label={t('layout.mainContent')}
        >
          <Breadcrumb />
          <div key={location.pathname} className="motion-route">
            <Outlet />
          </div>
          <div className="mt-6 flex flex-wrap gap-2 font-mono text-xs text-enterprise-subtle">
            <span className="border border-[#222225] bg-[#111113] px-2.5 py-1">{t('layout.orgIsolated')}</span>
            <span className="border border-[#222225] bg-[#111113] px-2.5 py-1">{t('layout.modelsDeploymentsTraining')}</span>
          </div>
        </main>
      </div>

      {/* bottom bar — enterprise */}
      <nav
        aria-label={t('layout.mobileNav')}
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#222225] bg-[#000] lg:hidden"
      >
        <div className="relative flex min-h-10 items-center gap-1 px-2 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          <div className="flex min-h-10 flex-1 items-center gap-1 overflow-x-auto pr-8 scrollbar-none [-ms-overflow-style:none] [scrollbar-width:none]">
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
                {tr(n.labelKey)}
              </NavLink>
            ))}
          </div>

          {mobileOverflow.length > 0 && (
            <div className="relative flex shrink-0 items-center">
              <IconButton
                aria-label={t('layout.moreNav')}
                aria-expanded={mobileMoreOpen}
                onClick={() => setMobileMoreOpen((v) => !v)}
                className="border border-[#222225] bg-[#000] text-[#FAFAFA] hover:border-[#3f3f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </IconButton>
              {mobileMoreOpen && (
                <div className="absolute bottom-full right-0 mb-2 flex max-h-[50vh] min-w-[160px] flex-col gap-1 overflow-auto border border-[#222225] bg-[#000] p-1 shadow-none">
                  <div className="flex items-center justify-between px-2 py-1">
                    <span className="font-mono text-xs tracking-wide text-[#A1A1AA]">{t('layout.more')}</span>
                    <IconButton
                      aria-label={t('layout.closeMoreNav')}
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
                      <div key={group.headingKey} className="space-y-1">
                        <p className="px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] text-enterprise-subtle uppercase">{tr(group.headingKey)}</p>
                        {items.map((n) => (
                          <NavLink
                            key={n.to}
                            to={n.to}
                            onClick={() => setMobileMoreOpen(false)}
                            className={({ isActive }) =>
                              cn(
                                'flex h-10 items-center border px-3 font-mono text-xs font-medium tracking-wide motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]',
                                isActive ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'border-[#222225] bg-[#000] text-[#FAFAFA] hover:border-[#3f3f46]',
                              )
                            }
                          >
                            {tr(n.labelKey)} <span aria-hidden="true">·</span> {tr(n.subKey)}
                          </NavLink>
                        ))}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {mobileOverflow.length > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-12 top-0 h-full w-8 bg-gradient-to-l from-[#000] to-transparent"
            />
          )}
        </div>
      </nav>
    </div>
  )
}
