import { Input, Label, Select } from '@/components/ui/input'
import { TRAINING_ACTIVE_STATES, TRAINING_TERMINAL_STATES } from '@/lib/states'
import { formatCount } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { useTranslation } from 'react-i18next'
import type { useJobForm } from './useJobForm'

export function JobFormAdvanced({
  form,
  stateCounts,
  filterState,
  setFilterState,
  onModelChange,
  onVersionEdit,
  onDatasetEdit,
}: {
  form: ReturnType<typeof useJobForm>
  stateCounts: Map<string, number>
  filterState: string
  setFilterState: (v: string) => void
  onModelChange: (id: string) => void
  onVersionEdit: (v: string) => void
  onDatasetEdit: (v: string) => void
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const {
    baseModelId,
    baseVersionId,
    datasetId,
    advancedOpen,
    setAdvancedOpen,
  } = form
  const handleModelChange = onModelChange
  const handleVersionEdit = onVersionEdit
  const handleDatasetEdit = onDatasetEdit

  return (
          <div className="border-t border-enterprise-border pt-3">
            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              aria-expanded={advancedOpen}
              aria-controls="training-advanced"
              className="inline-flex min-h-8 w-full items-center justify-between rounded-none border border-enterprise-border bg-enterprise-bg px-3 py-2 text-xs text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none"
            >
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full border ${advancedOpen ? 'bg-enterprise-indigo border-enterprise-indigo' : 'bg-transparent border-enterprise-muted'}`} />
                {t('training.advanced')} {advancedOpen ? t('training.advancedCollapse') : t('training.advancedExpand')}
              </span>
              <span aria-hidden="true" className="ml-2 text-enterprise-subtle">{advancedOpen ? '−' : '+'}</span>
            </button>

            {advancedOpen ? (
              <div id="training-advanced" className="mt-3 space-y-4 rounded-none border border-enterprise-border bg-enterprise-bg p-3">
                {/* manual ULID inputs fallback */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-enterprise-text">{t('training.form.manualFallback')}</p>
                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="baseModelId-manual">{t('training.form.baseModelIdManual')}</Label>
                      <Input
                        id="baseModelId-manual"
                        value={baseModelId}
                        onChange={(e) => handleModelChange(e.target.value)}
                        placeholder={t('training.placeholders.modelUlid')}
                        className="font-mono text-xs focus-visible:ring-enterprise-indigo"
                      />
                      <span className="block text-xs leading-none text-enterprise-muted">{t('training.form.pasteUlid')}</span>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="baseVersionId-manual">{t('training.form.baseVersionIdManual')}</Label>
                      <Input
                        id="baseVersionId-manual"
                        value={baseVersionId}
                        onChange={(e) => handleVersionEdit(e.target.value)}
                        placeholder={t('training.placeholders.versionUlid')}
                        className="font-mono text-xs focus-visible:ring-enterprise-indigo"
                        disabled={!baseModelId}
                      />
                      <span className="block text-xs leading-none text-enterprise-muted">{t('training.availableVersionPaste')}</span>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="datasetId-manual">{t('training.form.datasetIdManual')}</Label>
                      <Input
                        id="datasetId-manual"
                        value={datasetId}
                        onChange={(e) => handleDatasetEdit(e.target.value)}
                        placeholder={t('training.placeholders.datasetUlid')}
                        className="font-mono text-xs focus-visible:ring-enterprise-indigo"
                      />
                      <span className="block text-xs leading-none text-enterprise-muted">{t('training.pasteOrSelect')}</span>
                    </div>
                  </div>
                </div>

                {/* state filter fallback — original Select */}
                <div className="space-y-1.5 border-t border-enterprise-border pt-3">
                  <Label htmlFor="training-state-select-advanced">{t('training.form.serverStateFilter')}</Label>
                  <Select
                    id="training-state-select-advanced"
                    value={filterState}
                    onChange={(e) => setFilterState(e.target.value)}
                    className="h-9 w-full max-w-[320px] rounded-none border-enterprise-border bg-enterprise-surface font-mono text-xs text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:ring-enterprise-indigo"
                    aria-label={t('training.aria.filterByState')}
                  >
                    <option value="">{t('training.form.allStatesServer')}</option>
                    <optgroup label={t('training.optgroup.active', { count: formatCount(TRAINING_ACTIVE_STATES.length, locale) })}>
                      {TRAINING_ACTIVE_STATES.map((s) => {
                        const c = stateCounts.get(s) ?? 0
                        const stateLabel = t(`training.states.${s}`, { defaultValue: s })
                        return (
                          <option key={s} value={s}>
                            {c > 0 ? t('training.stateWithCount', { state: stateLabel, count: formatCount(c, locale) }) : stateLabel}
                          </option>
                        )
                      })}
                    </optgroup>
                    <optgroup label={t('training.optgroup.terminal', { count: formatCount(TRAINING_TERMINAL_STATES.length, locale) })}>
                      {TRAINING_TERMINAL_STATES.map((s) => {
                        const c = stateCounts.get(s) ?? 0
                        const stateLabel = t(`training.states.${s}`, { defaultValue: s })
                        return (
                          <option key={s} value={s}>
                            {c > 0 ? t('training.stateWithCount', { state: stateLabel, count: formatCount(c, locale) }) : stateLabel}
                          </option>
                        )
                      })}
                    </optgroup>
                  </Select>
                  <span className="block text-xs leading-4 text-enterprise-muted">{t('training.form.serverStateHint')}</span>
                </div>
              </div>
            ) : null}
          </div>
  )
}
