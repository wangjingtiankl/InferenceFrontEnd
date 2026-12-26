import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/stores/auth'
import { useOrg } from '@/stores/org'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { HealthProbe } from '@/components/HealthProbe'
import { ReferralBind } from '@/components/ReferralBind'
import { Logo, LogoMark } from '@/components/Logo'
import { ORG_PICKER_EVENT } from '@/components/OrgGuard'
import { CommandPalette } from '@/components/CommandPalette'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRow, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { formatApiError } from '@/lib/api'
import { formatPrice } from '@/lib/format'
import { useOrgQuery } from '@/lib/queries'
import { fetchInbox, notificationsKeys } from '@/lib/resources/notifications'
import { contractsKeys, fetchBalance } from '@/lib/resources/contracts'
import { cn } from '@/lib/utils'
import { copyText } from '@/lib/unwrap'
import { isLowBalanceCents } from '@/lib/lowBalance'
import { Bell, ChevronDown, ExternalLink, LogOut, Wallet } from 'lucide-react'

const NOTIFICATIONS_POLL_MS = 30_000

export function maskPhoneLabel(label: string | null | undefined): string | null | undefined {
  if (!label) return label
  const compact = label.replace(/[\s-]/g, '')
  if (/^1\d{10}$/.test(compact)) return `${compact.slice(0, 3)}****${compact.slice(-4)}`
  if (/^\+861\d{10}$/.test(compact)) {
    const national = compact.slice(3)
    return `+86 ${national.slice(0, 3)}****${national.slice(-4)}`
  }
  return label
}

