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

/**
 * The walk's own payload — the state that belongs to the walk but is not walk
 * mechanics. It rides INSIDE the walk state (not beside it) so a fresh
 * cursor can never sit next to a stale snapshot.
 */
type BillingWalkPayload = {
  /** The snapshot the walk is bounded by — echoed back on every page request. */
  snapshotTime: string | null
  /** The table's deploy marker: a window starting before it is PARTIAL. */
  linesAvailableFrom: string | null
}

/** The empty appended-pages list — a module-level constant so the memo over
 *  the lines below actually holds (an inline `[]` is a new identity every
 *  render). */
const NO_EXTRA: InferenceBillingLine[] = []

/**
 * The per-billed-unit inference lines (GET /billing/inference/lines).
 *
 * Page 1 rides useOrgQuery per committed filter set; "load more" continues the
 * SAME keyset walk by echoing cursor + snapshotTime back — never a fresh walk
 * mid-page.
 *
 * The walk's identity (org + kind filter + deployment filter + the window) and
 * its guarded transitions live in @/lib/keyset-walk — one owner, shared with
 * the audit trail and the notification inbox. This hook used to carry its own
 * copy WITHOUT the identity guard, so a filter change during an in-flight
 * "load more" mixed the old rows into the new table and overwrote the new
 * cursor with the old one.
 */
export function useInferenceLines(rangeFrom: string, rangeTo: string) {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { activeOrgId } = useOrg()
  const [kindFilter, setKindFilter] = useState<'' | 'request' | 'occupancy_cycle'>('')
  const [depInput, setDepInput] = useState('')
  const [depFilter, setDepFilter] = useState('')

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

  // A refreshed page 1 starts a new walk: drop the appended pages and re-capture
  // the cursor/snapshot pair from the response.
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

  // Only the CURRENT walk's state reaches the screen — a walk whose identity
  // no longer matches belongs to a table that has moved on.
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
    // The walk this page belongs to — captured at the click, so a response
    // that arrives after the walk moved on knows which table it serves.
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
      // The walk moved on under us (an org switch, a filter change, a new
      // window): this page belongs to a table that is no longer on screen.
      // Dropping it keeps ONE filter set's lines under ONE header and keeps
      // the cursor from advancing a walk that no longer exists.
      setWalk((prev) => appendWalkPage(prev, responseSig, next.lines, next.nextCursor))
    } catch (e) {
      setWalk((prev) =>
        failWalkLoad(prev, responseSig, formatApiError(e, t('billing.lines.loadMoreFailed'))),
      )
    }
  }

  // The table's deploy marker: a window starting before it is PARTIAL — the
  // line sum understates the usage aggregate for that span (documented gap).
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
    /** The current walk's cursor — null when there is no next page. */
    nextCursor: walkCursor,
    /** The current walk's deploy marker — a window starting before it is PARTIAL. */
    linesAvailableFrom,
    moreLoading,
    moreErr,
    loadMore,
    partialWindow,
  }
}
