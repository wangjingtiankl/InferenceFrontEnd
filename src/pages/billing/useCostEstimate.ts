import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { explainFieldIssues, explainError } from '@/lib/error-taxonomy'
import { fetchTrainingEstimate, type TrainingCostEstimate } from '@/lib/resources/billing'

export type EstimateMethod = 'lora' | 'qlora'

export type EstimateConfig = { modelSizeB: number; datasetRows: number; method: EstimateMethod; epochs: number }

export type EstimateResult = { estimate: TrainingCostEstimate; config: EstimateConfig }

const FIELD_LABEL_KEYS: Record<string, string> = {
  modelSizeB: 'billing.estimate.modelSizeLabel',
  datasetRows: 'billing.estimate.datasetRowsLabel',
  method: 'billing.estimate.methodLabel',
  epochs: 'billing.estimate.epochsLabel',
}

export function useCostEstimate() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { activeOrgId } = useOrg()
  const [modelSizeB, setModelSizeB] = useState<number>(7)
  const [datasetRows, setDatasetRows] = useState<number>(10000)
  const [method, setMethod] = useState<EstimateMethod>('lora')
  const [epochs, setEpochs] = useState<number>(3)
  const [result, setResult] = useState<EstimateResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const handleEstimate = async () => {
    if (!activeOrgId) return
    const config: EstimateConfig = { modelSizeB, datasetRows, method, epochs }
    setErr(null)
    setLoading(true)
    try {
      const estimate = await fetchTrainingEstimate(activeOrgId, config)
      setResult({ estimate, config })
    } catch (e) {
      setResult(null)
      const base = explainError(e, { scope: 'training', fallback: formatApiError(e, t('common.failed')), t }).message
      const issues = explainFieldIssues(e, t, (path) => {
        const key = FIELD_LABEL_KEYS[path]
        return key ? t(key) : null
      })
      setErr(issues.length > 0 ? `${base} — ${issues.join('; ')}` : base)
    } finally {
      setLoading(false)
    }
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void handleEstimate()
  }

  const handleNumber = (setter: (v: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.valueAsNumber
    if (Number.isFinite(v)) setter(v)
    else if (e.target.value === '') setter(0)
    else setter(0)
  }

  return {
    modelSizeB,
    setModelSizeB,
    datasetRows,
    setDatasetRows,
    method,
    setMethod,
    epochs,
    setEpochs,
    result,
    loading,
    err,
    activeOrgId,
    handleEstimate,
    onSubmit,
    handleNumber,
  }
}
