// 版本表里的**事实来源**标注（gh #65，2026-10-25 决定：adapter 继承 base 的事实，
// 来源要标在事实旁边）。
//
// 事故形态：适配器版本的 `detectionResult` 是**基础版本的**—— 后端两条路都复制 base 的
// 那一份（手动上传 `createVersionFromBlobs`、训练派生 `detectTrainedOutput`），所以
// 「识别为 llama · 24 GB」讲的是 base 权重的形状，不是适配器的。适配器自己只有一份
// 增量权重，没有形状可言。控制台若只在 lineage 列写「适配器」，读者读到的仍然是
// 「这是这个适配器的事实」—— 事实旁边必须写明它是谁的。
//
// 这条守卫钉两件事：适配器行标出「继承自基础版本 #N」，基础版本自己的事实不标
// （没有歧义，标了只是噪音）。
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

const ADAPTER: ModelVersion = {
  ...BASE,
  id: 'v-adapter',
  versionNumber: 2,
  manifestUri: 'mf://adapter',
  lineageType: 'fine_tune',
  parentModelId: 'm1',
  parentVersionId: 'v-base',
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

describe('版本表的事实来源', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
  })

  it('适配器行标出事实继承自哪个基础版本', async () => {
    const container = await mountVersions([BASE, ADAPTER])
    const text = container.textContent ?? ''
    expect(text).toContain('继承自基础版本 #1')
  })

  it('基础版本自己的事实不标来源 —— 没有歧义，标了只是噪音', async () => {
    const container = await mountVersions([BASE, ADAPTER])
    const text = container.textContent ?? ''
    // 标一次（适配器那行），不是两次（两行都标）。
    expect(text.split('继承自基础版本').length - 1).toBe(1)
  })
})
