import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UseQueryResult } from '@tanstack/react-query'
import type { DeploymentTimeline } from '@/types/api'
import { TimelineGrid } from './TimelineGrid'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (key: string) => `«${key}»` }) }
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('TimelineGrid — tenant-safe failure detail', () => {
  it('renders the failure code and localized cause but never stored diagnostics', async () => {
    const timeline = {
      state: 'failed',
      createdAt: '2026-12-06T00:00:00.000Z',
      updatedAt: '2026-12-06T00:00:00.000Z',
      failure: {
        code: 'deployment-lifecycle.RUNTIME_LOAD_FAILED',
        cause: 'Model load timed out',
        logTail: 'raw provider diagnostic',
      },
      events: [],
    } as unknown as DeploymentTimeline
    const timelineQ = {
      data: timeline,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as UseQueryResult<DeploymentTimeline, Error>
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    const tree: ReactElement = <TimelineGrid timelineQ={timelineQ} />

    await act(async () => {
      root.render(tree)
    })

    expect(container.textContent).toContain('deployment-lifecycle.RUNTIME_LOAD_FAILED')
    expect(container.textContent).toContain('«deploymentDetail.timeline.runtimeLoadFailed»')
    expect(container.textContent).not.toContain('Model load timed out')
    expect(container.textContent).not.toContain('raw provider diagnostic')
    expect(container.textContent).not.toContain('deploymentDetail.timeline.failureLogTail')
    await act(async () => root.unmount())
  })
})
