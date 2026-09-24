import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Check, ChevronDown } from '@/components/ui/icon'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { PageHeader } from '@/components/PageHeader'
import { BlueprintShell } from '@/components/blueprint'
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
  const { orgs, activeOrgId } = useOrg()
  const [searchParams] = useSearchParams()
  const dl = useDeploymentsList()
  const w = useDeployWizard()
  const { count, isPolling } = dl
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
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="deployments.title"
            descriptionKey="deployments.desc"
            actions={<Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">{t('deployments.count', { count: formatCount(0, locale) })}</Badge>}
          />
        </div>
        <EmptyState
          illustration="deployments"
          title={t('deployments.noOrg.title')}
          description={t('deployments.noOrg.desc')}
          action={
            <Button
              type="button"
              variant="outline"
              className="min-h-9 rounded-full px-4 text-xs font-medium"
              onClick={() => {
                // 广播给 Layout：membership 为空时它会直接展开创建组织表单（select 只有
                // disabled placeholder 不可选）。监听者缺席时退回 focus-select 兜底，
                // 但只在确实有可选组织时才聚焦——空 select 聚焦无意义。
                window.dispatchEvent(new CustomEvent('togence:open-org-picker'))
                if (orgs.length === 0) return
                const sel = document.querySelector('header select')
                if (sel instanceof HTMLSelectElement) {
                  sel.focus()
                  try { sel.showPicker() } catch { /* picker unavailable — focus still applied */ }
                }
              }}
            >
              {t('common.selectOrg')}
            </Button>
          }
        />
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
