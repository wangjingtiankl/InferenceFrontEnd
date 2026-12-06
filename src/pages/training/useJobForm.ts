import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOrgQuery } from '@/lib/queries'
import { fetchDatasets, datasetsKeys } from '@/lib/resources/datasets'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { billingKeys, fetchTrainingEstimate, type TrainingEstimateInput } from '@/lib/resources/billing'
import type { TrainingJob, ModelVersion, Dataset, Model } from '@/types/api'
import { isTrainableBase } from './constants'
import { SK } from '@/lib/storageKeys'

const NO_DATASETS: Dataset[] = []
const NO_MODELS: Model[] = []

export function useJobForm() {
  const [searchParams] = useSearchParams()
  const [baseModelId, setBaseModelId] = useState('')
  const [baseVersionId, setBaseVersionId] = useState('')
  const [datasetId, setDatasetId] = useState('')
  const [method, setMethod] = useState<TrainingJob['method']>('lora')
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem(SK.trainingAdvanced) === 'true' : false
    } catch {
      return false
    }
  })
  const [datasetSearch, setDatasetSearch] = useState('')
  const [projectId, setProjectId] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(SK.trainingAdvanced, String(advancedOpen))
    } catch {
    }
  }, [advancedOpen])

  useEffect(() => {
    const ds = searchParams.get('datasetId')
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is an external system; an effect is the documented way to sync it
    if (ds) setDatasetId(ds)
  }, [searchParams])

  const datasets = useOrgQuery(datasetsKeys.list, (orgId) => fetchDatasets(orgId))

  const modelsQ = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId))

  const versionsQ = useOrgQuery(
    modelsKeys.versions(baseModelId),
    (orgId) => fetchModelVersions(orgId, baseModelId),
    { enabled: !!baseModelId },
  )

  const datasetOptions = datasets.data?.datasets ?? NO_DATASETS
  const modelOptions = modelsQ.data?.models ?? NO_MODELS
  const availableVersions = ((versionsQ.data as unknown as ModelVersion[] | undefined) ?? []).filter(
    (v) => (v as unknown as Record<string, unknown>).lifecycleState === 'available',
  )
  const versionOptions = availableVersions.filter((v) => isTrainableBase((v as unknown as Record<string, unknown>).detectionResult))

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

  const selectedVersion = versionOptions.find((version) => version.id === baseVersionId)
  const selectedDataset = datasetOptions.find((dataset) => dataset.id === datasetId)
  const estimateInput = useMemo<TrainingEstimateInput | null>(() => {
    const modelSizeB = selectedVersion?.detectionResult?.parameterCount
    const datasetRows = selectedDataset?.rowCount
    if (typeof modelSizeB !== 'number' || !Number.isFinite(modelSizeB) || modelSizeB <= 0) return null
    if (typeof datasetRows !== 'number' || !Number.isFinite(datasetRows) || datasetRows <= 0) return null
    return { modelSizeB, datasetRows, method, epochs: 3 }
  }, [selectedVersion, selectedDataset, method])
  const estimateQ = useOrgQuery(
    billingKeys.trainingEstimate(estimateInput),
    (orgId) => {
      if (!estimateInput) throw new Error('training estimate inputs incomplete')
      return fetchTrainingEstimate(orgId, estimateInput)
    },
    { enabled: estimateInput !== null },
  )

  return {
    baseModelId,
    setBaseModelId,
    baseVersionId,
    setBaseVersionId,
    datasetId,
    setDatasetId,
    method,
    setMethod,
    advancedOpen,
    setAdvancedOpen,
    datasetSearch,
    setDatasetSearch,
    projectId,
    setProjectId,
    datasets,
    modelsQ,
    versionsQ,
    estimateQ,
    datasetOptions,
    modelOptions,
    versionOptions,
    availableVersionCount: availableVersions.length,
    filteredDatasets,
  }
}