export function TopBar() {
  const { t } = useTranslation()
  const tr = t as unknown as (k: string, o?: Record<string, unknown>) => string
  const { locale } = useLocale()
  const { user, logout } = useAuth()
  const { orgs, activeOrgId, switchOrg, createOrg } = useOrg()
  const [newOrg, setNewOrg] = useState('')
  const [creating, setCreating] = useState(false)
  const [createErr, setCreateErr] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [copiedId, setCopiedId] = useState(false)
  const navigate = useNavigate()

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

  useEffect(() => {
    function onOpenOrgPicker() {
      if (orgs.length === 0) {
        setCreateErr(null)
        setShowCreate(true)
      }
    }
    window.addEventListener(ORG_PICKER_EVENT, onOpenOrgPicker)
    return () => window.removeEventListener(ORG_PICKER_EVENT, onOpenOrgPicker)
  }, [orgs.length])

  const inboxQ = useOrgQuery(
    notificationsKeys.inbox('unread', 50),
    (orgId) => fetchInbox(orgId, { status: 'unread', limit: 50 }),
    { pollMs: NOTIFICATIONS_POLL_MS },
  )
  const unreadCount = inboxQ.data?.unreadTotal ?? 0

  const balanceQ = useOrgQuery(
    contractsKeys.balance,
    (orgId) => fetchBalance(orgId),
    { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false },
  )
  const balanceCents = balanceQ.data?.balance?.balanceCents
  const isLowBalance = isLowBalanceCents(balanceCents)

  const isPhoneLocalEmail = user?.email?.endsWith('@phone.local') ?? false
  const userLabel = maskPhoneLabel(
    user?.name || (isPhoneLocalEmail ? user!.email!.slice(0, -'@phone.local'.length) : user?.email),
  )
  const userTooltip = !isPhoneLocalEmail && user?.email ? user.email : userLabel

  return (
    <header className="sticky top-0 z-40 flex min-h-[55px] items-center border-b border-enterprise-border bg-enterprise-bg">
      <div className="mx-auto flex w-full max-w-[1920px] min-w-0 items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:gap-4">
        <Link
          to="/dashboard"
          className="flex min-w-0 shrink-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
          aria-label={t('nav.dashboard')}
          title={t('nav.dashboard')}
        >
          <LogoMark className="block h-8 w-8 text-enterprise-text sm:hidden" />
          <span className="hidden min-w-0 sm:block">
            <Logo className="block h-8 w-auto text-enterprise-text" />
            <span className="mt-0.5 hidden whitespace-nowrap font-mono text-eyebrow uppercase leading-4 tracking-[0.16em] text-enterprise-muted lg:block">{t('layout.brandCaption')}</span>
          </span>
        </Link>
        <ReferralBind />
        <span className="ml-2 hidden shrink-0 lg:inline-flex">
          <HealthProbe />
        </span>

        <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
          <span className="shrink-0">
            <CommandPalette />
          </span>
          {typeof balanceCents === 'number' ? (
            <Link
              to="/billing"
              title={t('consoleUx.topBar.balanceTooltip')}
              className={cn(
                'hidden h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 font-mono text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo xl:inline-flex',
                isLowBalance
                  ? 'border-enterprise-warning bg-enterprise-surface text-enterprise-warning hover:bg-enterprise-raised'
                  : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text',
              )}
            >
              <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{formatPrice(balanceCents / 100, { locale })}</span>
            </Link>
          ) : null}
          <select
            value={activeOrgId ?? ''}
            onChange={(e) => switchOrg(e.target.value)}
            className={cn(
              'h-10 w-[104px] min-w-0 shrink truncate rounded-control border border-enterprise-border bg-enterprise-surface pl-2 pr-8 font-mono text-base sm:text-sm text-enterprise-text hover:border-enterprise-dim focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg sm:w-auto sm:min-w-[150px] xl:min-w-[160px] 2xl:min-w-[170px]',
              orgs.length === 0 && 'hidden sm:flex',
            )}
            aria-label={t('layout.selectOrg')}
            title={activeOrgId ?? undefined}
          >
            <option value="" disabled>
              {orgs.length ? t('layout.selectOrgPlaceholder') : t('layout.noOrg')}
            </option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id} title={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <div data-create-popover className="relative flex shrink-0">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                if (!showCreate) setCreateErr(null)
                setShowCreate((v) => !v)
              }}
              aria-expanded={showCreate}
              aria-label={t('layout.newOrg')}
              title={t('layout.newOrg')}
              className="h-10 w-10 shrink-0 rounded-control border border-enterprise-border bg-enterprise-surface p-0 font-mono text-xs text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
            >
              ＋
            </Button>
            {showCreate && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!newOrg.trim()) return
                  setCreateErr(null)
                  setCreating(true)
                  try {
                    await createOrg(newOrg.trim())
                    setNewOrg('')
                    setShowCreate(false)
                  } catch (err) {
                    setCreateErr(formatApiError(err, t('layout.createOrgFailed')))
                  } finally {
                    setCreating(false)
                  }
                }}
                className="absolute right-0 top-full z-50 mt-2 border border-enterprise-border bg-enterprise-bg p-2 shadow-lg"
              >
                <div className="flex items-center gap-2">
                  <Input
                    placeholder={t('layout.newOrgPlaceholder')}
                    value={newOrg}
                    onChange={(e) => setNewOrg(e.target.value)}
                    className="h-10 w-40 shrink-0 border-enterprise-border bg-enterprise-surface font-mono text-xs placeholder:text-enterprise-subtle hover:border-enterprise-dim focus-visible:border-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
                    aria-label={t('layout.newOrgNameAria')}
                    autoFocus
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!newOrg.trim() || creating}
                    className="h-10 shrink-0 whitespace-nowrap border border-transparent bg-enterprise-indigo px-3 text-xs font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
                  >
                    {t('layout.create')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowCreate(false)}
                    aria-label={t('layout.close')}
                    className="h-10 w-10 shrink-0 border border-transparent p-0 text-xs text-enterprise-subtle hover:text-enterprise-text"
                  >
                    ✕
                  </Button>
                </div>
                {createErr ? (
                  <p role="alert" className="mt-1.5 max-w-56 text-xs text-enterprise-danger">
                    {createErr}
                  </p>
                ) : null}
              </form>
            )}
          </div>
          <NavLink
            to="/notifications"
            end
            aria-label={tr('layout.notificationsAria', { count: unreadCount })}
            title={tr('nav.notifications')}
            className={({ isActive }) =>
              cn(
                'relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg',
                isActive
                  ? 'border-enterprise-indigo bg-enterprise-raised text-enterprise-indigo'
                  : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text',
              )
            }
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadCount > 0 ? (
              <span
                aria-hidden="true"
                className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-enterprise-indigo px-1 font-mono text-eyebrow font-bold tracking-normal tabular-nums text-enterprise-on-accent"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            ) : null}
          </NavLink>
          <LanguageSwitch compact className="hidden shrink-0 sm:inline-flex" />
          <ThemeToggle compact className="hidden shrink-0 sm:inline-flex" />
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t('layout.userMenu.label')}
              title={userTooltip ?? undefined}
              className="shrink-0 gap-2 px-2 font-mono text-xs"
            >
              <span aria-hidden="true" className="inline-flex h-5 w-5 shrink-0 items-center justify-center bg-enterprise-indigo font-mono text-eyebrow font-bold tracking-normal text-white">
                {(userLabel ?? '?').slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden max-w-[120px] truncate text-enterprise-text sm:inline">{userLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 text-enterprise-subtle" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="min-w-[240px]">
              <DropdownMenuRow className="flex-col items-start gap-0.5 px-3 py-2">
                <span className="text-sm font-medium tracking-tight text-enterprise-text">{userLabel}</span>
                {user?.email && user.name && !user.email.endsWith('@phone.local') ? (
                  <span className="max-w-[200px] truncate font-mono text-xs text-enterprise-subtle">{user.email}</span>
                ) : null}
                {user?.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      void copyText(user.id).then((ok) => {
                        if (!ok) return
                        setCopiedId(true)
                        window.setTimeout(() => setCopiedId(false), 1500)
                      })
                    }}
                    className="mt-1 font-mono text-xs text-enterprise-muted underline decoration-enterprise-dim underline-offset-2 hover:text-enterprise-text"
                    title={user.id}
                  >
                    {copiedId ? t('common.copied') : `${t('layout.userMenu.copyUserId')} (${user.id.slice(0, 10)}…)`}
                  </button>
                ) : null}
              </DropdownMenuRow>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/')} title={t('layout.backToHomeTitle')}>
                <ExternalLink className="h-4 w-4 text-enterprise-subtle" aria-hidden="true" />
                {t('layout.backToHome')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={async () => {
                  await logout()
                  navigate('/login')
                }}
              >
                <LogOut className="h-4 w-4 text-enterprise-subtle" aria-hidden="true" />
                {t('layout.logout')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
