// 同名状态跨域分词 —— provisioning 在部署域是「正在准备端点…」，在训练域是「资源准备中…」。
// 训练任务的 wire state 里确实有 provisioning（见 src/lib/states.ts TRAINING_ACTIVE_STATES）：
// 不按域分词，一条在等资源的训练任务会挂着部署的措辞（用户在读别人的事）。
import { describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import zh from '@/locales/zh.json'
import en from '@/locales/en.json'
import { DEPLOYMENT_STATES } from '@/lib/states'
import { humanStateLabel, stateBadge, STATE_CONFIG } from '@/components/ui/badge'

/** 记录被请求的 locale 键 —— 只验「取了哪个键」，不依赖译文内容。 */
function keySpy(): { t: (key: string) => string; keys: string[] } {
  const keys: string[] = []
  return {
    keys,
    t: (key: string) => {
      keys.push(key)
      return key
    },
  }
}

describe('provisioning 的跨域分词', () => {
  it('训练域取 state.training.provisioning', () => {
    const spy = keySpy()
    humanStateLabel('provisioning', { t: spy.t, domain: 'training' })
    expect(spy.keys).toContain('state.training.provisioning')
    expect(spy.keys).not.toContain('state.deployment.provisioning')
  })

  it('部署域仍取 state.deployment.provisioning', () => {
    const spy = keySpy()
    humanStateLabel('provisioning', { t: spy.t, domain: 'deployment' })
    expect(spy.keys).toContain('state.deployment.provisioning')
    expect(spy.keys).not.toContain('state.training.provisioning')
  })

  it('两种语言各说各的词', async () => {
    const t = i18n.t as unknown as (key: string, opts?: Record<string, unknown>) => string

    await i18n.changeLanguage('zh')
    expect(humanStateLabel('provisioning', { t, domain: 'training' }).label).toBe('资源准备中…')
    expect(humanStateLabel('provisioning', { t, domain: 'deployment' }).label).toBe('正在准备端点…')

    await i18n.changeLanguage('en')
    expect(humanStateLabel('provisioning', { t, domain: 'training' }).label).toBe('Provisioning…')
    expect(humanStateLabel('provisioning', { t, domain: 'deployment' }).label).toBe('Preparing your endpoint…')
  })

  it('两域共用同一套配色（info）—— 分词变的是措辞，不是色板', () => {
    expect(stateBadge('provisioning', 'training')).toBe(stateBadge('provisioning', 'deployment'))
  })
})

// 0249c04（2026-10-26，部署分态全量计数）：把 ADR-0049 的 training_hold 补进了 DEPLOYMENT_STATES
// （src/lib/states.ts），却漏改词汇层 —— STATE_CONFIG 没有它的条目，zh/en 两本 locale 的
// state.deployment 也没有同名键。mock 种子到不了这个状态，全量套件全绿不设防；真后端答该
// 状态时 humanStateLabel 回退英文裸 token、stateBadge 回退灰药丸。
// 本套件把三边对齐钉死：DEPLOYMENT_STATES（编译期 satisfies 锁定 wire 枚举）的每个状态，
// STATE_CONFIG 必须有条目，且其 labelKey 在 zh 与 en 两本 locale 里都存在 —— 新增 wire 状态
// 而漏改词汇层时，这里直接红。
describe('STATE_CONFIG 与 DEPLOYMENT_STATES 的键集对齐', () => {
  // locale 的读法与 src/i18n/locale.test.ts 一致：整本 import + 拍平成点路径表。
  function flatten(obj: Record<string, unknown>, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
    for (const [k, v] of Object.entries(obj)) {
      const key = prefix ? `${prefix}.${k}` : k
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        flatten(v as Record<string, unknown>, key, out)
      } else {
        out[key] = v
      }
    }
    return out
  }

  it('deployment 枚举的每个状态都有 STATE_CONFIG 条目，且 labelKey 在 zh/en 两本 locale 里都存在', () => {
    const zhBook = flatten(zh)
    const enBook = flatten(en)
    for (const state of DEPLOYMENT_STATES) {
      const cfg = STATE_CONFIG[state]
      expect(cfg, `deployment 状态 ${state} 缺 STATE_CONFIG 条目 —— 真后端答该状态时会回退灰药丸（0249c04）`).toBeDefined()
      const labelKey = cfg?.labelKey
      expect(zhBook[labelKey ?? ''], `zh.json 缺 ${labelKey ?? `state.deployment.${state}`}`).toBeDefined()
      expect(enBook[labelKey ?? ''], `en.json 缺 ${labelKey ?? `state.deployment.${state}`}`).toBeDefined()
    }
  })
})
