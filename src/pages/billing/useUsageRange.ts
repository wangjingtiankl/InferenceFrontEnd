import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOrgQuery } from '@/lib/queries'
import { toDateInput } from '@/lib/utils'
import { usageWindow, fetchInferenceUsage, fetchTrainingUsage, fetchStorageUsage, billingKeys } from '@/lib/resources/billing'

// Billing's committed date range: from/to are the form inputs, range is the
// committed pair the three usage queries key on (commit happens in
// handleFetch/handlePreset, never live on keystroke).
export function useUsageRange() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const weekAgoIso = toDateInput(new Date(Date.now() - 7 * 864e5).toISOString())
  const todayIso = toDateInput(new Date().toISOString())
  const [from, setFrom] = useState(() => weekAgoIso)
  const [to, setTo] = useState(() => todayIso)
  const [range, setRange] = useState(() => ({ from: weekAgoIso, to: todayIso }))
  const [dateError, setDateError] = useState<string | null>(null)
  const [lastFetchedAt, setLastFetchedAt] = useState<Date | null>(null)
  function isInvalidRange(a: string, b: string): boolean {
    if (!a || !b) return true
    const da = new Date(a)
    const db = new Date(b)
    if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return true
    return da > db
  }
  const isRangeInvalid = isInvalidRange(from, to)
  const isSevenActive = (() => {
    if (!from || !to) return false
    const toDate = new Date(`${to}T00:00:00Z`)
    if (Number.isNaN(toDate.getTime())) return false
    const expectedFrom = toDateInput(new Date(toDate.getTime() - 7 * 864e5).toISOString())
    return from === expectedFrom
  })()
  const isThirtyActive = (() => {
    if (!from || !to) return false
    const toDate = new Date(`${to}T00:00:00Z`)
    if (Number.isNaN(toDate.getTime())) return false
    const expectedFrom = toDateInput(new Date(toDate.getTime() - 30 * 864e5).toISOString())
    return from === expectedFrom
  })()

  const inference = useOrgQuery(
    billingKeys.inference(range.from, range.to),
    (orgId) => {
      if (!range.from || !range.to) throw new Error(t('billing.selectBothDates'))
      const { startDate, endDate } = usageWindow(range.from, range.to)
      return fetchInferenceUsage(orgId, startDate, endDate)
    },
    { enabled: !!range.from && !!range.to },
  )

  const training = useOrgQuery(
    billingKeys.training(range.from, range.to),
    (orgId) => {
      if (!range.from || !range.to) throw new Error(t('billing.selectBothDates'))
      const { startDate, endDate } = usageWindow(range.from, range.to)
      return fetchTrainingUsage(orgId, startDate, endDate)
    },
    { enabled: !!range.from && !!range.to },
  )

  const storage = useOrgQuery(
    billingKeys.storage(range.from, range.to),
    (orgId) => {
      if (!range.from || !range.to) throw new Error(t('billing.selectBothDates'))
      const { startDate, endDate } = usageWindow(range.from, range.to)
      return fetchStorageUsage(orgId, startDate, endDate)
    },
    { enabled: !!range.from && !!range.to },
  )

  const isFetching = !!inference.isFetching || !!training.isFetching || !!storage.isFetching

  const inferenceUsage = inference.data?.usage
  const trainingUsage = training.data?.usage
  const storageUsage = storage.data?.usage
  const usageReady = !inference.isLoading && !training.isLoading && !storage.isLoading
  const hasAnyData = (inferenceUsage?.value ?? 0) > 0 || (trainingUsage?.value ?? 0) > 0 || (storageUsage?.value ?? 0) > 0

  const handleFetch = () => {
    if (!from || !to) {
      setDateError(t('billing.selectBothDates'))
      return
    }
    if (isInvalidRange(from, to)) {
      setDateError(t('billing.fromBeforeTo'))
      return
    }
    setDateError(null)
    setRange({ from, to })
    setLastFetchedAt(new Date())
  }

  const handlePreset = (days: number) => {
    const toVal = toDateInput(new Date().toISOString())
    const f = toDateInput(new Date(Date.now() - days * 864e5).toISOString())
    setFrom(f)
    setTo(toVal)
    if (isInvalidRange(f, toVal)) {
      setDateError(t('billing.fromBeforeTo'))
      return
    }
    setDateError(null)
    setRange({ from: f, to: toVal })
    setLastFetchedAt(new Date())
  }

  return {
    from,
    setFrom,
    to,
    setTo,
    range,
    dateError,
    lastFetchedAt,
    isRangeInvalid,
    isSevenActive,
    isThirtyActive,
    inference,
    training,
    storage,
    isFetching,
    inferenceUsage,
    trainingUsage,
    storageUsage,
    usageReady,
    hasAnyData,
    handleFetch,
    handlePreset,
  }
}
