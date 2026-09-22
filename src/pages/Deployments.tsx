import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ChevronDown } from '@/components/ui/icon'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { PageHeader } from '@/components/PageHeader'
import { useTranslation } from 'react-i18next'
import { useDeployWizard } from './deployments/useDeployWizard'
import { useDeploymentsList } from './deployments/useDeploymentsList'
import { DeploymentList } from './deployments/DeploymentList'
import { DeployWizardSteps } from './deployments/DeployWizardSteps'
import { DeploymentStateDiagram } from './deployments/DeploymentStateDiagram'

export function Deployments() {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const [searchParams] = useSearchParams()
  const dl = useDeploymentsList()
  const w = useDeployWizard()
  const { count } = dl
  const { expertMode, setExpertMode } = w

  // 新建部署向导收进可折叠面板 — 列表为主区；空列表自动展开；深链预选（modelId/versionId/selectGpu）默认展开
  const [wizardOpen, setWizardOpen] = useState(
    () => !!(searchParams.get('modelId') || searchParams.get('versionId') || searchParams.get('selectGpu')),
  )
  const openWizard = () => {
    setWizardOpen(true)
    requestAnimationFrame(() => {
      document.getElementById('deploy-step-1')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
      document.getElementById('deploy-step-1')?.focus()
    })
  }

  useEffect(() => {
    if (dl.list.isSuccess && count === 0) setWizardOpen(true)
  }, [dl.list.isSuccess, count])

  // 同路由深链（如命令面板 → ?selectGpu=1）：参数变化时确保向导展开
  useEffect(() => {
    if (searchParams.get('modelId') || searchParams.get('versionId') || searchParams.get('selectGpu')) setWizardOpen(true)
  }, [searchParams])

  if (!activeOrgId) {
    return (
      <div className="space-y-6">
        <PageHeader
          titleKey="deployments.title"
          actions={<Badge variant="outline" className="shrink-0 font-mono text-xs">{t('deployments.count', { count: 0 })}</Badge>}
        />
        <Card className="border border-dashed border-enterprise-border bg-enterprise-bg shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-enterprise-text">{t('deployments.noOrg.title')}</p>
            <p className="mt-1 text-xs text-enterprise-muted">{t('deployments.noOrg.desc')}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        titleKey="deployments.title"
        actions={
          <>
            <Badge variant="outline" className="shrink-0 font-mono text-xs">{t('deployments.count', { count })}</Badge>
            {/* 专家模式 — 开关态用 switch，与全站布尔开关一致 */}
            <button
              type="button"
              role="switch"
              aria-checked={expertMode}
              onClick={() => setExpertMode((v) => !v)}
              className="inline-flex h-8 shrink-0 items-center gap-2 rounded-full border border-enterprise-border bg-enterprise-surface px-3 font-mono text-xs font-medium tracking-tight text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
            >
              <span aria-hidden="true" className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors motion-reduce:transition-none ${expertMode ? 'bg-enterprise-indigo' : 'bg-enterprise-dim'}`}>
                <span className={`absolute left-0.5 h-3 w-3 rounded-full bg-white transition-transform motion-reduce:transition-none ${expertMode ? 'translate-x-3' : 'translate-x-0'}`} />
              </span>
              {t('deployments.expertMode')}
            </button>
            {/* 首位动作：新建部署 — 展开/收起向导面板 */}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => (wizardOpen ? setWizardOpen(false) : openWizard())}
              aria-expanded={wizardOpen}
              aria-controls="deploy-wizard-panel"
              className="shrink-0 gap-1.5 font-mono text-xs"
            >
              {t('deployments.list.newDeploy')}
              <ChevronDown className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${wizardOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </Button>
          </>
        }
      />

      {wizardOpen ? (
        <div id="deploy-wizard-panel" className="space-y-6">
          <DeployWizardSteps w={w} list={dl.list} />
        </div>
      ) : null}

      <DeploymentList dl={dl} onOpenWizard={openWizard} />

      <DeploymentStateDiagram stateCounts={dl.stateCounts} glossaryOpen={w.glossaryOpen} setGlossaryOpen={w.setGlossaryOpen} />

    </div>
  )
}
