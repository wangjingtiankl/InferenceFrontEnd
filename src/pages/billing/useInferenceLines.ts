import { useState, useMemo, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import {
  appendWalkPage,
  beginWalkLoad,
  failWalkLoad,
  isCurrentWalk,
  startWalk,
  walkSig,
  type WalkState,
} from '@/lib/keyset-walk'
import { useOrgQuery } from '@/lib/queries'
import { formatApiError } from '@/lib/api'
import { usageWindow, fetchInferenceLines, billingKeys } from '@/lib/resources/billing'
import type { InferenceBillingLine } from '@/types/api'

type BillingWalkPayload = {
  snapshotTime: string | null
  linesAvailableFrom: string | null
}

const NO_EXTRA: InferenceBillingLine[] = []

export function useInferenceLines(rangeFrom: string, rangeTo: string, initialDeployment = '') {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { activeOrgId } = useOrg()
  const [kindFilter, setKindFilter] = useState<'' | 'request' | 'occupancy_cycle'>('')
  const [depInput, setDepInput] = useState(initialDeployment)
  const [depFilter, setDepFilter] = useState(initialDeployment)

  useEffect(() => {
    if (!initialDeployment) return
    // oxlint-disable-next-line react/set-state-in-effect -- syncing URL query param
    setDepInput(initialDeployment)
    setDepFilter(initialDeployment)
  }, [initialDeployment])

  const sig = walkSig(activeOrgId, kindFilter, depFilter, rangeFrom, rangeTo)
  const [walk, setWalk] = useState<WalkState<InferenceBillingLine, BillingWalkPayload>>(
    startWalk<InferenceBillingLine, BillingWalkPayload>(sig, null, {
      snapshotTime: null,
      linesAvailableFrom: null,
    }),
  )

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

  const firstData = first.data
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- a refreshed page 1 starts a new walk; the reset belongs to the data, not to a render
    setWalk(
      startWalk<InferenceBillingLine, BillingWalkPayload>(sig, firstData?.nextCursor ?? null, {
        snapshotTime: firstData?.snapshotTime ?? null,
        linesAvailableFrom: firstData?.linesAvailableFrom ?? null,
      }),
    )
  }, [firstData, sig])

  const isCurrent = isCurrentWalk(walk, sig)
  const extraLines = isCurrent ? walk.extra : NO_EXTRA
  const moreErr = isCurrent ? walk.err : null
  const moreLoading = isCurrent && walk.loading
  const walkCursor = isCurrent ? walk.cursor : (firstData?.nextCursor ?? null)
  const snapshotTime = isCurrent ? walk.snapshotTime : (firstData?.snapshotTime ?? null)
  const linesAvailableFrom = isCurrent
    ? walk.linesAvailableFrom
    : (firstData?.linesAvailableFrom ?? null)

  const lines = useMemo(() => [...(firstData?.lines ?? []), ...extraLines], [firstData, extraLines])

  const loadMore = async () => {
    if (!activeOrgId || !walkCursor || !snapshotTime) return
    const responseSig = sig
    const cursor = walkCursor
    setWalk((prev) => beginWalkLoad(prev, responseSig))
    try {
      const next = await fetchInferenceLines(activeOrgId, {
        startDate,
        endDate,
        kind: kindFilter === '' ? undefined : kindFilter,
        deploymentId: depFilter === '' ? undefined : depFilter,
        limit: 50,
        cursor,
        snapshotTime,
      })
      setWalk((prev) => appendWalkPage(prev, responseSig, next.lines, next.nextCursor))
    } catch (e) {
      setWalk((prev) =>
        failWalkLoad(prev, responseSig, formatApiError(e, t('billing.lines.loadMoreFailed'))),
      )
    }
  }

  const partialWindow = linesAvailableFrom !== null && new Date(startDate) < new Date(linesAvailableFrom)

  return {
    kindFilter,
    setKindFilter,
    depInput,
    setDepInput,
    depFilter,
    setDepFilter,
    first,
    lines,
    nextCursor: walkCursor,
    linesAvailableFrom,
    moreLoading,
    moreErr,
    loadMore,
    partialWindow,
  }
}
