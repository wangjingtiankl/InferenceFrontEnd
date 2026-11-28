import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, type EmptyStateIllustrationKind } from '@/components/ui/empty-state'
import { ListError } from '@/components/ui/list-row'

export const ORG_PICKER_EVENT = 'togence:open-org-picker'

export function openOrgPicker(): void {
  window.dispatchEvent(new CustomEvent(ORG_PICKER_EVENT))
  window.scrollTo({ top: 0, behavior: motionSafeScrollBehavior() })
  if (useOrg.getState().orgs.length === 0) return
  const sel = document.querySelector('header select')
  if (sel instanceof HTMLSelectElement) {
    sel.focus()
    try {
      sel.showPicker()
    } catch {
    }
  }
}

export type OrgGuardState = 'ready' | 'loading' | 'error' | 'missing'

export type OrgGuardFlavor = {
  titleKey: string
  descKey?: string
  illustration?: EmptyStateIllustrationKind
  className?: string
  secondaryTo?: string
  secondaryLabelKey?: string
}

export type OrgGuardResult = {
  state: OrgGuardState
  node: ReactNode
}

export function useOrgGuard({ titleKey, descKey, illustration, className = 'm-4', secondaryTo, secondaryLabelKey }: OrgGuardFlavor): OrgGuardResult {
  const { t } = useTranslation()
  const { activeOrgId, orgs, loading: orgsLoading, error: orgsError, refresh: refreshOrgs } = useOrg()

  if (!activeOrgId || (orgsError && orgs.length === 0)) {
    if (orgsError) {
      return { state: 'error', node: <ListError message={orgsError} onRetry={refreshOrgs} className={className} /> }
    }
    return {
      state: orgsLoading ? 'loading' : 'missing',
      node: (
        <EmptyState
          illustration={illustration}
          title={t(titleKey)}
          description={descKey ? t(descKey) : undefined}
          className={className}
          secondaryAction={
            secondaryTo && secondaryLabelKey ? (
              <Link
                to={secondaryTo}
                className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t(secondaryLabelKey)}
              </Link>
            ) : undefined
          }
          action={
            orgsLoading ? (
              <Skeleton className="h-9 w-40" />
            ) : (
              <Button
                type="button"
                variant="outline"
                className="min-h-9 rounded-full px-4 text-xs font-medium"
                onClick={openOrgPicker}
              >
                {t('common.selectOrg')}
              </Button>
            )
          }
        />
      ),
    }
  }
  return { state: 'ready', node: null }
}
