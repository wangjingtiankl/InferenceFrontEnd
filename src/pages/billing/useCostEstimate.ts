import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { fetchTrainingEstimate, type TrainingCostEstimate } from '@/lib/resources/billing'

// ADR-0052 §the training face: the tenant declares the JOB (model size,
// dataset rows, method, epochs) and the platform declares the machine — the
// request names no card and no card count.
export type EstimateMethod = 'lora' | 'qlora'

export function useCostEstimate() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { activeOrgId } = useOrg()
  const [modelSizeB, setModelSizeB] = useState<number>(7)
  const [datasetRows, setDatasetRows] = useState<number>(10000)
  const [method, setMethod] = useState<EstimateMethod>('lora')
  const [epochs, setEpochs] = useState<number>(3)
  const [result, setResult] = useState<TrainingCostEstimate | null>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)

  const handleEstimate = async () => {
    if (!activeOrgId) return
    setErr(null)
    setDateError(null)
    setLoading(true)
    try {
      const r = await fetchTrainingEstimate(activeOrgId, { modelSizeB, datasetRows, method, epochs })
      setResult(r)
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('common.failed'))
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
    dateError,
    activeOrgId,
    handleEstimate,
    onSubmit,
    handleNumber,
  }
}
