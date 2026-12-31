import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOrgQuery } from '@/lib/queries'
import { fetchDatasets, datasetsKeys } from '@/lib/resources/datasets'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import { billingKeys, fetchTrainingEstimate, type TrainingEstimateInput } from '@/lib/resources/billing'
import { fetchTrainingQuote, trainingKeys, type TrainingQuoteInput } from '@/lib/resources/training'
import { fetchProjects, projectsKeys } from '@/lib/resources/projects'
import { useOrg } from '@/stores/org'
import type { TrainingJob, ModelVersion, Dataset, Model } from '@/types/api'
import { isTrainableBase, quantizationConflict } from './constants'
import { SK } from '@/lib/storageKeys'

const NO_DATASETS: Dataset[] = []
const NO_MODELS: Model[] = []

export function useJobForm() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { activeOrgId } = useOrg()
  const linkedModel = searchParams.get('modelId') ?? ''
  const linkedVersion = searchParams.get('versionId') ?? ''
  const linkedDataset = searchParams.get('datasetId') ?? ''
  const linkedProject = searchParams.get('projectId') ?? ''
  const [baseModelId, setBaseModelId] = useState(linkedModel)
  const [requestedVersionId, setBaseVersionId] = useState(linkedVersion)
  const [datasetId, setDatasetId] = useState(linkedDataset)
  const [method, setMethod] = useState<TrainingJob['method']>('lora')
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem(SK.trainingAdvanced) === 'true' : false
    } catch {
      return false
    }
  })
  const [datasetSearch, setDatasetSearch] = useState('')
  const [projectId, setProjectId] = useState(linkedProject)

  useEffect(() => {
    try {
      localStorage.setItem(SK.trainingAdvanced, String(advancedOpen))
    } catch {
    }
  }, [advancedOpen])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- syncing URL query param
    if (linkedDataset) setDatasetId(linkedDataset)
    if (linkedModel) {
      setBaseModelId(linkedModel)
      setBaseVersionId(linkedVersion)
    }
    if (linkedProject) setProjectId(linkedProject)
  }, [linkedDataset, linkedModel, linkedVersion, linkedProject])

  const projectsQ = useOrgQuery(projectsKeys.list, (orgId) => fetchProjects(orgId))
  useEffect(() => {
    if (projectsQ.isSuccess && projectId && !projectsQ.data.some((p) => p.id === projectId)) {
      // oxlint-disable-next-line react/set-state-in-effect -- dropping a project outside the active org
      setProjectId('')
    }
  }, [projectsQ.isSuccess, projectsQ.data, projectId])

  const prevOrgRef = useRef<string | null>(activeOrgId)
  useEffect(() => {
    if (prevOrgRef.current !== null && prevOrgRef.current !== activeOrgId) {
      prevOrgRef.current = activeOrgId
      // oxlint-disable-next-line react/set-state-in-effect -- org switch invalidates org-scoped selections
      setBaseModelId('')
      setBaseVersionId('')
      setDatasetId('')
      setProjectId('')
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        next.delete('modelId')
        next.delete('versionId')
        next.delete('datasetId')
        next.delete('projectId')
        return next
      }, { replace: true })
    } else if (prevOrgRef.current === null) {
      prevOrgRef.current = activeOrgId
    }
  }, [activeOrgId, setSearchParams])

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

  const selectedVersion = versionOptions.find((version) => version.id === requestedVersionId)
  const baseVersionId = selectedVersion?.id ?? ''
  const selectedDataset = datasetOptions.find((dataset) => dataset.id === datasetId)
  const estimateInput = useMemo<TrainingEstimateInput | null>(() => {
    const modelSizeB = selectedVersion?.detectionResult?.parameterCount
    const datasetRows = selectedDataset?.rowCount
    if (typeof modelSizeB !== 'number' || !Number.isFinite(modelSizeB) || modelSizeB <= 0) return null
    if (typeof datasetRows !== 'number' || !Number.isFinite(datasetRows) || datasetRows <= 0) return null
    if (quantizationConflict(selectedVersion, method)) return null
    return { modelSizeB, datasetRows, method, epochs: 3, quantization: selectedVersion?.quantization ?? null }
  }, [selectedVersion, selectedDataset, method])
  const estimateQ = useOrgQuery(
    billingKeys.trainingEstimate(estimateInput),
    (orgId) => {
      if (!estimateInput) throw new Error('training estimate inputs incomplete')
      return fetchTrainingEstimate(orgId, estimateInput)
    },
    { enabled: estimateInput !== null },
  )

  const quoteInput = useMemo<TrainingQuoteInput | null>(() => {
    if (!baseModelId || !baseVersionId || !datasetId) return null
    if (versionsQ.isLoading) return null
    if (selectedVersion && quantizationConflict(selectedVersion, method)) return null
    return { baseModelId, baseVersionId, datasetId, method }
  }, [baseModelId, baseVersionId, datasetId, selectedVersion, method, versionsQ.isLoading])
  const quoteQ = useOrgQuery(
    trainingKeys.quote(quoteInput),
    (orgId) => {
      if (!quoteInput) throw new Error('training quote inputs incomplete')
      return fetchTrainingQuote(orgId, quoteInput)
    },
    { enabled: quoteInput !== null },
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
    quoteQ,
    quoteInput,
    datasetOptions,
    modelOptions,
    versionOptions,
    selectedVersion,
    availableVersionCount: availableVersions.length,
    filteredDatasets,
  }
}
