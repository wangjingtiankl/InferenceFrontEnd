// 同名状态跨域分词 —— provisioning 在部署域是「正在准备端点…」，在训练域是「资源准备中…」。
// 训练任务的 wire state 里确实有 provisioning（见 src/lib/states.ts TRAINING_ACTIVE_STATES）：
// 不按域分词，一条在等资源的训练任务会挂着部署的措辞（用户在读别人的事）。
import { describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { humanStateLabel, stateBadge } from '@/components/ui/badge'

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
