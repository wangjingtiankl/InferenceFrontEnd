import { useOrg } from '@/stores/org'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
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
  const dl = useDeploymentsList()
  const w = useDeployWizard()
  const { count } = dl
  const { expertMode, setExpertMode } = w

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
            {/* 首位动作：新建部署 — 滚动到向导第一步 */}
            <Button
              size="sm"
              onClick={() => {
                document.getElementById('deploy-step-1')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                document.getElementById('deploy-step-1')?.focus()
              }}
              className="font-mono text-xs"
            >
              {t('deployments.list.newDeploy')} <span aria-hidden="true" className="ml-1">→</span>
            </Button>
            <Button
              size="sm"
              variant={expertMode ? 'default' : 'outline'}
              onClick={() => setExpertMode((v) => !v)}
              aria-pressed={expertMode}
              className="font-mono text-xs"
            >
              {t('deployments.expertMode')}
            </Button>
          </>
        }
      />

      <DeploymentList dl={dl} />

      <DeployWizardSteps w={w} list={dl.list} />

      <DeploymentStateDiagram stateCounts={dl.stateCounts} glossaryOpen={w.glossaryOpen} setGlossaryOpen={w.setGlossaryOpen} />

    </div>
  )
}
