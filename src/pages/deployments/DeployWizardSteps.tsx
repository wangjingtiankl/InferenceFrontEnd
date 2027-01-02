import { shortId } from '@/lib/unwrap'
import { StepShell } from '@/components/StepShell'
import { useTranslation } from 'react-i18next'
import { formatDeclaredSpec } from '@/lib/declaredSpec'
import { StepPickModel } from './StepPickModel'
import { StepPickVersion } from './StepPickVersion'
import { StepReservedDeclaration } from './StepReservedDeclaration'
import { StepDeployConfig } from './StepDeployConfig'
import type { DeployWizard } from './useDeployWizard'
import type { DeploymentsList } from './useDeploymentsList'

export function DeployWizardSteps({ w, list }: { w: DeployWizard; list: DeploymentsList['list'] }) {
  const { t } = useTranslation()
  const {
    expertMode,
    step,
    setStep,
    modelId,
    versionId,
    name,
    reservedSellable,
    versions,
    selectedModel,
    canShowStep2,
    canShowStep3,
    canShowStep4,
    create,
  } = w

  const modelSummary = modelId.trim()
    ? `${String((selectedModel as unknown as Record<string, unknown> | null)?.name ?? shortId(modelId))} · ${shortId(modelId)}`
    : undefined
  const selectedVersion = versionId
    ? versions.find((v) => String((v as unknown as Record<string, unknown>).id ?? '') === versionId)
    : undefined
  const versionTag = selectedVersion ? String((selectedVersion as unknown as Record<string, unknown>).tag ?? '') : ''
  const versionSummary = versionId.trim() ? [selectedVersion?.versionNumber != null ? `#${selectedVersion.versionNumber}` : versionId, versionTag].filter(Boolean).join(' · ') : undefined
  const reservedSummary = reservedSellable ? formatDeclaredSpec(reservedSellable.echo) : undefined
  const createdName = create.isSuccess
    ? String((create.data as unknown as Record<string, unknown> | undefined)?.name ?? '')
    : ''
  const deploySummary = name.trim() || createdName || undefined

  const expandAll = expertMode

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-1 text-sm">
          <strong className="break-all">{[modelSummary, versionSummary, deploySummary].filter(Boolean).join(' / ')}</strong>
          <p className="text-enterprise-muted">{t('deployments.deployConfig.reservedHint')}</p>
        </div>
        <div className="inline-flex rounded-control border border-enterprise-border bg-enterprise-surface p-0.5 text-xs">
          <button
            type="button"
            onClick={() => w.setExpertMode(false)}
            aria-pressed={!expertMode}
            className={`rounded-control px-2.5 py-1 font-medium transition-colors motion-reduce:transition-none ${!expertMode ? 'bg-enterprise-indigo text-white' : 'text-enterprise-muted hover:text-enterprise-text'}`}
          >
            {t('deployments.guidedMode')}
          </button>
          <button
            type="button"
            onClick={() => w.setExpertMode(true)}
            aria-pressed={expertMode}
            className={`rounded-control px-2.5 py-1 font-medium transition-colors motion-reduce:transition-none ${expertMode ? 'bg-enterprise-indigo text-white' : 'text-enterprise-muted hover:text-enterprise-text'}`}
          >
            {t('deployments.expertMode')}
          </button>
        </div>
      </div>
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
          title={t('deployments.wizard.declare')}
          desc={t(w.reservedArm === 'speech' ? 'deployments.reserved.speechDeclarationDesc' : 'deployments.reserved.declarationDesc')}
          current={expandAll || step === 3}
          done={!!reservedSellable}
          unlocked={expandAll || canShowStep3}
          summary={reservedSummary}
          lockedHint={t('deployments.wizard.locked')}
          onOpen={() => setStep(3)}
          idPrefix="deploy-step"
        >
          <StepReservedDeclaration w={w} />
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
