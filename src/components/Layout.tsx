import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { OrgRouteGate } from '@/components/OrgRouteGate'
import { IconButton } from '@/components/ui/icon-button'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { MOBILE_OVERFLOW, MOBILE_PRIMARY, NAV_GROUPS, NAV_ITEMS, PRIMARY_NAV } from '@/lib/nav'
import { useQuery } from '@tanstack/react-query'
import { useOrgQuery } from '@/lib/queries'
import { announcementsKeys, announcementTitle, announcementActionPath, fetchPublicAnnouncements } from '@/lib/resources/announcements'
import { fetchInbox, notificationsKeys } from '@/lib/resources/notifications'
import { deploymentsKeys, fetchDeployments } from '@/lib/resources/deployments'
import { fetchTrainingJobs, trainingKeys } from '@/lib/resources/training'
import { isDeploymentPollable, isTrainingActive } from '@/lib/states'
import { cn } from '@/lib/utils'
import { SK } from '@/lib/storageKeys'
import { Box, ChevronRight, Database, FolderKanban, LayoutDashboard, MoreHorizontal, Radio, Wallet, X } from 'lucide-react'
import '@/styles/workspace.css'
import { TopBar } from '@/components/layout/TopBar'
import { MockModeStrip } from '@/components/MockModeStrip'

const primaryIcons = {
  '/dashboard': LayoutDashboard,
  '/projects': FolderKanban,
  '/models': Box,
  '/datasets': Database,
  '/deployments': Radio,
  '/billing': Wallet,
}
const byTo: Record<string, (typeof NAV_ITEMS)[number]> = Object.fromEntries(NAV_ITEMS.map((n) => [n.to, n]))

const pillLinkBase =
  'inline-flex h-10 items-center border border-transparent px-3 text-sm font-medium tracking-tight motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'
const pillRailBase =
  'flex h-9 items-center justify-between border border-transparent px-2.5 text-sm font-medium tracking-tight motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'

