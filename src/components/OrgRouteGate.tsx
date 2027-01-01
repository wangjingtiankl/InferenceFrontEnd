import { useEffect, useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'

export type OrgRouteSyncState = 'loading' | 'switching' | 'synced'

export function useOrgRouteSync(): OrgRouteSyncState {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const orgs = useOrg((s) => s.orgs)
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const loading = useOrg((s) => s.loading)
  const switchOrg = useOrg((s) => s.switchOrg)
  const lastNavKey = useRef<string | null>(null)

  const urlOrgId = searchParams.get('orgId')
  const urlMember = urlOrgId !== null && orgs.some((o) => o.id === urlOrgId)
  // oxlint-disable-next-line react/refs -- deliberate "last processed navigation" marker
  const navChanged = lastNavKey.current !== location.key

  useEffect(() => {
    if (loading) return
    if (navChanged) {
      lastNavKey.current = location.key
      if (urlOrgId && urlMember) {
        if (urlOrgId !== activeOrgId) switchOrg(urlOrgId)
        return
      }
    }
    const next = new URLSearchParams(searchParams)
    if (urlOrgId && urlOrgId !== activeOrgId) {
      for (const key of [
        'modelId', 'versionId', 'candidateVersionId', 'baseVersionId', 'datasetId', 'projectId',
        'deployment', 'deploymentId', 'jobId', 'actorId', 'retry',
      ]) {
        next.delete(key)
      }
    }
    if (activeOrgId) next.set('orgId', activeOrgId)
    else next.delete('orgId')
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true })
  }, [loading, navChanged, urlOrgId, urlMember, activeOrgId, searchParams, location.key, switchOrg, setSearchParams])

  if (loading) return 'loading'
  if (urlOrgId && urlOrgId !== activeOrgId) return 'switching'
  return 'synced'
}

export function OrgRouteGate({ children }: { children: React.ReactNode }) {
  const state = useOrgRouteSync()
  const { t } = useTranslation()
  if (state === 'synced') return <>{children}</>
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex min-h-[max(40vh,200px)] items-center justify-center p-8"
    >
      <div className="flex flex-col items-center gap-3 text-sm text-enterprise-muted">
        <div
          className="h-8 w-8 motion-safe:animate-spin motion-reduce:animate-none rounded-full border-2 border-enterprise-border border-t-enterprise-indigo"
          aria-hidden="true"
        />
        <span>{t('common.loading')}</span>
      </div>
    </div>
  )
}
