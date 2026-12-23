import { useTranslation } from 'react-i18next'
import {
  CheckCircle2,
  FileSpreadsheet,
  Fingerprint,
  Lock,
  PackageCheck,
  ReceiptText,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { formatPrice } from '@/lib/format'
import { publicPriceCents, type PublicWorkload } from '@/lib/publicRateCard'

export const ARTIFACT_ICONS: ReadonlyArray<LucideIcon> = [
  PackageCheck,
  FileSpreadsheet,
  Terminal,
  ReceiptText,
]

export const SAMPLE_DEPLOY_WORKLOAD: PublicWorkload = {
  modelSizeB: 14,
  contextTokens: 8192,
  peakConcurrency: 8,
}

const SAMPLE_DEPLOY_MONTHLY_CENTS = publicPriceCents(SAMPLE_DEPLOY_WORKLOAD, 'month')

type TokenKind = 'key' | 'str' | 'num' | 'ok' | 'cmd' | 'dim'
export type RawSpan = { text: string; kind?: TokenKind }

export type ArtifactPayload = {
  format: string
  metaKey: 'metaEval' | 'metaManifest' | 'metaApi' | 'metaLedger'
  raw: string
  lines: ReadonlyArray<ReadonlyArray<RawSpan>>
}

export function getArtifactPayloads(locale: 'zh' | 'en'): ReadonlyArray<ArtifactPayload> {
  const isZh = locale === 'zh'
  const apiPrompt = isZh ? '审查第4条违约责任' : 'Review clause 4 liability terms'
  const apiReply = isZh
    ? '第4条存在单方免责风险，建议补充上限约定。'
    : 'Clause 4 contains unilateral indemnity risk; add a liability cap.'
  const deployCsvBasis =
    SAMPLE_DEPLOY_MONTHLY_CENTS != null
      ? `from_cny_${(SAMPLE_DEPLOY_MONTHLY_CENTS / 100).toFixed(2)}`
      : 'custom_quote'

  return [
    {
      format: 'MANIFEST',
      metaKey: 'metaManifest',
      raw: `version_id:   ver_01JFC98H4P
base_repo:    Qwen/Qwen2.5-14B-Instruct
adapter_file: adapter_model.safetensors
format:       LoRA · safetensors
sha256:       9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
ownership:    org_isolated · exportable anytime`,
      lines: [
        [{ text: 'version_id:   ', kind: 'key' }, { text: 'ver_01JFC98H4P', kind: 'str' }],
        [{ text: 'base_repo:    ', kind: 'key' }, { text: 'Qwen/Qwen2.5-14B-Instruct', kind: 'str' }],
        [{ text: 'adapter_file: ', kind: 'key' }, { text: 'adapter_model.safetensors', kind: 'ok' }],
        [{ text: 'format:       ', kind: 'key' }, { text: 'LoRA · safetensors', kind: 'num' }],
        [{ text: 'sha256:       ', kind: 'key' }, { text: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08', kind: 'dim' }],
        [{ text: 'ownership:    ', kind: 'key' }, { text: 'org_isolated · exportable anytime', kind: 'ok' }],
      ],
    },
    {
      format: 'JSON',
      metaKey: 'metaEval',
      raw: `{
  "eval_id": "eval_01JFC9M2K8",
  "dataset": "contract-risk-300.jsonl",
  "base_model": "Qwen/Qwen2.5-14B-Instruct",
  "candidate_version": "ver_01JFC98H4P",
  "summary": {
    "clause_recall": { "base": 0.680, "tuned": 0.893, "delta": "+0.213" },
    "citation_match": { "base": 0.580, "tuned": 0.930, "delta": "+0.350" }
  }
}`,
      lines: [
        [{ text: '{', kind: 'dim' }],
        [{ text: '  ' }, { text: '"eval_id"', kind: 'key' }, { text: ': ', kind: 'dim' }, { text: '"eval_01JFC9M2K8"', kind: 'str' }, { text: ',', kind: 'dim' }],
        [{ text: '  ' }, { text: '"dataset"', kind: 'key' }, { text: ': ', kind: 'dim' }, { text: '"contract-risk-300.jsonl"', kind: 'str' }, { text: ',', kind: 'dim' }],
        [{ text: '  ' }, { text: '"base_model"', kind: 'key' }, { text: ': ', kind: 'dim' }, { text: '"Qwen/Qwen2.5-14B-Instruct"', kind: 'str' }, { text: ',', kind: 'dim' }],
        [{ text: '  ' }, { text: '"candidate_version"', kind: 'key' }, { text: ': ', kind: 'dim' }, { text: '"ver_01JFC98H4P"', kind: 'str' }, { text: ',', kind: 'dim' }],
        [{ text: '  ' }, { text: '"summary"', kind: 'key' }, { text: ': {', kind: 'dim' }],
        [
          { text: '    ' }, { text: '"clause_recall"', kind: 'key' }, { text: ': { ', kind: 'dim' },
          { text: '"base"', kind: 'key' }, { text: ': ', kind: 'dim' }, { text: '0.680', kind: 'num' },
          { text: ', ', kind: 'dim' }, { text: '"tuned"', kind: 'key' }, { text: ': ', kind: 'dim' },
          { text: '0.893', kind: 'num' }, { text: ', ', kind: 'dim' }, { text: '"delta"', kind: 'key' },
          { text: ': ', kind: 'dim' }, { text: '"+0.213"', kind: 'ok' }, { text: ' },', kind: 'dim' },
        ],
        [
          { text: '    ' }, { text: '"citation_match"', kind: 'key' }, { text: ': { ', kind: 'dim' },
          { text: '"base"', kind: 'key' }, { text: ': ', kind: 'dim' }, { text: '0.580', kind: 'num' },
          { text: ', ', kind: 'dim' }, { text: '"tuned"', kind: 'key' }, { text: ': ', kind: 'dim' },
          { text: '0.930', kind: 'num' }, { text: ', ', kind: 'dim' }, { text: '"delta"', kind: 'key' },
          { text: ': ', kind: 'dim' }, { text: '"+0.350"', kind: 'ok' }, { text: ' }', kind: 'dim' },
        ],
        [{ text: '  }', kind: 'dim' }],
        [{ text: '}', kind: 'dim' }],
      ],
    },
    {
      format: 'HTTP SSE',
      metaKey: 'metaApi',
      raw: `curl https://togence.com/api/v1/chat/completions \\
  -H "Authorization: Bearer $TOGENCE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"contract-risk-v2","stream":true,"messages":[{"role":"user","content":"${apiPrompt}"}]}'

HTTP/1.1 200 OK  content-type: text/event-stream
data: {"choices":[{"delta":{"content":"${apiReply}"}}]}
data: [DONE]`,
      lines: [
        [{ text: '$ ', kind: 'dim' }, { text: 'curl', kind: 'cmd' }, { text: ' https://togence.com/api/v1/chat/completions \\', kind: 'str' }],
        [{ text: '  -H ', kind: 'key' }, { text: '"Authorization: Bearer $TOGENCE_API_KEY" \\', kind: 'str' }],
        [{ text: '  -H ', kind: 'key' }, { text: '"Content-Type: application/json" \\', kind: 'str' }],
        [{ text: '  -d ', kind: 'key' }, { text: `'{"model":"contract-risk-v2","stream":true,"messages":[{"role":"user","content":"${apiPrompt}"}]}'`, kind: 'dim' }],
        [{ text: ' ' }],
        [{ text: 'HTTP/1.1 200 OK', kind: 'ok' }, { text: '  content-type: text/event-stream', kind: 'dim' }],
        [{ text: 'data: ', kind: 'cmd' }, { text: `{"choices":[{"delta":{"content":"${apiReply}"}}]}`, kind: 'str' }],
        [{ text: 'data: ', kind: 'cmd' }, { text: '[DONE]', kind: 'ok' }],
      ],
    },
    {
      format: 'CSV',
      metaKey: 'metaLedger',
      raw: `org_id,item_type,reference_id,workload,billing_basis
org_acme,fine_tune_job,job_01JFC8W1R2,14B · lora,per_job
org_acme,paired_eval,eval_01JFC9M2K8,300_items,per_run
org_acme,reserved_deploy,dep_01JFCA10Q7,14B · 8K · 8x · month,${deployCsvBasis}`,
      lines: [
        [{ text: 'org_id,item_type,reference_id,workload,billing_basis', kind: 'key' }],
        [{ text: 'org_acme,', kind: 'dim' }, { text: 'fine_tune_job', kind: 'str' }, { text: ',job_01JFC8W1R2,14B · lora,', kind: 'dim' }, { text: 'per_job', kind: 'num' }],
        [{ text: 'org_acme,', kind: 'dim' }, { text: 'paired_eval', kind: 'str' }, { text: ',eval_01JFC9M2K8,300_items,', kind: 'dim' }, { text: 'per_run', kind: 'num' }],
        [{ text: 'org_acme,', kind: 'dim' }, { text: 'reserved_deploy', kind: 'str' }, { text: ',dep_01JFCA10Q7,14B · 8K · 8x · month,', kind: 'dim' }, { text: deployCsvBasis, kind: 'ok' }],
      ],
    },
  ]
}

function spanClass(kind?: TokenKind): string {
  switch (kind) {
    case 'key':
      return 'text-enterprise-indigo'
    case 'str':
      return 'text-enterprise-text'
    case 'num':
      return 'text-enterprise-muted'
    case 'ok':
      return 'font-medium text-enterprise-success'
    case 'cmd':
      return 'font-semibold text-enterprise-indigo'
    case 'dim':
      return 'text-enterprise-subtle'
    default:
      return 'text-enterprise-text'
  }
}

export function LightCodeBlock({ lines }: { lines: ReadonlyArray<ReadonlyArray<RawSpan>> }) {
  return (
    <pre className="motion-fade scroll-hint-x overflow-x-auto font-mono text-xs leading-7">
      <code>
        {lines.map((line, lineIdx) => (
          <span key={lineIdx} className="flex gap-3">
            <span className="w-5 shrink-0 select-none text-right tabular-nums text-enterprise-dim">
              {String(lineIdx + 1).padStart(2, '0')}
            </span>
            <span className="whitespace-pre">
              {line.map((span, spanIdx) => (
                <span key={spanIdx} className={spanClass(span.kind)}>
                  {span.text}
                </span>
              ))}
            </span>
          </span>
        ))}
      </code>
    </pre>
  )
}

function EvalReceipt() {
  const { t } = useTranslation()
  const rows = [
    {
      label: String(t('landing.sovereignty.artifacts.receipt.clauseRecall')),
      base: 68.0,
      tuned: 89.3,
      delta: '+21.3 pp',
    },
    {
      label: String(t('landing.sovereignty.artifacts.receipt.citationMatch')),
      base: 58.0,
      tuned: 93.0,
      delta: '+35.0 pp',
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border pb-3">
        <div className="min-w-0">
          <div className="truncate font-mono text-xs font-medium text-enterprise-text">
            contract-risk-300.jsonl
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-enterprise-subtle">
            eval_01JFC9M2K8 · Qwen/Qwen2.5-14B-Instruct → ver_01JFC98H4P
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 border border-enterprise-success/40 bg-enterprise-success/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-enterprise-success">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          PASS
        </span>
      </div>

      <div className="space-y-3.5">
        {rows.map((row) => (
          <div key={row.label} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-sans font-medium text-enterprise-text">{row.label}</span>
              <div className="flex items-baseline gap-2.5 font-mono tabular-nums">
                <span className="text-enterprise-subtle">
                  {row.base.toFixed(1)}% <span className="text-enterprise-dim">→</span>{' '}
                  <span className="font-semibold text-enterprise-text">{row.tuned.toFixed(1)}%</span>
                </span>
                <span className="font-semibold text-enterprise-success">{row.delta}</span>
              </div>
            </div>
            <div className="relative h-2 w-full bg-enterprise-border/70">
              <div style={{ width: `${row.base}%` }} className="absolute inset-y-0 left-0 bg-enterprise-dim/65" />
              <div
                style={{ left: `${row.base}%`, width: `${row.tuned - row.base}%` }}
                className="ldg-bar-indigo ldg-bar-sheen absolute inset-y-0"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-px border border-enterprise-border bg-enterprise-border font-mono text-[11px]">
        <div className="bg-enterprise-surface px-3 py-2.5">
          <div className="text-enterprise-subtle">{t('landing.sovereignty.artifacts.receipt.evalCases')}</div>
          <div className="mt-0.5 font-semibold tabular-nums text-enterprise-text">300</div>
        </div>
        <div className="bg-enterprise-surface px-3 py-2.5">
          <div className="text-enterprise-subtle">{t('landing.sovereignty.artifacts.receipt.evalDiff')}</div>
          <div className="mt-0.5 font-semibold text-enterprise-text">JSON / CSV</div>
        </div>
        <div className="bg-enterprise-surface px-3 py-2.5">
          <div className="text-enterprise-subtle">{t('landing.sovereignty.artifacts.receipt.evalStatus')}</div>
          <div className="mt-0.5 font-semibold text-enterprise-success">
            {t('landing.sovereignty.artifacts.receipt.evalReady')}
          </div>
        </div>
      </div>
    </div>
  )
}

function OwnershipReceipt() {
  const { t } = useTranslation()

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex items-center gap-1 border border-enterprise-indigo/35 bg-enterprise-indigo/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-enterprise-indigo">
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
            {t('landing.sovereignty.artifacts.receipt.orgOwned')}
          </span>
          <span className="truncate font-mono text-xs font-semibold text-enterprise-text">
            adapter_model.safetensors
          </span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium text-enterprise-success">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {t('landing.sovereignty.artifacts.receipt.exportable')}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-px border border-enterprise-border bg-enterprise-border font-mono text-[11px]">
        <div className="bg-enterprise-surface px-3 py-2.5">
          <dt className="font-sans text-[10px] text-enterprise-subtle">
            {t('landing.sovereignty.artifacts.receipt.version')}
          </dt>
          <dd className="mt-0.5 truncate font-semibold text-enterprise-text">ver_01JFC98H4P</dd>
        </div>
        <div className="bg-enterprise-surface px-3 py-2.5">
          <dt className="font-sans text-[10px] text-enterprise-subtle">
            {t('landing.sovereignty.artifacts.receipt.format')}
          </dt>
          <dd className="mt-0.5 truncate font-semibold text-enterprise-text">LoRA · safetensors</dd>
        </div>
        <div className="bg-enterprise-surface px-3 py-2.5">
          <dt className="font-sans text-[10px] text-enterprise-subtle">
            {t('landing.sovereignty.artifacts.receipt.baseRepo')}
          </dt>
          <dd className="mt-0.5 truncate text-enterprise-text">Qwen/Qwen2.5-14B-Instruct</dd>
        </div>
        <div className="bg-enterprise-surface px-3 py-2.5">
          <dt className="font-sans text-[10px] text-enterprise-subtle">
            {t('landing.sovereignty.artifacts.receipt.ownership')}
          </dt>
          <dd className="mt-0.5 truncate font-semibold text-enterprise-success">
            {t('landing.sovereignty.artifacts.receipt.ownershipVal')}
          </dd>
        </div>
      </dl>

      <div className="flex items-center justify-between gap-2 border border-enterprise-border bg-enterprise-surface px-3 py-2.5 font-mono text-[11px]">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-enterprise-subtle">
          <Fingerprint className="h-3.5 w-3.5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
          <span className="shrink-0 text-enterprise-muted">SHA-256</span>
          <span className="truncate text-enterprise-text">
            9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
          </span>
        </span>
        <span className="shrink-0 font-semibold text-enterprise-success">✓</span>
      </div>
    </div>
  )
}

function ApiReceipt() {
  const { t } = useTranslation()

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border border-enterprise-border bg-enterprise-surface px-3 py-2 font-mono text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 bg-enterprise-indigo/15 px-1.5 py-0.5 text-[10px] font-semibold text-enterprise-indigo">
            POST
          </span>
          <span className="truncate text-enterprise-text">https://togence.com/api/v1/chat/completions</span>
        </div>
        <span className="shrink-0 text-[11px] font-semibold text-enterprise-success">200 OK · SSE</span>
      </div>

      <div className="grid gap-px border border-enterprise-border bg-enterprise-border sm:grid-cols-2">
        <div className="bg-enterprise-surface px-3 py-2.5">
          <div className="font-sans text-[10px] text-enterprise-subtle">
            {t('landing.sovereignty.artifacts.receipt.integration')}
          </div>
          <div className="mt-0.5 font-mono text-[11px] font-semibold text-enterprise-indigo">
            {t('landing.sovereignty.artifacts.receipt.integrationVal')}
          </div>
        </div>
        <div className="bg-enterprise-surface px-3 py-2.5">
          <div className="font-sans text-[10px] text-enterprise-subtle">
            {t('landing.sovereignty.artifacts.receipt.protocols')}
          </div>
          <div className="mt-0.5 font-mono text-[11px] font-medium text-enterprise-text">
            OpenAI · Anthropic
          </div>
        </div>
      </div>

      <div className="border border-enterprise-border bg-enterprise-surface px-3 py-2.5">
        <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-enterprise-subtle">
          <span>{t('landing.sovereignty.artifacts.receipt.apiModel')} · ver_01JFC98H4P</span>
          <span className="text-enterprise-success">
            {t('landing.sovereignty.artifacts.receipt.zeroRetention')}
          </span>
        </div>
        <div className="mt-2 border-l-2 border-enterprise-border pl-2.5 font-sans text-xs text-enterprise-muted">
          {t('landing.sovereignty.artifacts.receipt.samplePrompt')}
        </div>
        <p className="mt-1.5 border-l-2 border-enterprise-indigo pl-2.5 font-sans text-xs leading-5 text-enterprise-text">
          {t('landing.sovereignty.artifacts.receipt.sampleReply')}
        </p>
      </div>
    </div>
  )
}

function StatementReceipt() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const deployBilling =
    SAMPLE_DEPLOY_MONTHLY_CENTS != null
      ? String(
          t('landing.sovereignty.artifacts.receipt.billingStarting', {
            price: formatPrice(SAMPLE_DEPLOY_MONTHLY_CENTS / 100, { locale }),
          }),
        )
      : String(t('landing.sovereignty.artifacts.receipt.billingCustom'))

  const rows = [
    {
      item: String(t('landing.sovereignty.artifacts.receipt.itemFineTune')),
      ref: 'job_01JFC8W1R2',
      spec: '14B · LoRA',
      billing: String(t('landing.sovereignty.artifacts.receipt.billingPerJob')),
      accent: false,
    },
    {
      item: String(t('landing.sovereignty.artifacts.receipt.itemEval')),
      ref: 'eval_01JFC9M2K8',
      spec: String(t('landing.sovereignty.artifacts.receipt.specEval')),
      billing: String(t('landing.sovereignty.artifacts.receipt.billingPerRun')),
      accent: false,
    },
    {
      item: String(t('landing.sovereignty.artifacts.receipt.itemDeploy')),
      ref: 'dep_01JFCA10Q7',
      spec: String(t('landing.sovereignty.artifacts.receipt.specDeploy')),
      billing: deployBilling,
      accent: true,
    },
  ]

  return (
    <div className="overflow-x-auto border border-enterprise-border bg-enterprise-surface">
      <table className="w-full border-collapse text-left font-mono text-[11px]">
        <thead>
          <tr className="border-b border-enterprise-border bg-enterprise-bg text-[10px] text-enterprise-subtle">
            <th className="px-3 py-2 font-sans font-medium">
              {t('landing.sovereignty.artifacts.receipt.colItem')}
            </th>
            <th className="px-3 py-2 font-sans font-medium">
              {t('landing.sovereignty.artifacts.receipt.colRef')}
            </th>
            <th className="px-3 py-2 font-sans font-medium">
              {t('landing.sovereignty.artifacts.receipt.colWorkload')}
            </th>
            <th className="px-3 py-2 text-right font-sans font-medium">
              {t('landing.sovereignty.artifacts.receipt.colBilling')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-enterprise-border">
          {rows.map((row) => (
            <tr key={row.ref}>
              <td className="px-3 py-2.5 font-sans font-medium text-enterprise-text">{row.item}</td>
              <td className="px-3 py-2.5 text-enterprise-subtle">{row.ref}</td>
              <td className="px-3 py-2.5 text-enterprise-muted">{row.spec}</td>
              <td
                className={`px-3 py-2.5 text-right tabular-nums ${
                  row.accent ? 'font-semibold text-enterprise-indigo' : 'font-sans text-enterprise-muted'
                }`}
              >
                {row.billing}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-enterprise-border-strong bg-enterprise-bg/70">
            <td colSpan={2} className="px-3 py-2 font-sans text-[11px] font-medium text-enterprise-muted">
              {t('landing.sovereignty.artifacts.receipt.ledgerOrg')}
            </td>
            <td colSpan={2} className="px-3 py-2 text-right font-mono text-[11px] text-enterprise-subtle">
              {t('landing.sovereignty.artifacts.receipt.ledgerNote')}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

export function ArtifactReceiptView({ index }: { index: number }) {
  switch (index) {
    case 0:
      return <OwnershipReceipt />
    case 1:
      return <EvalReceipt />
    case 2:
      return <ApiReceipt />
    default:
      return <StatementReceipt />
  }
}
