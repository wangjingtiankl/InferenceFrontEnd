// Hero 演示域 — 控制台生命周期切片数据（部署 creating→ready 冷启动剧本 / 训练 / 评测
// 三轮循环）与相位推进函数。从 Landing.tsx 拆出（#37）。

import { DEPLOYMENT_MAIN_FLOW, EVAL_MAIN_FLOW, TRAINING_STEPPER_FLOW } from '@/lib/states'

export type DemoDomain = 'deployment' | 'training' | 'eval'

/** 剧本的一步：state 驱动徽章与步进点，lines 出现时结果区亮行（否则显示 pending 文案）。 */
export type DemoLine = { key: string; cls: string; sec?: true }
export type DemoPhase = { state: string; lines?: ReadonlyArray<DemoLine>; holdMs?: number }
/** FAQ 答案的「自己验」出口：链到页面上怀疑者能亲自走通的那一块（docs/landing-copy.md 规则 1）。 */

export const DEMO_CYCLES: ReadonlyArray<{
  crumbKey: string
  name: string
  domain: DemoDomain
  flow: readonly string[]
  specsKey: string
  pendingKey: string
  result: ReadonlyArray<DemoLine>
  /** 部署轮的冷启动剧本；训练/评测不给，按 flow 线性展开（见 linearPhases）。 */
  phases?: ReadonlyArray<DemoPhase>
}> = [
  {
    crumbKey: 'deployments.title',
    name: 'my-qwen-7b',
    domain: 'deployment',
    flow: DEPLOYMENT_MAIN_FLOW,
    specsKey: 'specsDeploy',
    pendingKey: 'deploymentDetail.details.availableWhenReady',
    result: [
      { key: 'deployLine1', cls: 'text-enterprise-text' },
      { key: 'deployLine2', cls: 'text-enterprise-muted' },
      { key: 'deployLine3', cls: 'text-enterprise-success' },
    ],
    phases: [
      { state: 'creating' },
      { state: 'provisioning' },
      { state: 'loading' },
      // 首请求打向刚就绪的部署 —— 缩容至零的端点此刻正在唤醒，网关按 §4.3 答 503 + Retry-After
      {
        state: 'ready',
        holdMs: 1500,
        lines: [
          { key: 'deployLine1', cls: 'text-enterprise-text' },
          { key: 'deployLine2', cls: 'text-enterprise-muted' },
        ],
      },
      { state: 'cold_starting', holdMs: 3400, lines: [
        { key: 'coldLine', cls: 'text-enterprise-danger' },
        { key: 'coldWait', cls: 'text-enterprise-muted', sec: true },
      ] },
      {
        state: 'ready',
        lines: [
          { key: 'deployLine1', cls: 'text-enterprise-text' },
          { key: 'deployLine2', cls: 'text-enterprise-muted' },
          { key: 'deployLine3', cls: 'text-enterprise-success' },
        ],
      },
    ],
  },
  {
    crumbKey: 'training.title',
    name: 'ft-qwen-lora',
    domain: 'training',
    flow: TRAINING_STEPPER_FLOW,
    specsKey: 'specsTrain',
    pendingKey: 'trainingDetail.nullUntilCompleted',
    result: [
      { key: 'trainLine1', cls: 'text-enterprise-text' },
      { key: 'trainLine2', cls: 'text-enterprise-muted' },
      { key: 'trainLine3', cls: 'text-enterprise-success' },
    ],
  },
  {
    crumbKey: 'eval.title',
    name: 'mmlu-qwen-7b',
    domain: 'eval',
    flow: EVAL_MAIN_FLOW,
    specsKey: 'specsEval',
    pendingKey: 'trainingDetail.nullUntilCompleted',
    result: [
      { key: 'evalLine1', cls: 'text-enterprise-text' },
      { key: 'evalLine2', cls: 'text-enterprise-muted' },
      { key: 'evalLine3', cls: 'text-enterprise-success' },
    ],
  },
]

/** 训练/评测轮的剧本：flow 逐步推进、终态亮结果行 —— 与旧版单步行为一致。 */
export function linearPhases(flow: readonly string[], result: ReadonlyArray<DemoLine>): ReadonlyArray<DemoPhase> {
  return flow.map((state, i) => (i < flow.length - 1 ? { state } : { state, lines: result }))
}

/** 轮次的实际剧本 —— 显式 phases（部署冷启动）或按 flow 线性展开（训练/评测）。 */
export function cyclePhases(cycle: (typeof DEMO_CYCLES)[number]): ReadonlyArray<DemoPhase> {
  return cycle.phases ?? linearPhases(cycle.flow, cycle.result)
}

export const DEMO_STEP_MS = 1100
export const DEMO_HOLD_MS = 4000
/** 冷启动唤醒段的压缩读秒：真机 Retry-After 是 5s，演示压到 ~3s（5→1，步进 650ms）。 */
export const DEMO_WAKE_FROM = 5
export const DEMO_WAKE_TICK_MS = 650
