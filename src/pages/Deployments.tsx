import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOrgGuard } from '@/components/OrgGuard'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { useOpenOn } from '@/lib/use-open-on'
import { PageHeader } from '@/components/PageHeader'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'
import { useTranslation } from 'react-i18next'
import { useDeployWizard } from './deployments/useDeployWizard'
import { useDeploymentsList } from './deployments/useDeploymentsList'
import { DeploymentList } from './deployments/DeploymentList'
import { DeployWizardSteps } from './deployments/DeployWizardSteps'
import { DeploymentStateDiagram } from './deployments/DeploymentStateDiagram'
import { OperatorMeteredDeployPanel } from './deployments/OperatorMeteredDeployPanel'

export function Deployments() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const orgGuard = useOrgGuard({ titleKey: 'deployments.noOrg.title', descKey: 'deployments.noOrg.desc', illustration: 'deployments' })
  const [searchParams, setSearchParams] = useSearchParams()
  const dl = useDeploymentsList()
  const w = useDeployWizard()
  const { count, isPolling } = dl
  const { expertMode, setExpertMode } = w

  const [wizardOpen, setWizardOpen] = useState(
    () => !!(searchParams.get('modelId') || searchParams.get('versionId') || searchParams.get('new')),
  )
  const openWizard = () => {
    setWizardOpen(true)
    requestAnimationFrame(() => {
      document.getElementById('deploy-step-1')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
      document.getElementById('deploy-step-1')?.focus()
    })
  }

  const listEmpty = dl.list.isSuccess && count === 0
  useOpenOn(listEmpty, () => setWizardOpen(true))

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- syncing URL query param
    if (searchParams.get('modelId') || searchParams.get('versionId') || searchParams.get('new')) setWizardOpen(true)
  }, [searchParams])

  useEffect(() => {
    if (!searchParams.get('new')) return
    const next = new URLSearchParams(searchParams)
    next.delete('new')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="deployments.title"
            descriptionKey="deployments.desc"
            actions={<Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">{t('deployments.count', { count: formatCount(0, locale) })}</Badge>}
          />
        </div>
        {orgGuard.node}
      </BlueprintShell>
    )
  }

  return (
    <BlueprintShell>
      <div className="space-y-0">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="deployments.title"
            descriptionKey="deployments.desc"
            actions={
              <>
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">{t('deployments.count', { count: formatCount(count, locale) })}</Badge>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 text-xs tabular-nums text-enterprise-muted">
                  <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo landing-status-pulse' : 'bg-enterprise-border'}`} />
                  <span aria-hidden="true" className="min-w-[3ch] text-center">{isPolling ? t('common.live') : t('common.idle')}</span>
                </span>
                <span className="sr-only" aria-live="polite" aria-atomic="true">
                  {isPolling ? t('deployments.stateMachine.pollingAria', { seconds: DEPLOYMENT_POLL_MS / 1000 }) : t('deployments.stateMachine.idle')}
                </span>
                <Button
                  type="button"
                  variant={wizardOpen ? 'secondary' : 'default'}
                  size="sm"
                  onClick={() => (wizardOpen ? setWizardOpen(false) : openWizard())}
                  aria-expanded={wizardOpen}
                  aria-controls="deploy-wizard-panel"
                  className="shrink-0 gap-1.5"
                >
                  {wizardOpen ? t('deployments.list.collapse') : t('deployments.list.newDeploy')}
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${wizardOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </Button>
              </>
            }
          />
        </div>

        {wizardOpen ? (
          <div id="deploy-wizard-panel" className="border-b border-enterprise-border bg-enterprise-bg px-4 py-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border-subtle pb-2.5">
              <span className="font-mono text-eyebrow uppercase text-enterprise-subtle">
                {t('deployments.list.newDeploy')}
              </span>
              <button
                type="button"
                role="switch"
                title={t('deployments.list.moreActions')}
                aria-checked={expertMode}
                onClick={() => setExpertMode((v) => !v)}
                className={cn(
                  'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo',
                  expertMode
                    ? 'border-enterprise-indigo bg-enterprise-indigo/10 text-enterprise-indigo'
                    : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'inline-flex h-3.5 w-3.5 items-center justify-center border border-enterprise-border',
                    expertMode && 'border-enterprise-indigo bg-enterprise-indigo text-white',
                  )}
                >
                  {expertMode ? <Check className="h-2.5 w-2.5" aria-hidden="true" /> : null}
                </span>
                <span>{t('deployments.expertMode')}</span>
              </button>
            </div>
            <DeployWizardSteps w={w} list={dl.list} />
          </div>
        ) : null}

        <OperatorMeteredDeployPanel models={w.models} />

        <DeploymentList dl={dl} onOpenWizard={openWizard} />

        <DeploymentStateDiagram stateCounts={dl.stateCounts} glossaryOpen={w.glossaryOpen} setGlossaryOpen={w.setGlossaryOpen} />
      </div>
    </BlueprintShell>
  )
}
