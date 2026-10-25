// Guards the keyset walk's ONE rule: a response may only touch the walk that
// is still current. A page that arrives after the walk moved on belongs to a
// list that is no longer on screen — merging it would put two lists under one
// header and advance a cursor that no longer exists.
//
// This is the leaf the audit trail, the notification inbox and the billing
// inference lines all share; the billing lines used to carry their own copy
// WITHOUT the guard, which is the incident this suite pins.
import { describe, it, expect } from 'vitest'
import {
  appendWalkPage,
  beginWalkLoad,
  failWalkLoad,
  isCurrentWalk,
  startWalk,
  walkSig,
} from '@/lib/keyset-walk'

describe('walkSig', () => {
  it('builds the same identity from the same parts', () => {
    expect(walkSig('org-1', 'failed', '2026-01-01')).toBe(walkSig('org-1', 'failed', '2026-01-01'))
  })

  it('separates the parts so a different filter set is a different walk', () => {
    expect(walkSig('org-1', 'a', 'b')).not.toBe(walkSig('org-1', 'a|b'))
    expect(walkSig('a', 'b')).not.toBe(walkSig('a|b'))
  })

  it('treats an absent org the same as an empty one — no walk until an org exists', () => {
    expect(walkSig(null, 'x')).toBe(walkSig('', 'x'))
    expect(walkSig(undefined, 'x')).toBe(walkSig('', 'x'))
  })
})

describe('a walk that is still current', () => {
  const sig = walkSig('org-1', 'failed')

  it('appends the page and advances the cursor', () => {
    const walk = startWalk<string>(sig, 'c0')
    const next = appendWalkPage(walk, sig, ['row-1'], 'c1')
    expect(next.extra).toEqual(['row-1'])
    expect(next.cursor).toBe('c1')
    expect(next.loading).toBe(false)
  })

  it('keeps the walk loading until the page lands', () => {
    const walk = startWalk<string>(sig, 'c0')
    const loading = beginWalkLoad(walk, sig)
    expect(loading.loading).toBe(true)
    expect(appendWalkPage(loading, sig, ['row-1'], 'c1').loading).toBe(false)
  })

  it('clears a previous error when a new load begins', () => {
    const failed = failWalkLoad(startWalk<string>(sig, 'c0'), sig, 'boom')
    expect(failed.err).toBe('boom')
    expect(beginWalkLoad(failed, sig).err).toBeNull()
  })

  it('records the failure of a load', () => {
    const failed = failWalkLoad(beginWalkLoad(startWalk<string>(sig, 'c0'), sig), sig, 'boom')
    expect(failed.err).toBe('boom')
    expect(failed.loading).toBe(false)
  })

  it('knows it is the current walk', () => {
    expect(isCurrentWalk(startWalk<string>(sig), sig)).toBe(true)
    expect(isCurrentWalk(startWalk<string>(sig), walkSig('org-2', 'failed'))).toBe(false)
  })
})

describe('a response that arrives after the walk moved on', () => {
  const oldSig = walkSig('org-1', 'failed')
  const newSig = walkSig('org-1', 'created')

  it('drops the page instead of merging it', () => {
    const walk = startWalk<string>(newSig, 'c0')
    const after = appendWalkPage(walk, oldSig, ['row-from-the-old-filter'], 'c9')
    expect(after).toBe(walk)
    expect(after.extra).toEqual([])
    expect(after.cursor).toBe('c0')
  })

  it('does not advance the cursor of the walk on screen', () => {
    const walk = startWalk<string>(newSig, 'c0')
    expect(appendWalkPage(walk, oldSig, ['row'], 'c9').cursor).toBe('c0')
  })

  it('does not put the UI into a loading state it can never leave', () => {
    const walk = startWalk<string>(newSig, 'c0')
    expect(beginWalkLoad(walk, oldSig)).toBe(walk)
    expect(walk.loading).toBe(false)
  })

  it('does not report an error that belongs to a list nobody is looking at', () => {
    const walk = startWalk<string>(newSig, 'c0')
    expect(failWalkLoad(walk, oldSig, 'boom')).toBe(walk)
    expect(walk.err).toBeNull()
  })
})

describe('the walk payload rides with the walk', () => {
  it('carries the payload into every transition so a cursor never sits beside a stale payload', () => {
    type Payload = { snapshotTime: string | null; linesAvailableFrom: string | null }
    const sig = walkSig('org-1', 'request')
    const walk = startWalk<number, Payload>(sig, 'c0', {
      snapshotTime: '2026-10-25T00:00:00.000Z',
      linesAvailableFrom: '2026-09-15T00:00:00.000Z',
    })
    expect(walk.snapshotTime).toBe('2026-10-25T00:00:00.000Z')

    const next = appendWalkPage(walk, sig, [1], 'c1')
    expect(next.snapshotTime).toBe('2026-10-25T00:00:00.000Z')
    expect(next.linesAvailableFrom).toBe('2026-09-15T00:00:00.000Z')
  })

  it('drops the payload update of a stale response along with the page', () => {
    type Payload = { snapshotTime: string | null }
    const walk = startWalk<number, Payload>(walkSig('org-1', 'a'), 'c0', { snapshotTime: 'new' })
    const after = appendWalkPage(walk, walkSig('org-1', 'b'), [1], 'c9')
    expect(after.snapshotTime).toBe('new')
  })
})
