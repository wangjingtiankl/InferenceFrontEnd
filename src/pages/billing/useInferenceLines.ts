import { useState, useMemo, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgQuery } from '@/lib/queries'
import { formatApiError } from '@/lib/api'
import { usageWindow, fetchInferenceLines, billingKeys } from '@/lib/resources/billing'
import type { InferenceBillingLine } from '@/types/api'

// Page 1 rides useOrgQuery per committed filter set; "load more" continues the
// SAME keyset walk by echoing cursor + snapshotTime back — never a fresh walk
// mid-page.
export function useInferenceLines(rangeFrom: string, rangeTo: string) {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { activeOrgId } = useOrg()
  const [kindFilter, setKindFilter] = useState<'' | 'request' | 'occupancy_cycle'>('')
  const [depInput, setDepInput] = useState('')
  const [depFilter, setDepFilter] = useState('')
  const [extraLines, setExtraLines] = useState<InferenceBillingLine[]>([])
  const [walk, setWalk] = useState<{ nextCursor: string | null; snapshotTime: string | null; linesAvailableFrom: string | null }>({
    nextCursor: null,
    snapshotTime: null,
    linesAvailableFrom: null,
  })
  const [moreLoading, setMoreLoading] = useState(false)
  const [moreErr, setMoreErr] = useState<string | null>(null)

  const { startDate, endDate } = usageWindow(rangeFrom, rangeTo)
  const first = useOrgQuery(
    billingKeys.inferenceLines(rangeFrom, rangeTo, kindFilter, depFilter),
    (orgId) =>
      fetchInferenceLines(orgId, {
        startDate,
        endDate,
        kind: kindFilter === '' ? undefined : kindFilter,
        deploymentId: depFilter === '' ? undefined : depFilter,
        limit: 50,
      }),
    { enabled: !!rangeFrom && !!rangeTo },
  )

  // A refreshed page 1 starts a new walk: drop appended pages and re-capture
  // the cursor/snapshot pair from the response.
  const firstData = first.data
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- a refreshed page 1 starts a new walk; the reset belongs to the data, not to a render
    setExtraLines([])
    setMoreErr(null)
    setWalk({
      nextCursor: firstData?.nextCursor ?? null,
      snapshotTime: firstData?.snapshotTime ?? null,
      linesAvailableFrom: firstData?.linesAvailableFrom ?? null,
    })
  }, [firstData])

  const lines = useMemo(() => [...(firstData?.lines ?? []), ...extraLines], [firstData, extraLines])

  const loadMore = async () => {
    if (!activeOrgId || !walk.nextCursor || !walk.snapshotTime) return
    setMoreLoading(true)
    setMoreErr(null)
    try {
      const next = await fetchInferenceLines(activeOrgId, {
        startDate,
        endDate,
        kind: kindFilter === '' ? undefined : kindFilter,
        deploymentId: depFilter === '' ? undefined : depFilter,
        limit: 50,
        cursor: walk.nextCursor,
        snapshotTime: walk.snapshotTime,
      })
      setExtraLines((prev) => [...prev, ...next.lines])
      setWalk((w) => ({ ...w, nextCursor: next.nextCursor }))
    } catch (e) {
      setMoreErr(formatApiError(e, t('billing.lines.loadMoreFailed')))
    } finally {
      setMoreLoading(false)
    }
  }

  // The table's deploy marker: a window starting before it is PARTIAL — the
  // line sum understates the usage aggregate for that span (documented gap).
  const partialWindow = walk.linesAvailableFrom !== null && new Date(startDate) < new Date(walk.linesAvailableFrom)

  return {
    kindFilter,
    setKindFilter,
    depInput,
    setDepInput,
    setDepFilter,
    first,
    lines,
    walk,
    moreLoading,
    moreErr,
    loadMore,
    partialWindow,
  }
}
