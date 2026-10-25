import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOrgQuery } from '@/lib/queries'
import { fetchDatasets, datasetsKeys } from '@/lib/resources/datasets'
import { fetchModels, fetchModelVersions, modelsKeys } from '@/lib/resources/models'
import type { TrainingJob, ModelVersion, Dataset, Model } from '@/types/api'
import { isTrainableBase } from './constants'
import { SK } from '@/lib/storageKeys'

/** The empty lists are CONSTANTS, not a fresh `[]` per render — an inline literal
 *  gives the array a new identity every render and defeats the `useMemo`s that
 *  depend on it (the lint flags exactly that). */
const NO_DATASETS: Dataset[] = []
const NO_MODELS: Model[] = []

export function useJobForm() {
  const [searchParams] = useSearchParams()
  const [baseModelId, setBaseModelId] = useState('')
  const [baseVersionId, setBaseVersionId] = useState('')
  const [datasetId, setDatasetId] = useState('')
  // ADR-0045: the picker offers LoRA/QLoRA only — lora is the default method.
  const [method, setMethod] = useState<TrainingJob['method']>('lora')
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
  // ADR-0045 base admission, bound ADR-0071: available AND detected ≤16B —
  // missing detection
  // hides the version (never guess). availableVersionCount keeps the raw
  // available count so the form can distinguish "no versions at all" from
  // "versions exist but none in training scope".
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
    datasetOptions,
    modelOptions,
    versionOptions,
    availableVersionCount: availableVersions.length,
    filteredDatasets,
  }
}
