import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOrgGuard } from '@/components/OrgGuard'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Check, ChevronDown } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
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

export function Deployments() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const orgGuard = useOrgGuard({ titleKey: 'deployments.noOrg.title', descKey: 'deployments.noOrg.desc', illustration: 'deployments', className: 'm-4' })
  const [searchParams, setSearchParams] = useSearchParams()
  const dl = useDeploymentsList()
  const w = useDeployWizard()
  const { count, isPolling } = dl
  const { expertMode, setExpertMode } = w

  // 新建部署向导收进可折叠面板 — 列表为主区；空列表自动展开；深链预选（modelId/versionId/new）默认展开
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

  // An empty list forces the wizard open. Adjusting the state during render
  // (React's "reset when a source changes" idiom) opens it in the same commit
  // instead of paying an extra render pass; the user can still close it.
  const listEmpty = dl.list.isSuccess && count === 0
  useOpenOn(listEmpty, () => setWizardOpen(true))

  // 同路由深链（如落地页 CTA → ?new=1）：参数变化时确保向导展开
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is an external system; an effect is the documented way to sync it
    if (searchParams.get('modelId') || searchParams.get('versionId') || searchParams.get('new')) setWizardOpen(true)
  }, [searchParams])

  // `new` is a ONE-SHOT VERB, not a pre-selection: it opens the wizard and
  // is then stripped from the URL with a `replace` (no history entry), so a
  // refresh does not re-trigger it. `modelId`/`versionId` stay in the URL —
  // they pre-select, they do not act.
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
        {/* header — title + count + live indicator + create CTA */}
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="deployments.title"
            descriptionKey="deployments.desc"
            actions={
              <>
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">{t('deployments.count', { count: formatCount(count, locale) })}</Badge>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 text-xs tabular-nums text-enterprise-muted">
                  <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo landing-status-pulse' : 'bg-enterprise-border'}`} />
                  <span className="min-w-[3ch] text-center">{isPolling ? t('common.live') : t('common.idle')}</span>
                </span>
                <span className="sr-only" aria-live="polite" aria-atomic="true">
                  {isPolling ? t('deployments.stateMachine.pollingAria', { seconds: DEPLOYMENT_POLL_MS / 1000 }) : t('deployments.stateMachine.idle')}
                </span>
                {/* 首位动作 split button — 主区展开向导；⌄ 菜单收纳次要动作（专家模式），Vercel Add New 同款 */}
                <div className="inline-flex shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => (wizardOpen ? setWizardOpen(false) : openWizard())}
                    aria-expanded={wizardOpen}
                    aria-controls="deploy-wizard-panel"
                    className="shrink-0 gap-1.5 rounded-r-none"
                  >
                    {wizardOpen ? t('deployments.list.collapse') : t('deployments.list.newDeploy')}
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${wizardOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label={t('deployments.list.moreActions')}
                      className="inline-flex h-8 items-center rounded-l-none rounded-r-full border border-enterprise-border border-l-0 bg-enterprise-surface px-2 text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                    >
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      {/* 专家模式 — menuitemcheckbox 形态，勾选态可视化 */}
                      <DropdownMenuItem role="menuitemcheckbox" aria-checked={expertMode} onClick={() => setExpertMode((v) => !v)}>
                        <span
                          aria-hidden="true"
                          className={cn(
                            'inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center border border-enterprise-border',
                            expertMode && 'border-enterprise-indigo bg-enterprise-indigo text-white',
                          )}
                        >
                          {expertMode ? <Check className="h-2.5 w-2.5" aria-hidden="true" /> : null}
                        </span>
                        {t('deployments.expertMode')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </>
            }
          />
        </div>

        {/* create wizard — collapsible panel between header and list */}
        {wizardOpen ? (
          <div id="deploy-wizard-panel" className="border-b border-enterprise-border bg-enterprise-bg px-4 py-4">
            <DeployWizardSteps w={w} list={dl.list} />
          </div>
        ) : null}

        <DeploymentList dl={dl} onOpenWizard={openWizard} />

        <DeploymentStateDiagram stateCounts={dl.stateCounts} glossaryOpen={w.glossaryOpen} setGlossaryOpen={w.setGlossaryOpen} />
      </div>
    </BlueprintShell>
  )
}
