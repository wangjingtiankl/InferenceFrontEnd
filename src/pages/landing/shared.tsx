import { useAuth } from '@/stores/auth'
import { markAcquisitionEntry } from '@/lib/acquisition'
import { AUTH_CLOSED, REGISTRATION_CLOSED } from '@/lib/constants'
import { reportFunnelStep, type FunnelStep } from '@/lib/report'
import { SK } from '@/lib/storageKeys'
import type { PublicTier, PublicWorkload } from '@/lib/publicRateCard'

export const sectionInner = 'mx-auto w-full max-w-[1120px] px-4 sm:px-6 lg:px-8'

export const cardCls =
  'min-w-0 rounded-none border border-enterprise-border bg-enterprise-surface transition-colors duration-fast hover:border-enterprise-border-strong'

export function useSignupCta() {
  const { user } = useAuth()
  const onSignupCta = () => {
    if (!user) markAcquisitionEntry('landing')
  }
  return { user, onSignupCta }
}

export function usePrimaryCta() {
  const { user, onSignupCta } = useSignupCta()
  return {
    user,
    to: user ? '/deployments?new=1' : '/register',
    labelKey: user ? 'landing.nav.deploy' : 'landing.nav.register',
    onClick: onSignupCta,
    closed: !user && (AUTH_CLOSED || REGISTRATION_CLOSED),
  }
}

export const primaryBtn =
  'landing-lift inline-flex h-11 min-h-[44px] sm:min-h-0 items-center justify-center rounded-none bg-enterprise-indigo px-6 text-sm font-medium text-white transition-colors duration-fast hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'
export const secondaryBtn =
  'inline-flex h-11 min-h-[44px] sm:min-h-0 items-center justify-center rounded-none border border-enterprise-border-strong bg-enterprise-surface px-5 text-sm font-medium text-enterprise-text transition-colors duration-fast hover:border-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'

export const segmentedTrack =
  'inline-flex rounded-none border border-enterprise-border bg-enterprise-bg p-0.5'
export const segmentedBtn =
  'inline-flex h-9 min-h-[44px] sm:min-h-0 items-center justify-center rounded-none px-3.5 font-sans text-xs font-medium tracking-wide text-enterprise-muted transition-colors duration-fast hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none'
export const segmentedBtnActive =
  'inline-flex h-9 min-h-[44px] sm:min-h-0 items-center justify-center rounded-none bg-enterprise-indigo px-3.5 font-sans text-xs font-medium tracking-wide text-enterprise-on-accent transition-colors duration-fast hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none'

export const tierTrack =
  'grid w-full grid-cols-4 gap-0.5 rounded-none border border-enterprise-border bg-enterprise-bg p-0.5'
export const tierSegment =
  'inline-flex h-9 min-h-[44px] items-center justify-center rounded-none px-2 font-sans text-xs font-medium tracking-wide text-enterprise-muted transition-colors duration-fast hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-surface motion-reduce:transition-none sm:min-h-0'
export const tierSegmentActive =
  'inline-flex h-9 min-h-[44px] items-center justify-center rounded-none bg-enterprise-indigo px-2 font-sans text-xs font-medium tracking-wide text-enterprise-on-accent transition-colors duration-fast hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-surface motion-reduce:transition-none sm:min-h-0'

export const statusDot = 'h-1.5 w-1.5 shrink-0 bg-enterprise-indigo landing-status-pulse'
export const navLinkDesktop =
  'hidden whitespace-nowrap border-b-2 border-transparent px-2 py-1 font-sans text-sm text-enterprise-muted transition-colors duration-fast hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none lg:inline-flex'
export const navLinkDesktopActive =
  'hidden whitespace-nowrap border-b-2 border-enterprise-indigo px-2 py-1 font-sans text-sm font-medium text-enterprise-indigo transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none lg:inline-flex'
export const navLinkMobile =
  'px-4 py-2.5 font-sans text-sm text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset'
export const navPill =
  'inline-flex h-9 min-h-[44px] shrink-0 whitespace-nowrap sm:min-h-0 items-center justify-center rounded-none bg-enterprise-indigo px-4 text-sm font-medium tracking-wide text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'
export const footerLink =
  'text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
export const beianLink =
  'hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'

export const sectionShell = 'scroll-mt-20 border-b border-enterprise-border py-20 sm:py-28'
export const sectionShellAlt = `landing-section-alt ${sectionShell}`
export const sectionShellPapered = `relative isolate ${sectionShell}`
export const eyebrowLabel = 'font-sans text-xs tracking-wide text-enterprise-subtle'
export const blueprintLabel = 'text-eyebrow uppercase text-enterprise-subtle'

export type CalculatorEntryState = {
  from: 'landing'
  workload?: PublicWorkload
  tier?: PublicTier
}

export const CALC_ENTRY_STATE: CalculatorEntryState = { from: 'landing' }

function rememberLandingScroll() {
  window.sessionStorage.setItem(SK.landingScroll, String(Math.round(window.scrollY)))
}

export function onCalcEntryClick(step: FunnelStep) {
  return () => {
    rememberLandingScroll()
    reportFunnelStep(step)
  }
}

export function consumeLandingScroll(): number | null {
  const raw = window.sessionStorage.getItem(SK.landingScroll)
  if (raw === null) return null
  window.sessionStorage.removeItem(SK.landingScroll)
  const y = Number(raw)
  return Number.isFinite(y) && y > 0 ? y : null
}
