import { useSearchParams } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { shortId } from '@/lib/unwrap'
import { StepShell } from '@/components/StepShell'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatPrice } from '@/lib/format'
import { GpuSelectCards } from '@/components/GpuSelectCards'
import { planTopology } from './constants'
import { StepPickModel } from './StepPickModel'
import { StepPickVersion } from './StepPickVersion'
import { StepSizing } from './StepSizing'
import { StepDeployConfig } from './StepDeployConfig'
import type { DeployWizard } from './useDeployWizard'
import type { DeploymentsList } from './useDeploymentsList'

function GpuSelectCard({ w }: { w: DeployWizard }) {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const { activeOrgId } = useOrg()
  const { effectiveGpuType, setGpuType } = w

  if (!(searchParams.get('selectGpu') === '1' && activeOrgId)) return null

  return (
    <section id="gpu-select" className="rounded-none border border-enterprise-indigo/30 bg-enterprise-surface px-4 py-4">
      <h3 className="text-sm font-semibold text-enterprise-text">{t('deployments.gpuSelect.title')}</h3>
      <p className="mt-1 text-sm leading-6 text-enterprise-muted">{t('deployments.gpuSelect.subtitle')}</p>
      <div className="mt-3">
        <GpuSelectCards selectedGpuType={effectiveGpuType} onSelect={setGpuType} />
      </div>
    </section>
  )
}


export function DeployWizardSteps({ w, list }: { w: DeployWizard; list: DeploymentsList['list'] }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    expertMode,
    step,
    setStep,
    modelId,
    versionId,
    name,
    plan,
    versions,
    selectedModel,
    canShowStep2,
    canShowStep3,
    canShowStep4,
    create,
  } = w

  // 折叠摘要行的内容 — 每步完成后带在 row 右侧（mono，可截断）
  const modelSummary = modelId.trim()
    ? `${String((selectedModel as unknown as Record<string, unknown> | null)?.name ?? shortId(modelId))} · ${shortId(modelId)}`
    : undefined
  const selectedVersion = versionId
    ? versions.find((v) => String((v as unknown as Record<string, unknown>).id ?? '') === versionId)
    : undefined
  const versionTag = selectedVersion ? String((selectedVersion as unknown as Record<string, unknown>).tag ?? '') : ''
  const versionSummary = versionId.trim() ? `${shortId(versionId)}${versionTag ? ` · ${versionTag}` : ''}` : undefined
  const planSummary = plan
    ? `${planTopology(plan)} · ${plan.costPreview?.hourlyCostCny != null ? formatPrice(Number(plan.costPreview.hourlyCostCny), { per: 'h', locale }) : '—'}`
    : undefined
  const createdName = create.isSuccess
    ? String((create.data as unknown as Record<string, unknown> | undefined)?.name ?? '')
    : ''
  const deploySummary = name.trim() || createdName || undefined

  // 专家模式 — 同一套 StepShell 内容全部展开，去掉折叠交互与步骤门控；
  // 向导模式 — 标准手风琴，一次只展开当前步。内容模型唯一，交互双态。
  const expandAll = expertMode

  return (
    <>
      <GpuSelectCard w={w} />

      <div className="space-y-3">
        <StepShell
          n={1}
          title={t('deployments.wizard.pickModel')}
          desc={t('deployments.pickModel.desc')}
          current={expandAll || step === 1}
          done={!!modelId.trim()}
          unlocked
          summary={modelSummary}
          lockedHint={t('deployments.wizard.locked')}
          onOpen={() => setStep(1)}
          idPrefix="deploy-step"
        >
          <StepPickModel w={w} />
        </StepShell>
        <StepShell
          n={2}
          title={t('deployments.wizard.pickVersion')}
          desc={t('deployments.pickVersion.desc')}
          current={expandAll || step === 2}
          done={!!versionId.trim()}
          unlocked={expandAll || canShowStep2}
          summary={versionSummary}
          lockedHint={t('deployments.wizard.locked')}
          onOpen={() => setStep(2)}
          idPrefix="deploy-step"
        >
          <StepPickVersion w={w} />
        </StepShell>
        <StepShell
          n={3}
          title={t('deployments.wizard.sizing')}
          desc={t('deployments.sizingPreview.desc')}
          current={expandAll || step === 3}
          done={!!plan}
          unlocked={expandAll || canShowStep3}
          summary={planSummary}
          lockedHint={t('deployments.wizard.locked')}
          onOpen={() => setStep(3)}
          idPrefix="deploy-step"
        >
          <StepSizing w={w} />
        </StepShell>
        <StepShell
          n={4}
          title={t('deployments.wizard.deploy')}
          desc={t('deployments.deployConfig.desc')}
          current={expandAll || step === 4}
          done={create.isSuccess}
          unlocked={expandAll || canShowStep4}
          summary={deploySummary}
          lockedHint={t('deployments.wizard.locked')}
          onOpen={() => setStep(4)}
          idPrefix="deploy-step"
        >
          <StepDeployConfig w={w} list={list} />
        </StepShell>
      </div>
    </>
  )
}