export function Layout() {
  const { t, i18n } = useTranslation()
  const tr = t as unknown as (k: string, o?: Record<string, unknown>) => string
  const { refresh } = useOrg()
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(SK.navCollapsed)
      if (raw !== null) return JSON.parse(raw)
    } catch {
      return {}
    }
    const path = window.location.pathname
    const activeKey = NAV_GROUPS.find((g) =>
      g.items.some((n) => path === n.to || path.startsWith(`${n.to}/`)),
    )?.headingKey
    return Object.fromEntries(NAV_GROUPS.map((g) => [g.headingKey, g.headingKey !== activeKey && !g.items.some(n => n.to === '/training')]))
  })
  const toggleGroup = (key: string) =>
    setCollapsed((c) => {
      const next = { ...c, [key]: !c[key] }
      try {
        localStorage.setItem(SK.navCollapsed, JSON.stringify(next))
      } catch {
      }
      return next
    })
  const location = useLocation()
  const prevPathRef = useRef(location.pathname)
  useEffect(() => {
    const prev = prevPathRef.current
    prevPathRef.current = location.pathname
    if (prev === location.pathname) return
    const active = NAV_GROUPS.find((g) =>
      g.items.some((n) => location.pathname === n.to || location.pathname.startsWith(`${n.to}/`)),
    )
    if (!active) return
    setCollapsed((c) => {
      if (!c[active.headingKey]) return c
      const next = { ...c }
      delete next[active.headingKey]
      try {
        localStorage.setItem(SK.navCollapsed, JSON.stringify(next))
      } catch {
      }
      return next
    })
  }, [location.pathname])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const seg = '/' + (location.pathname.split('/')[1] ?? '')
    const item = byTo[seg]
    document.title = item ? `${t(item.labelKey)} · Togence Console` : 'Togence Console'
  }, [location.pathname, t])

  useEffect(() => {
    if (!mobileMoreOpen) return
    function onDown(e: MouseEvent) {
      const t2 = e.target as HTMLElement | null
      if (!t2?.closest('[data-mobile-more]')) setMobileMoreOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileMoreOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [mobileMoreOpen])

  const mobilePrimary = MOBILE_PRIMARY
  const mobileOverflow = MOBILE_OVERFLOW
  const mobileOverflowActive = mobileOverflow.some(
    (n) => location.pathname === n.to || location.pathname.startsWith(`${n.to}/`),
  )

  const announcementsQ = useQuery({
    queryKey: announcementsKeys.public,
    queryFn: fetchPublicAnnouncements,
    staleTime: 5 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  })
  const unreadQ = useOrgQuery(
    notificationsKeys.inbox('unread', 1),
    (orgId) => fetchInbox(orgId, { status: 'unread', limit: 1 }),
    { staleTime: 30_000, retry: 0, refetchOnWindowFocus: false },
  )
  const navDeploymentsQ = useOrgQuery(
    deploymentsKeys.list,
    (orgId) => fetchDeployments(orgId),
    { staleTime: 30_000, retry: 0, refetchOnWindowFocus: false },
  )
  const navJobsQ = useOrgQuery(
    trainingKeys.jobs,
    (orgId) => fetchTrainingJobs(orgId),
    { staleTime: 30_000, retry: 0, refetchOnWindowFocus: false },
  )

  const unreadCount = unreadQ.data?.unreadTotal ?? 0
  const activeDeployCount = (navDeploymentsQ.data?.deployments ?? []).filter((d) => isDeploymentPollable(d.state)).length
  const activeTrainCount = (navJobsQ.data?.jobs ?? []).filter((j) => isTrainingActive(j.state)).length

  const navBadgeCount = (to: string): number => {
    if (to === '/notifications') return unreadCount
    if (to === '/deployments') return activeDeployCount
    if (to === '/training') return activeTrainCount
    return 0
  }

  const pinnedAnnouncement = announcementsQ.data?.find((a) => a.pinned) ?? null
  const [bannerDismissedId, setBannerDismissedId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SK.announcementBannerDismissed)
    } catch {
      return null
    }
  })
  const bannerVisible = pinnedAnnouncement !== null && bannerDismissedId !== pinnedAnnouncement.id
  const dismissBanner = () => {
    if (!pinnedAnnouncement) return
    setBannerDismissedId(pinnedAnnouncement.id)
    try {
      localStorage.setItem(SK.announcementBannerDismissed, pinnedAnnouncement.id)
    } catch {
    }
  }

  return (
    <div className="workspace min-h-screen bg-enterprise-bg text-enterprise-text">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-none focus:bg-enterprise-inverse focus:px-4 focus:py-2 focus:text-enterprise-on-inverse focus:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
      >
        {t('layout.skipToContent')}
      </a>

      <TopBar />

      <MockModeStrip />

      {bannerVisible && pinnedAnnouncement ? (
        <div
          role="region"
          aria-label={t('announcements.bannerLabel')}
          className="border-b border-enterprise-border bg-enterprise-raised"
        >
          <div className="mx-auto flex w-full max-w-[1920px] min-w-0 items-center gap-3 px-4 py-2 font-mono text-xs leading-5 text-enterprise-muted sm:px-6">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-enterprise-text">
              {announcementTitle(pinnedAnnouncement, i18n.language ?? 'zh')}
            </span>
            {announcementActionPath(pinnedAnnouncement) ? (
              <Link
                to={announcementActionPath(pinnedAnnouncement)!}
                className="shrink-0 text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('announcements.cta')}
              </Link>
            ) : null}
            <IconButton
              onClick={dismissBanner}
              size="sm"
              aria-label={t('announcements.dismiss')}
              className="shrink-0 text-enterprise-subtle hover:text-enterprise-text"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </IconButton>
          </div>
        </div>
      ) : null}

      <div className="workspace-frame mx-auto flex w-full max-w-[1920px] border-enterprise-border 2xl:border-x">
        <aside className="hidden w-[224px] shrink-0 border-r border-enterprise-border bg-enterprise-bg lg:block" aria-label={t('layout.sidebar')}>
          <nav className="sticky top-12 max-h-[calc(100vh-3rem)] overflow-y-auto px-3 py-2" aria-label={t('layout.desktopNav')}>
            <div className="space-y-2.5">
              <div className="mb-1 space-y-0.5 border-b border-enterprise-border-subtle pb-1.5">
                {PRIMARY_NAV.map((n) => {
                  const Icon = primaryIcons[n.to as keyof typeof primaryIcons]
                  const badgeCount = navBadgeCount(n.to)
                  return (
                    <NavLink
                      key={n.to}
                      to={n.to}
                      end={n.to === '/dashboard'}
                      className={({ isActive }) =>
                        cn(
                          pillRailBase,
                          isActive ? 'border-enterprise-border bg-enterprise-raised text-enterprise-indigo' : 'text-enterprise-muted hover:border-enterprise-border hover:text-enterprise-text',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="flex min-w-0 items-center">
                            <Icon aria-hidden="true" size={17} strokeWidth={isActive ? 2 : 1.7} className="mr-3 shrink-0" />
                            <span className="truncate font-medium tracking-tight">{tr(n.labelKey)}</span>
                          </span>
                          {badgeCount > 0 ? (
                            <span className="ml-2 inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-enterprise-indigo/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-enterprise-indigo">
                              {badgeCount > 99 ? '99+' : badgeCount}
                            </span>
                          ) : null}
                        </>
                      )}
                    </NavLink>
                  )
                })}
              </div>

              {NAV_GROUPS.map((group) => {
                const isCollapsed = !!collapsed[group.headingKey]
                return (
                  <div key={group.headingKey} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.headingKey)}
                      aria-expanded={!isCollapsed}
                      className="flex w-full select-none items-center justify-between px-3 pb-0.5 pt-1 font-mono text-eyebrow uppercase leading-4 text-enterprise-subtle hover:text-enterprise-muted motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      {tr(group.headingKey)}
                      <ChevronRight
                        className={cn('h-3 w-3 transition-transform motion-reduce:transition-none', !isCollapsed && 'rotate-90')}
                        aria-hidden="true"
                      />
                    </button>
                    {isCollapsed ? null : (
                      <div className="space-y-0.5">
                        {group.items.map((n) => {
                          const badgeCount = navBadgeCount(n.to)
                          return (
                            <NavLink
                              key={n.to}
                              to={n.to}
                              end={n.to === '/'}
                              className={({ isActive }) =>
                                cn(
                                  pillRailBase,
                                  isActive ? 'border-enterprise-border bg-enterprise-raised text-enterprise-indigo' : 'text-enterprise-muted hover:border-enterprise-border hover:text-enterprise-text',
                                )
                              }
                            >
                              {({ isActive }) => (
                                <>
                                  <span className="flex min-w-0 items-center">
                                    <span aria-hidden="true" className={cn('mr-2 h-4 w-0.5 shrink-0', isActive ? 'bg-enterprise-indigo' : 'bg-transparent')} />
                                    <span className="truncate font-medium tracking-tight">{tr(n.labelKey)}</span>
                                  </span>
                                  {badgeCount > 0 ? (
                                    <span className="ml-2 inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-enterprise-indigo/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-enterprise-indigo">
                                      {badgeCount > 99 ? '99+' : badgeCount}
                                    </span>
                                  ) : null}
                                </>
                              )}
                            </NavLink>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </nav>
        </aside>

        <main
          id="main"
          tabIndex={-1}
          className="flex min-w-0 flex-1 flex-col bg-enterprise-bg p-4 pb-[calc(4rem+env(safe-area-inset-bottom))] outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:p-6 sm:pb-[calc(4rem+env(safe-area-inset-bottom))] lg:p-8 lg:pb-8"
          aria-label={t('layout.mainContent')}
        >
          <div className="flex-1">
            <div key={location.pathname} className="motion-route">
              <OrgRouteGate>
                <Outlet />
              </OrgRouteGate>
            </div>
          </div>
          <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-enterprise-border pt-3 font-mono text-xs text-enterprise-subtle">
            <span>Togence Console · {typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev'}</span>
            <span>© 2026 Togence</span>
          </footer>
        </main>
      </div>

      <nav
        aria-label={t('layout.mobileNav')}
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-enterprise-border bg-enterprise-bg lg:hidden"
      >
        {mobileMoreOpen ? <div aria-hidden="true" className="fixed inset-0 z-0 bg-black/40" /> : null}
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
                      ? 'relative z-10 border-enterprise-indigo bg-enterprise-indigo text-white'
                      : 'border-enterprise-border bg-enterprise-bg text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text',
                  )
                }
              >
                {tr(n.labelKey)}
              </NavLink>
            ))}
          </div>

          {mobileOverflow.length > 0 && (
            <div data-mobile-more className="relative flex shrink-0 items-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-full top-0 h-full w-8 bg-gradient-to-l from-enterprise-bg to-transparent"
              />
              <button
                type="button"
                aria-label={t('layout.moreNav')}
                aria-expanded={mobileMoreOpen}
                aria-current={mobileOverflowActive ? 'page' : undefined}
                onClick={() => setMobileMoreOpen((v) => !v)}
                className={cn(
                  pillLinkBase + ' gap-1.5 whitespace-nowrap px-3 py-1.5',
                  mobileOverflowActive
                    ? 'border-enterprise-indigo text-enterprise-indigo'
                    : 'border-enterprise-border bg-enterprise-bg text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text',
                )}
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>{t('layout.more')}</span>
              </button>
              {mobileMoreOpen && (
                <div className="absolute bottom-full right-0 mb-2 flex max-h-[50vh] min-w-[160px] flex-col gap-1 overflow-auto border border-enterprise-border bg-enterprise-bg p-1 shadow-none">
                  <div className="flex items-center justify-between px-2 py-1">
                    <span className="text-xs tracking-wide text-enterprise-muted">{t('layout.more')}</span>
                    <IconButton
                      aria-label={t('layout.closeMoreNav')}
                      onClick={() => setMobileMoreOpen(false)}
                      className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </IconButton>
                  </div>
                  <div className="h-px bg-enterprise-border" aria-hidden="true" />
                  {NAV_GROUPS.map((group) => {
                    const items = group.items.filter((it) => mobileOverflow.some((m) => m.to === it.to))
                    if (!items.length) return null
                    return (
                      <div key={group.headingKey} className="space-y-1">
                        <p className="select-none px-3 pb-1 pt-1.5 font-mono text-eyebrow uppercase leading-4 text-enterprise-subtle">{tr(group.headingKey)}</p>
                        {items.map((n) => (
                          <NavLink
                            key={n.to}
                            to={n.to}
                            onClick={() => setMobileMoreOpen(false)}
                            className={({ isActive }) =>
                              cn(
                                'flex h-10 items-center border px-3 text-xs font-medium tracking-wide motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg',
                                isActive ? 'border-enterprise-indigo bg-enterprise-raised text-enterprise-indigo' : 'border-enterprise-border bg-enterprise-bg text-enterprise-text hover:border-enterprise-dim',
                              )
                            }
                          >
                            {tr(n.labelKey)}
                          </NavLink>
                        ))}
                      </div>
                    )
                  })}
                  <div className="h-px bg-enterprise-border" aria-hidden="true" />
                  <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                    <span className="shrink-0 text-xs tracking-wide text-enterprise-muted">{t('common.theme.label')}</span>
                    <ThemeToggle />
                  </div>
                  <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                    <span className="shrink-0 text-xs tracking-wide text-enterprise-muted">{t('common.language', { defaultValue: 'Language' })}</span>
                    <LanguageSwitch />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </nav>
    </div>
  )
}
