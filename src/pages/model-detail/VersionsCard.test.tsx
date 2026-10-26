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
//
// 事实自己的日期（gh #249）：wire 的 `detectedAt` 是**事实本身**的日期 —— 继承来的那份
// 带着 base 的日期，重解析盖上它自己那次的日期；legacy 行与没有事实的行是 null。控制台
// 把它落在事实格里（附属于事实、比事实本身次级的一行），只到日（`YYYY-MM-DD`），时区跟
// 本页其它日期一致（用户本地时区）。没有日期就不显示那行 —— 不留空位、不写「—」。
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

/** 事实自己那次的日期（wire 是 ISO 日期时间串）。 */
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

/** 带事实日期的行 —— legacy 行没有 `detectedAt`（那是 null 的那一种）。 */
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

/** 事实格 —— 表里唯一带事实内容的那一格（`24576 MB` 只出现在事实格里）。 */
function factCell(container: HTMLElement): HTMLElement {
  const cell = Array.from(container.querySelectorAll<HTMLElement>('tbody td')).find((td) => (td.textContent ?? '').includes('24576 MB'))
  if (!cell) throw new Error('事实格没渲染出来')
  return cell
}

/** 那个 ISO 串在**本地时区**的日历日 —— 期望值另写一遍（实现是手写的年/月/日）。 */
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

  it('基础版本自己的事实不标来源 —— 没有歧义，标了只是噪音', async () => {
    const container = await mountVersions([BASE, ADAPTER])
    const text = container.textContent ?? ''
    // 标一次（适配器那行），不是两次（两行都标）。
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