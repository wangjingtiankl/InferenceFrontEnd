import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOrgQuery } from '@/lib/queries'
import { fetchDatasets, datasetsKeys } from '@/lib/resources/datasets'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { gpuKeys, fetchGpuCatalogEntries, type GpuCatalogEntry } from '@/lib/resources/gpu'
import { useTranslation } from 'react-i18next'
import type { TrainingJob, ModelVersion } from '@/types/api'
import { FALLBACK_GPU_TYPES, RECOMMENDED_GPUS, isTrainableBase } from './constants'
import { SK } from '@/lib/storageKeys'

export function useJobForm() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const [baseModelId, setBaseModelId] = useState('')
  const [baseVersionId, setBaseVersionId] = useState('')
  const [datasetId, setDatasetId] = useState('')
  // ADR-0045: the picker offers LoRA/QLoRA only — lora is the default method.
  const [method, setMethod] = useState<TrainingJob['method']>('lora')
  const [gpuType, setGpuType] = useState('A100-80G')
  const [gpuCount, setGpuCount] = useState<number | ''>(1)
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem(SK.trainingAdvanced) === 'true' : false
    } catch {
      return false
    }
  })
  const [datasetSearch, setDatasetSearch] = useState('')
  // gh #199 — optional client-project attribution; '' = unattributed (field
  // omitted from the submit payload).
  const [projectId, setProjectId] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(SK.trainingAdvanced, String(advancedOpen))
    } catch {
      // ignore
    }
  }, [advancedOpen])

  // 数据集行「用于训练」深链：/training?datasetId=… 预选数据集
  useEffect(() => {
    const ds = searchParams.get('datasetId')
    if (ds) setDatasetId(ds)
  }, [searchParams])

  const datasets = useOrgQuery(datasetsKeys.list, (orgId) => fetchDatasets(orgId))

  const modelsQ = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId))

  const versionsQ = useOrgQuery(
    modelsKeys.versions(baseModelId),
    (orgId) => fetchModelVersions(orgId, baseModelId),
    { enabled: !!baseModelId },
  )

  const gpuCatalog = useOrgQuery(gpuKeys.catalog, (orgId) => fetchGpuCatalogEntries(orgId))

  const datasetOptions = datasets.data?.datasets ?? []
  const modelOptions = modelsQ.data?.models ?? []
  const availableVersions = ((versionsQ.data as unknown as ModelVersion[] | undefined) ?? []).filter(
    (v) => (v as unknown as Record<string, unknown>).lifecycleState === 'available',
  )
  // ADR-0045 base admission: available AND detected ≤14B — missing detection
  // hides the version (never guess). availableVersionCount keeps the raw
  // available count so the form can distinguish "no versions at all" from
  // "versions exist but none in training scope".
  const versionOptions = availableVersions.filter((v) => isTrainableBase((v as unknown as Record<string, unknown>).detectionResult))

  const catalogTypes = useMemo((): Array<{ name: string; vramGb?: number }> => {
    // Canonical catalog entries from @/lib/resources/gpu — the tenant catalog
    // carries no price fields (issue 11); options show name + VRAM only.
    const parsed = (gpuCatalog.data ?? []).map((e: GpuCatalogEntry) => ({
      name: e.name || e.id,
      vramGb: Math.round(e.vramMb / 1024),
    }))
    if (parsed.length) return parsed
    return FALLBACK_GPU_TYPES.map((n) => ({ name: n }))
  }, [gpuCatalog.data])

  const filteredDatasets = useMemo(() => {
    const q = datasetSearch.trim().toLowerCase()
    if (!q) return datasetOptions
    return datasetOptions.filter((d) => {
      const r = d as unknown as Record<string, unknown>
      const name = String(r.name ?? '').toLowerCase()
      const id = String(r.id ?? '').toLowerCase()
      const fmt = String(r.format ?? '').toLowerCase()
      return name.includes(q) || id.includes(q) || fmt.includes(q)
    })
  }, [datasetOptions, datasetSearch])

  const recommendedForMethod = RECOMMENDED_GPUS[method] ?? []
  const isRecommendedGpu = recommendedForMethod.includes(gpuType)

  const gpuHint = useMemo(() => {
    if (isRecommendedGpu) {
      if (method === 'qlora' && gpuType === 'T4-16G') return t('training.recommend.t4Qlora')
      if (method === 'qlora') return t('training.recommend.qloraLow')
      if (method === 'lora') return t('training.recommend.loraLight')
      return t('training.recommend.matched')
    }
    return t('training.recommend.notRecommended')
  }, [isRecommendedGpu, method, gpuType])

  return {
    baseModelId,
    setBaseModelId,
    baseVersionId,
    setBaseVersionId,
    datasetId,
    setDatasetId,
    method,
    setMethod,
    gpuType,
    setGpuType,
    gpuCount,
    setGpuCount,
    advancedOpen,
    setAdvancedOpen,
    datasetSearch,
    setDatasetSearch,
    projectId,
    setProjectId,
    datasets,
    modelsQ,
    versionsQ,
    gpuCatalog,
    datasetOptions,
    modelOptions,
    versionOptions,
    availableVersionCount: availableVersions.length,
    catalogTypes,
    filteredDatasets,
    recommendedForMethod,
    isRecommendedGpu,
    gpuHint,
  }
}
