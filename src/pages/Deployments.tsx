import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Check, ChevronDown } from '@/components/ui/icon'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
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
            {/* 首位动作 split button — 主区展开向导；⌄ 菜单收纳次要动作（专家模式），Vercel Add New 同款 */}
            <div className="inline-flex shrink-0">
              <Button
                size="sm"
                onClick={() => (wizardOpen ? setWizardOpen(false) : openWizard())}
                aria-expanded={wizardOpen}
                aria-controls="deploy-wizard-panel"
                className="shrink-0 gap-1.5 rounded-r-none text-xs"
              >
                {t('deployments.list.newDeploy')}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={t('deployments.list.moreActions')}
                  className="h-8 rounded-l-none rounded-r-full border border-transparent border-l-white/20 bg-enterprise-indigo px-2 text-white hover:bg-[#6366F1]/90"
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
