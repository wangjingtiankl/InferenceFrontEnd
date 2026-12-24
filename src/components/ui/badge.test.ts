import { describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import zh from '@/locales/zh.json'
import en from '@/locales/en.json'
import { DEPLOYMENT_STATES } from '@/lib/states'
import { humanStateLabel, stateBadge, STATE_CONFIG } from '@/components/ui/badge'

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
    expect(humanStateLabel('provisioning', { t, domain: 'deployment' }).label).toBe('正在准备部署…')

    await i18n.changeLanguage('en')
    expect(humanStateLabel('provisioning', { t, domain: 'training' }).label).toBe('Provisioning…')
    expect(humanStateLabel('provisioning', { t, domain: 'deployment' }).label).toBe('Preparing your deployment…')
  })

  it('两域共用同一套配色（info）—— 分词变的是措辞，不是色板', () => {
    expect(stateBadge('provisioning', 'training')).toBe(stateBadge('provisioning', 'deployment'))
  })
})

describe('STATE_CONFIG 与 DEPLOYMENT_STATES 的键集对齐', () => {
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

  it('deployment 枚举的每个状态都有 STATE_CONFIG 条目', () => {
    for (const state of DEPLOYMENT_STATES) {
      const cfg = STATE_CONFIG[state]
      expect(cfg, `deployment 状态 ${state} 缺 STATE_CONFIG 条目 —— 真后端答该状态时会回退灰药丸（0249c04）`).toBeDefined()
    }
  })

  it('每个 STATE_CONFIG labelKey 在 zh/en 两本 locale 里都存在', () => {
    const zhBook = flatten(zh)
    const enBook = flatten(en)
    for (const [state, cfg] of Object.entries(STATE_CONFIG)) {
      expect(zhBook[cfg.labelKey], `zh.json 缺 ${cfg.labelKey}（STATE_CONFIG.${state}）`).toBeDefined()
      expect(enBook[cfg.labelKey], `en.json 缺 ${cfg.labelKey}（STATE_CONFIG.${state}）`).toBeDefined()
    }
  })
})
