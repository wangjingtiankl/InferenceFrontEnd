// 六步工作流卡阵 — 真实任务路径（上传模型 → 数据 → 训练 → 评测 → 部署 → 集成），
// 与侧栏 workflow 组同序；各卡状态徽/CTA 派生全部自持。从 Dashboard.tsx 拆出（#37）。

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { formatCount } from '@/lib/format'
import { formatRelativeTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import type { fetchModels, fetchModelVersions } from '@/lib/resources/models'
import type { fetchDatasets } from '@/lib/resources/datasets'
import type { fetchTrainingJobs } from '@/lib/resources/training'
import type { fetchEvalRuns } from '@/lib/resources/evals'
import type { fetchDeployments } from '@/lib/resources/deployments'
import { errorChip, loadingBadge } from './status'
import { CapabilityCard, stepCtaClass } from './cards'

type Q<T> = { data?: T; isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }
type VersionsQ = { data?: Awaited<ReturnType<typeof fetchModelVersions>>; isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }

export function WorkflowGrid({
  modelsQ,
  datasetsQ,
  jobsQ,
  evalsQ,
  deployments,
  versionedModels,
  versionChecks,
}: {
  modelsQ: Q<Awaited<ReturnType<typeof fetchModels>>>
  datasetsQ: Q<Awaited<ReturnType<typeof fetchDatasets>>>
  jobsQ: Q<Awaited<ReturnType<typeof fetchTrainingJobs>>>
  evalsQ: Q<Awaited<ReturnType<typeof fetchEvalRuns>>>
  deployments: Q<Awaited<ReturnType<typeof fetchDeployments>>>
  versionedModels: Awaited<ReturnType<typeof fetchModels>>['models']
  versionChecks: ReadonlyArray<VersionsQ>
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const models = modelsQ.data?.models ?? []
  const datasets = datasetsQ.data?.datasets ?? []
  const jobs = jobsQ.data?.jobs ?? []
  const evalRuns = evalsQ.data?.runs ?? []
  const deploymentsList = deployments.data?.deployments ?? []

  // ① models —— 生命周期真正的第一步是上传模型（注册 + 权重/Hub 导入在模型页完成）。
  // 就绪 = 存在训练/部署可用的版本：与后端 409 VERSION_NOT_AVAILABLE / VERSION_NOT_STAGED
  // 同款谓词 —— lifecycleState==='available' 且权重已入平台存储（source!=hub 或已 pin）。
  // 模型壳（无版本）→ 待上传；全是未 pin 的 hub 版本 → 权重待 Pin；其余（校验中/失败/弃用）→ 无可用版本。
  const hasModels = models.length > 0
  const versionsSettled = versionChecks.every((q) => !q.isPending)
  const hasUploadedModel = versionedModels.some((_, i) =>
    (versionChecks[i]?.data ?? []).some(
      (v) => v.lifecycleState === 'available' && (v.source !== 'hub' || v.stagedAt != null),
    ),
  )
  // 待 Pin 只数「available 但未 staged」的 hub 版本 —— pin 只回写 stagedAt，
  // 救不回 failed/deprecated/validating 的版本，给它们推 Pin 是空动作。
  const hasUnpinned = versionedModels.some((_, i) =>
    (versionChecks[i]?.data ?? []).some(
      (v) => v.lifecycleState === 'available' && v.source === 'hub' && v.stagedAt == null,
    ),
  )
  const versionErr = versionChecks.find((q) => q.isError)
  const modelsStatus = modelsQ.isLoading ? (
    loadingBadge(t)
  ) : modelsQ.isError ? (
    errorChip(t, modelsQ.error, () => void modelsQ.refetch())
  ) : !hasModels ? null : versionedModels.length === 0 ? (
    <Badge variant="warning" className="font-mono text-xs">{t('dashboard.cards.modelAwaitingUpload', { defaultValue: '待上传权重' })}</Badge>
  ) : hasUploadedModel ? (
    <Badge variant="success" className="font-mono text-xs">{t('dashboard.cards.modelReady', { defaultValue: '已就绪' })}</Badge>
  ) : !versionsSettled ? (
    loadingBadge(t)
  ) : versionErr ? (
    errorChip(t, versionErr.error, () => versionChecks.forEach((q) => void q.refetch()))
  ) : hasUnpinned ? (
    <Badge variant="warning" className="font-mono text-xs">{t('dashboard.cards.modelAwaitingPin', { defaultValue: '权重待 Pin' })}</Badge>
  ) : (
    <Badge variant="warning" className="font-mono text-xs">{t('dashboard.cards.modelNoUsable', { defaultValue: '暂无可用版本' })}</Badge>
  )

  const modelsAction = (
    <Link to="/models" className={stepCtaClass}>
      {t('empty.models.action', { defaultValue: '上传模型' })}
    </Link>
  )

  // ② datasets
  const hasDatasets = datasets.length > 0
  const datasetsStatus = datasetsQ.isLoading ? (
    loadingBadge(t)
  ) : datasetsQ.isError ? (
    errorChip(t, datasetsQ.error, () => void datasetsQ.refetch())
  ) : hasDatasets ? (
    // 状态徽固定位 —— 计数并入下方 meta 行，不再一枚徽同时扛计数+状态
    <Badge variant="success" className="font-mono text-xs">{t('dashboard.datasets.ready', { defaultValue: '已就绪' })}</Badge>
  ) : null

  const datasetsAction = (
    <Link to="/datasets" className={stepCtaClass}>
      {t('empty.datasets.action', { defaultValue: '去上传' })}
    </Link>
  )

  // ③ training — 训练域状态词（failed → 训练失败），单一本地化徽章，不再文字+徽章+枚举三重表达
  const latestJob = jobs.length ? jobs[0] : null
  const latestJobState = latestJob ? String((latestJob as unknown as Record<string, unknown>).state ?? 'unknown') : null
  const hasJobs = jobs.length > 0
  const tuningStatus = jobsQ.isLoading ? (
    loadingBadge(t)
  ) : jobsQ.isError ? (
    errorChip(t, jobsQ.error, () => void jobsQ.refetch())
  ) : hasJobs && latestJobState ? (
    (() => {
      const h = humanStateLabel(latestJobState, { t, domain: 'training' })
      return (
        <>
          <Badge variant={stateBadge(latestJobState)} title={latestJobState} className="font-mono text-xs">
            {h.label}
          </Badge>
          {h.hint ? (
            <Link
              to="/training"
              className="inline-flex min-h-[28px] items-center text-xs text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text"
            >
              {h.hint}
            </Link>
          ) : null}
        </>
      )
    })()
  ) : null

  const tuningAction = (
    <div className="flex flex-wrap items-center gap-2">
      <Link to="/training" className={stepCtaClass}>
        {t('empty.training.action', { defaultValue: '去调优' })}
      </Link>
    </div>
  )

  // ④ eval —— 最新评测运行状态（eval 域分词：failed → 评测失败）
  const latestRun = evalRuns.length ? evalRuns[0] : null
  const latestRunState = latestRun ? String(latestRun.state ?? 'unknown') : null
  const hasRuns = evalRuns.length > 0
  const evalsStatus = evalsQ.isLoading ? (
    loadingBadge(t)
  ) : evalsQ.isError ? (
    errorChip(t, evalsQ.error, () => void evalsQ.refetch())
  ) : hasRuns && latestRunState ? (
    (() => {
      const h = humanStateLabel(latestRunState, { t, domain: 'eval' })
      return (
        <>
          <Badge variant={stateBadge(latestRunState, 'eval')} title={latestRunState} className="font-mono text-xs">
            {h.label}
          </Badge>
          {h.hint ? (
            <Link
              to="/eval"
              className="inline-flex min-h-[28px] items-center text-xs text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text"
            >
              {h.hint}
            </Link>
          ) : null}
        </>
      )
    })()
  ) : null

  const evalsAction = (
    <Link to="/eval" className={stepCtaClass}>
      {t('empty.evals.action', { defaultValue: '去评测' })}
    </Link>
  )

  // ⑤ deployments
  const latestDep = deploymentsList.length ? deploymentsList[0] : null
  const latestDepState = latestDep ? String((latestDep as unknown as Record<string, unknown>).state ?? 'unknown') : null
  const hasDeps = deploymentsList.length > 0
  const deployStatus = deployments.isLoading ? (
    loadingBadge(t)
  ) : deployments.isError ? (
    errorChip(t, deployments.error, () => void deployments.refetch())
  ) : hasDeps && latestDepState ? (
    (() => {
      const h = humanStateLabel(latestDepState, { t, domain: 'deployment' })
      return (
        <>
          <Badge variant={stateBadge(latestDepState)} title={latestDepState} className="font-mono text-xs">
            {h.label}
          </Badge>
          {h.hint && latestDep?.id ? (
            <Link
              to={`/deployments/${String(latestDep.id)}`}
              className="inline-flex min-h-[28px] items-center text-xs text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text"
            >
              {h.hint}
            </Link>
          ) : null}
        </>
      )
    })()
  ) : null

  const deployAction = (
    <Link to="/deployments" className={stepCtaClass}>
      {t('empty.deployments.action', { defaultValue: '去上线' })}
    </Link>
  )

  // ⑥ playground —— 依赖上游部署：失败时本步是被阻塞（⑤已报警），不再渲染第二个红色失败徽
  const hasReady = deploymentsList.some((d) => {
    const s = String((d as unknown as Record<string, unknown>).state ?? '')
    return s === 'ready' || s === 'idle'
  })
  const playgroundBlocked = hasDeps && !hasReady && latestDepState === 'failed'
  const playgroundStatus = deployments.isLoading ? (
    loadingBadge(t)
  ) : deployments.isError ? (
    errorChip(t, deployments.error, () => void deployments.refetch())
  ) : hasReady ? (
    <>
      <span className="h-2 w-2 rounded-full bg-enterprise-success motion-safe:animate-pulse" aria-hidden="true" />
      <span className="text-xs font-medium text-enterprise-success">{t('dashboard.playground.readyLabel', { defaultValue: '可用 · 可调用' })}</span>
    </>
  ) : playgroundBlocked ? (
    <Badge variant="secondary" className="font-mono text-xs">
      {t('dashboard.playground.blockedLabel', { defaultValue: '等待部署恢复' })}
    </Badge>
  ) : hasDeps ? (
    (() => {
      const s = latestDepState ?? 'unknown'
      const h = humanStateLabel(s, { t, domain: 'deployment' })
      return (
        <Badge variant={stateBadge(s)} title={s} className="font-mono text-xs">
          {h.label}
        </Badge>
      )
    })()
  ) : null

  const playgroundAction = playgroundBlocked ? (
    <Link to="/deployments" className={stepCtaClass}>
      {t('dashboard.actions.goDeploy', { defaultValue: '去部署' })}
    </Link>
  ) : (
    <Link to="/playground" className={stepCtaClass}>
      {t('empty.playground.action', { defaultValue: '去体验' })}
    </Link>
  )

  // 步骤卡 = 真实任务路径（上传模型 → 数据 → 训练 → 评测 → 部署 → 集成），
  // 与侧栏 workflow 组同序；lg 三列两行，dashedAfter 只连同行相邻卡（③⑥不收边）。
  return (
  <BlueprintGrid cols={3} className="gap-px bg-enterprise-border border-0 border-b border-enterprise-border motion-list">
    <CapabilityCard
      index="①"
      title={t('dashboard.cards.modelTitle', { defaultValue: '上传模型' })}
      desc={t('dashboard.cards.modelDesc', { defaultValue: '第一步 — 上传权重文件或从 Hub 导入' })}
      status={modelsStatus}
      action={modelsAction}
      dashedAfter
    >
      {!modelsQ.isLoading && !modelsQ.isError && !hasModels ? (
        <div className="space-y-2">
          <p className="text-sm font-medium leading-5 text-enterprise-text">
            {t('empty.models.value', { defaultValue: '先把模型传上来 — 本地权重文件或 Hub 导入' })}
          </p>
          <p className="text-xs leading-4 text-enterprise-subtle">
            {t('empty.models.example', { defaultValue: '示例：qwen-7b.safetensors · 断点续传 · 自动校验' })}
          </p>
        </div>
      ) : hasModels ? (
        <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.modelsSummary', { defaultValue: '共 {{count}} 个模型', count: formatCount(modelsQ.data?.total ?? models.length, locale) })}</p>
      ) : null}
    </CapabilityCard>

    <CapabilityCard
      index="②"
      title={t('dashboard.cards.dataPrepTitle', { defaultValue: '数据准备' })}
      desc={t('dashboard.cards.dataPrepDesc', { defaultValue: '上传你的客服对话，模型才会懂你的业务' })}
      status={datasetsStatus}
      action={datasetsAction}
      dashedAfter
    >
      {!datasetsQ.isLoading && !datasetsQ.isError && !hasDatasets ? (
        <div className="space-y-2">
          <p className="text-sm font-medium leading-5 text-enterprise-text">
            {t('empty.datasets.value', { defaultValue: '上传你的客服对话，模型才会懂你的业务' })}
          </p>
          <p className="text-xs leading-4 text-enterprise-subtle">
            {t('empty.datasets.example', { defaultValue: '示例：customer-1k.jsonl · 1,000 条对话' })}
          </p>
        </div>
      ) : hasDatasets ? (
        <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.datasetsSummary', { defaultValue: '共 {{count}} 个数据集', count: formatCount(datasetsQ.data?.total ?? datasets.length, locale) })}</p>
      ) : null}
    </CapabilityCard>

    <CapabilityCard
      index="③"
      title={t('dashboard.cards.tuningTitle', { defaultValue: '模型调优' })}
      desc={t('dashboard.cards.tuningDesc', { defaultValue: '用你的数据让模型变聪明' })}
      status={tuningStatus}
      action={tuningAction}
    >
      {!jobsQ.isLoading && !jobsQ.isError && !hasJobs ? (
        <div className="space-y-2">
          <p className="text-sm font-medium leading-5 text-enterprise-text">
            {t('empty.training.value', { defaultValue: '用你的数据让模型变聪明，平均准确率 +9%' })}
          </p>
          <p className="text-xs leading-4 text-enterprise-subtle">
            {t('empty.training.example', { defaultValue: '示例：Qwen3.8-0.6B · 1k 样本 → loss 0.82→0.31' })}
          </p>
        </div>
      ) : hasJobs ? (
        <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.jobsSummary', { defaultValue: '共 {{count}} 个任务', count: formatCount(jobsQ.data?.total ?? jobs.length, locale) })}</p>
      ) : null}
    </CapabilityCard>

    <CapabilityCard
      index="④"
      title={t('dashboard.cards.evalTitle', { defaultValue: '效果评测' })}
      desc={t('dashboard.cards.evalDesc', { defaultValue: '上线前跑一轮基准，效果心里有数' })}
      status={evalsStatus}
      action={evalsAction}
      dashedAfter
    >
      {!evalsQ.isLoading && !evalsQ.isError && !hasRuns ? (
        <div className="space-y-2">
          <p className="text-sm font-medium leading-5 text-enterprise-text">
            {t('empty.evals.value', { defaultValue: '跑一次基准，调优前后对比一目了然' })}
          </p>
          <p className="text-xs leading-4 text-enterprise-subtle">
            {t('empty.evals.example', { defaultValue: '示例：tuned vs base · acc 0.71 → 0.83' })}
          </p>
        </div>
      ) : hasRuns ? (
        <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.evalsSummary', { defaultValue: '共 {{count}} 次评测', count: formatCount(evalsQ.data?.total ?? evalRuns.length, locale) })}</p>
      ) : null}
    </CapabilityCard>

    <CapabilityCard
      index="⑤"
      title={t('dashboard.cards.deployTitle', { defaultValue: '模型上线' })}
      desc={t('dashboard.cards.deployDesc', { defaultValue: '2分钟给你一个可调用的 API' })}
      status={deployStatus}
      action={deployAction}
      dashedAfter
    >
      {!deployments.isLoading && !deployments.isError && !hasDeps ? (
        <div className="space-y-2">
          <p className="text-sm font-medium leading-5 text-enterprise-text">
            {t('empty.deployments.value', { defaultValue: '选个模型，2分钟给你一个可调用的 API' })}
          </p>
          <p className="text-xs leading-4 text-enterprise-subtle">
            {t('empty.deployments.example', { defaultValue: '示例：qwen-7b · A100×1 · 2分钟就绪' })}
          </p>
        </div>
      ) : hasDeps ? (
        <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.cards.deploymentsSummary', { defaultValue: '共 {{count}} 个部署', count: formatCount(deployments.data?.total ?? deploymentsList.length, locale) })}</p>
      ) : null}
    </CapabilityCard>

    <CapabilityCard
      index="⑥"
      title={t('dashboard.cards.integrationTitle', { defaultValue: '应用集成' })}
      desc={t('dashboard.cards.integrationDesc', { defaultValue: '在线试试效果，满意再拿 Key 去生产' })}
      status={playgroundStatus}
      action={playgroundAction}
    >
      {!deployments.isLoading && !deployments.isError && !hasDeps ? (
        <div className="space-y-2">
          <p className="text-sm font-medium leading-5 text-enterprise-text">
            {t('empty.playground.value', { defaultValue: '在线试试效果，满意再拿 Key 去生产' })}
          </p>
          <p className="font-mono text-xs leading-4 text-enterprise-subtle">
            {t('empty.playground.example', { defaultValue: "示例：curl -H 'Authorization: Bearer sk-xxx' /v1/chat/completions" })}
          </p>
        </div>
      ) : hasReady ? (
        <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.playground.tryHint', { defaultValue: '就绪可调用 · 去演练场体验' })}</p>
      ) : playgroundBlocked ? (
        <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.playground.blockedHint', { defaultValue: '上游部署失败，恢复后即可体验' })}</p>
      ) : hasDeps ? (
        <p className="text-xs leading-5 text-enterprise-muted">{t('dashboard.playground.waitingHint', { defaultValue: '等待部署就绪' })}</p>
      ) : null}
    </CapabilityCard>
  </BlueprintGrid>
  )
}
