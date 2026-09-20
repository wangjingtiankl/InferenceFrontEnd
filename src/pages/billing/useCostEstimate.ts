import { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgQuery } from '@/lib/queries'
import { fetchTrainingEstimate, type TrainingCostEstimate } from '@/lib/resources/billing'
import { gpuKeys, fetchGpuCatalogEntries } from '@/lib/resources/gpu'

export function useCostEstimate() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { activeOrgId } = useOrg()
  const [modelSizeB, setModelSizeB] = useState<number>(7)
  const [datasetRows, setDatasetRows] = useState<number>(10000)
  const [method, setMethod] = useState('lora')
  const [epochs, setEpochs] = useState<number>(3)
  const [gpuType, setGpuType] = useState('A100-80GB')
  const [gpuCount, setGpuCount] = useState<number>(1)
  const [result, setResult] = useState<TrainingCostEstimate | null>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)

  const catalogQuery = useOrgQuery(gpuKeys.catalog, (orgId) => fetchGpuCatalogEntries(orgId))

  // Canonical entries from @/lib/resources/gpu — the option value is the GPU type id.
  const gpuOptions: string[] = useMemo(() => {
    return (catalogQuery.data ?? []).map((g) => g.id).filter((s) => s && s !== '—')
  }, [catalogQuery.data])

  const handleEstimate = async () => {
    if (!activeOrgId) return
    setErr(null)
    setDateError(null)
    setLoading(true)
    try {
      const r = await fetchTrainingEstimate(activeOrgId, { modelSizeB, datasetRows, method, epochs, gpuType, gpuCount })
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
  }
}
