import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { flush } from '@/test/testkit'
import type { ModelVersion } from '@/types/api'
import { VersionsCard } from './VersionsCard'

const DETECTION = {
  family: 'llama' as const,
  confidence: 'high' as const,
  architecture: 'LlamaForCausalLM',
  minVramMb: 24576,
  detectedVia: 1,
  warnings: [],
  compatibleRuntimes: [],
}

const FACT_DATE = '2026-10-14T23:30:00.000Z'

const BASE: ModelVersion = {
  id: 'v-base',
  orgId: 'org-1',
  modelId: 'm1',
  versionNumber: 1,
  lifecycleState: 'available',
  visibility: 'private',
  manifestUri: 'mf://base',
  detectionResult: DETECTION,
  lineageType: null,
  createdAt: '2026-10-20T00:00:00.000Z',
  updatedAt: '2026-10-20T00:00:00.000Z',
}

const DATED: ModelVersion = {
  ...BASE,
  id: 'v-dated',
  versionNumber: 3,
  detectedAt: FACT_DATE,
}

const ADAPTER: ModelVersion = {
  ...BASE,
  id: 'v-adapter',
  versionNumber: 2,
  manifestUri: 'mf://adapter',
  lineageType: 'fine_tune',
  parentModelId: 'm1',
  parentVersionId: 'v-base',
  sourceJobId: 'job-9',
}

const mounted: Array<() => void> = []

async function mountVersions(versions: ModelVersion[]) {
  await i18n.changeLanguage('zh')
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/models/m1']}>
        <VersionsCard
          modelId="m1"
          versions={versions}
          versionsListQ={{ isLoading: false, isError: false, error: null, refetch: () => {} } as never}
          validatingElapsed={0}
        />
      </MemoryRouter>,
    )
  })
  await flush()
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

function factCell(container: HTMLElement): HTMLElement {
  const cell = Array.from(container.querySelectorAll<HTMLElement>('tbody td')).find((td) => (td.textContent ?? '').includes('24576 MB'))
  if (!cell) throw new Error('事实格没渲染出来')
  return cell
}

function localDay(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
}

describe('版本表的事实来源', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('适配器行标出事实继承自哪个基础版本', async () => {
    const container = await mountVersions([BASE, ADAPTER])
    const text = container.textContent ?? ''
    expect(text).toContain('继承自基础版本 #1')
  })

  it('shows kind counts and chains tuned versions to their job, bases to training', async () => {
    const container = await mountVersions([BASE, ADAPTER])
    const text = container.textContent ?? ''
    expect(text).toContain('基座版本')
    expect(text).toContain('训练成果')
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toContain('/training/job-9')
    expect(hrefs).toContain('/training?modelId=m1&versionId=v-base')
    expect(hrefs).toContain('/deployments?modelId=m1&versionId=v-adapter')
  })

  it('基础版本自己的事实不标来源 —— 没有歧义，标了只是噪音', async () => {
    const container = await mountVersions([BASE, ADAPTER])
    const text = container.textContent ?? ''
    expect(text.split('继承自基础版本').length - 1).toBe(1)
  })
})

describe('版本表的事实日期', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('事实格里出现事实自己的日期 —— ISO 只到日（YYYY-MM-DD）', async () => {
    const container = await mountVersions([DATED])
    const text = factCell(container).textContent ?? ''
    expect(text).toContain(localDay(FACT_DATE))
    expect(text).toMatch(/\d{4}-\d{2}-\d{2}/)
  })

  it('没有事实日期就不显示那行 —— 不留空位，也不写「—」', async () => {
    const container = await mountVersions([BASE])
    const text = factCell(container).textContent ?? ''
    expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}/)
    expect(text).not.toContain('—')
    expect(text).not.toContain('undefined')
    expect(text).not.toContain('Invalid Date')
  })
})