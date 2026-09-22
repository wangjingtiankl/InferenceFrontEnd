import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { JsonViewer } from '@/components/JsonViewer'
import { TerminalCardDark } from '@/components/blueprint/TerminalCard'
import { useCostEstimate } from './useCostEstimate'

export function EstimateBox() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])
  const {
    modelSizeB,
    setModelSizeB,
    datasetRows,
    setDatasetRows,
    method,
    setMethod,
    epochs,
    setEpochs,
    gpuType,
    setGpuType,
    gpuCount,
    setGpuCount,
    result,
    loading,
    err,
    dateError,
    gpuOptions,
    activeOrgId,
    handleEstimate,
    onSubmit,
    handleNumber,
  } = useCostEstimate()

  const costText = result != null ? cnyFmt.format(result.estimatedCostCny) : null

  const chipActive = (active: boolean) => (active ? 'border-enterprise-indigo bg-enterprise-raised text-enterprise-text' : '')

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset className="space-y-3 border border-enterprise-border bg-enterprise-surface p-3">
        <legend className="px-1 font-mono text-sm tabular-nums font-semibold tracking-wide text-enterprise-subtle">{t('billing.estimate.modelLegend')}</legend>
        <div className="space-y-1">
          <Label htmlFor="est-modelSizeB" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.modelSizeLabel')}</Label>
          <Input
            id="est-modelSizeB"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={modelSizeB}
            onChange={handleNumber(setModelSizeB)}
            className="font-mono text-sm tabular-nums"
            aria-describedby="model-help"
            autoComplete="off"
          />
          <p id="model-help" className="font-mono text-[12px] tabular-nums text-enterprise-muted">
            {t('billing.estimate.modelSizeHelp')}
          </p>
          <div className="flex gap-1.5">
            {[7, 13].map((v) => (
              <Button
                key={v}
                type="button"
                variant="outline"
                size="sm"
                className={chipActive(modelSizeB === v)}
                onClick={() => setModelSizeB(v)}
                aria-pressed={modelSizeB === v}
              >
                {v}B
              </Button>
            ))}
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-3 border border-enterprise-border bg-enterprise-surface p-3">
        <legend className="px-1 font-mono text-sm tabular-nums font-semibold tracking-wide text-enterprise-subtle">{t('billing.estimate.dataLegend')}</legend>
        <div className="space-y-1">
          <Label htmlFor="est-datasetRows" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.datasetRowsLabel')}</Label>
          <Input
            id="est-datasetRows"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={datasetRows}
            onChange={handleNumber(setDatasetRows)}
            className="font-mono text-sm tabular-nums"
            aria-describedby="dataset-help"
          />
          <div className="flex gap-1.5">
            {[10000, 50000].map((v) => (
              <Button
                key={v}
                type="button"
                variant="outline"
                size="sm"
                className={chipActive(datasetRows === v)}
                onClick={() => setDatasetRows(v)}
                aria-pressed={datasetRows === v}
              >
                {v === 10000 ? t('billing.estimate.rows10k') : t('billing.estimate.rows50k')}
              </Button>
            ))}
          </div>
          <p id="dataset-help" className="sr-only">
            {t('billing.estimate.datasetHelp')}
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="est-method" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.methodLabel')}</Label>
            <Select
              id="est-method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="font-mono text-sm tabular-nums"
              aria-describedby="method-help"
            >
              <option value="lora">{t('billing.estimate.lora')}</option>
              <option value="full_ft">{t('billing.estimate.full')}</option>
            </Select>
            <p id="method-help" className="font-mono text-[12px] tabular-nums text-enterprise-muted">
              {t('billing.estimate.methodHelp')}
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="est-epochs" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.epochsLabel')}</Label>
            <Input
              id="est-epochs"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={epochs}
              onChange={handleNumber(setEpochs)}
              className="font-mono text-sm tabular-nums"
            />
            <div className="flex gap-1.5">
              {[1, 3, 5].map((v) => (
                <Button
                  key={v}
                  type="button"
                  variant="outline"
                  size="sm"
                  className={chipActive(epochs === v)}
                  onClick={() => setEpochs(v)}
                  aria-pressed={epochs === v}
                >
                  {String(v)}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-3 border border-enterprise-border bg-enterprise-surface p-3">
        <legend className="px-1 font-mono text-sm tabular-nums font-semibold tracking-wide text-enterprise-subtle">{t('billing.estimate.computeLegend')}</legend>
        <div className="space-y-1">
          <Label htmlFor="est-gpuType" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.gpuTypeLabel')}</Label>
          {gpuOptions.length > 0 ? (
            <Select
              id="est-gpuType"
              value={gpuType}
              onChange={(e) => setGpuType(e.target.value)}
              className="font-mono text-sm tabular-nums"
              autoComplete="off"
              aria-describedby="gpu-help"
            >
              <option value="" disabled>{t('billing.estimate.selectGpu')}</option>
              {gpuOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              id="est-gpuType"
              value={gpuType}
              onChange={(e) => setGpuType(e.target.value)}
              placeholder="A100-80GB"
              className="font-mono text-sm tabular-nums"
              autoComplete="off"
              aria-describedby="gpu-help"
            />
          )}
          <p id="gpu-help" className="font-mono text-sm tabular-nums text-enterprise-muted">
            {t('billing.estimate.notSure')}{' '}
            <Link to="/deployments?selectGpu=1" className="underline underline-offset-2 hover:text-enterprise-text">
              {t('billing.estimate.viewCatalog')}
            </Link>
          </p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="est-gpuCount" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.gpuCountLabel')}</Label>
          <Input
            id="est-gpuCount"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={gpuCount}
            onChange={handleNumber(setGpuCount)}
            className="font-mono text-sm tabular-nums"
          />
          <div className="flex gap-1.5">
            {[1, 2, 4].map((v) => (
              <Button
                key={v}
                type="button"
                variant="outline"
                size="sm"
                className={chipActive(gpuCount === v)}
                onClick={() => setGpuCount(v)}
                aria-pressed={gpuCount === v}
              >
                {String(v)}
              </Button>
            ))}
          </div>
        </div>
      </fieldset>

      <div className="space-y-2">
        <p className="text-center font-mono text-sm tabular-nums text-enterprise-muted">{t('billing.estimate.estimateNote')}</p>
        <Button type="submit" variant="outline" size="default" className="w-full" disabled={loading || !activeOrgId} aria-busy={loading}>
          {loading ? t('billing.estimate.estimating') : t('billing.estimate.estimate')}
        </Button>
      </div>

      {dateError ? (
        <div className="border border-enterprise-danger/20 bg-enterprise-danger/10 p-3 font-mono text-sm tabular-nums text-enterprise-danger" role="alert">
          {dateError}
        </div>
      ) : null}

      <div aria-live="polite" role="status" className="space-y-2">
        {err ? (
          <div className="space-y-2">
            <div className="border border-enterprise-danger/20 bg-enterprise-danger/10 p-3 font-mono text-sm tabular-nums text-enterprise-danger" role="alert">
              {err}
            </div>
            <Button variant="outline" size="sm" type="button" onClick={() => void handleEstimate()}>{t('common.retry')}</Button>
          </div>
        ) : null}

        {result ? (
          <div className="space-y-2">
            <div className="border border-enterprise-border bg-enterprise-surface p-3 font-mono text-sm tabular-nums" role="status">
              {costText ? (
                <>{t('billing.estimateResult', { cost: costText, modelSizeB, method, rows: formatCount(datasetRows, locale), epochs, plural: locale === 'en' && epochs > 1 ? 's' : '', gpuCount: formatCount(gpuCount, locale), gpuType })}</>
              ) : (
                <>{t('billing.estimate.estimatedSeeDetails')}</>
              )}
            </div>
            <TerminalCardDark className="p-0 overflow-hidden">
              <div className="border-b border-enterprise-border px-3 py-2 font-mono text-sm tabular-nums text-enterprise-text/70">{t('billing.estimate.rawEstimateTitle')}</div>
              <div className="p-2">
                <JsonViewer data={result} defaultCollapsed={true} maxHeight="320px" />
              </div>
            </TerminalCardDark>
          </div>
        ) : !err ? (
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-4 text-center font-mono text-sm tabular-nums text-enterprise-muted">
            {t('billing.estimate.pickHint')}
          </div>
        ) : null}
      </div>
    </form>
  )
}
