import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ChevronDown, Copy, Download, ShieldCheck, Lock } from 'lucide-react'
import { copyText } from '@/lib/unwrap'
import { SectionHeader } from './chrome'
import { DELIVERABLE_ARTIFACTS, sectionIndex } from './content'
import { landingFrame, landingSectionAlt } from './shared'

type TokenKind = 'key' | 'str' | 'num' | 'ok' | 'cmd' | 'dim'
type TerminalSpan = { text: string; kind?: TokenKind }
type ArtifactSample = {
  format: string
  meta: string
  raw: string
  lines: ReadonlyArray<ReadonlyArray<TerminalSpan>>
}

const ARTIFACT_SAMPLES: ReadonlyArray<ArtifactSample> = [
  {
    format: 'JSON',
    meta: 'UTF-8 · paired_eval · 300 cases',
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
        { text: '    ' },
        { text: '"clause_recall"', kind: 'key' },
        { text: ': { ', kind: 'dim' },
        { text: '"base"', kind: 'key' },
        { text: ': ', kind: 'dim' },
        { text: '0.680', kind: 'num' },
        { text: ', ', kind: 'dim' },
        { text: '"tuned"', kind: 'key' },
        { text: ': ', kind: 'dim' },
        { text: '0.893', kind: 'num' },
        { text: ', ', kind: 'dim' },
        { text: '"delta"', kind: 'key' },
        { text: ': ', kind: 'dim' },
        { text: '"+0.213"', kind: 'ok' },
        { text: ' },', kind: 'dim' },
      ],
      [
        { text: '    ' },
        { text: '"citation_match"', kind: 'key' },
        { text: ': { ', kind: 'dim' },
        { text: '"base"', kind: 'key' },
        { text: ': ', kind: 'dim' },
        { text: '0.580', kind: 'num' },
        { text: ', ', kind: 'dim' },
        { text: '"tuned"', kind: 'key' },
        { text: ': ', kind: 'dim' },
        { text: '0.930', kind: 'num' },
        { text: ', ', kind: 'dim' },
        { text: '"delta"', kind: 'key' },
        { text: ': ', kind: 'dim' },
        { text: '"+0.350"', kind: 'ok' },
        { text: ' }', kind: 'dim' },
      ],
      [{ text: '  }', kind: 'dim' }],
      [{ text: '}', kind: 'dim' }],
    ],
  },
  {
    format: 'MANIFEST',
    meta: 'sha256 verified · org_isolated · downloadable',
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
    format: 'HTTP SSE',
    meta: 'OpenAI / Anthropic compatible · zero retention',
    raw: `curl https://togence.com/api/v1/chat/completions \\
  -H "Authorization: Bearer $TOGENCE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"contract-risk-v2","stream":true,"messages":[{"role":"user","content":"审查第4条违约责任"}]}'

HTTP/1.1 200 OK  content-type: text/event-stream
data: {"choices":[{"delta":{"content":"第4条存在单方免责风险，建议补充上限约定。"}}]}
data: [DONE]`,
    lines: [
      [{ text: '$ ', kind: 'dim' }, { text: 'curl', kind: 'cmd' }, { text: ' https://togence.com/api/v1/chat/completions \\', kind: 'str' }],
      [{ text: '  -H ', kind: 'key' }, { text: '"Authorization: Bearer $TOGENCE_API_KEY" \\', kind: 'str' }],
      [{ text: '  -H ', kind: 'key' }, { text: '"Content-Type: application/json" \\', kind: 'str' }],
      [{ text: '  -d ', kind: 'key' }, { text: '\'{"model":"contract-risk-v2","stream":true,"messages":[{"role":"user","content":"审查第4条违约责任"}]}\'', kind: 'dim' }],
      [{ text: ' ' }],
      [{ text: 'HTTP/1.1 200 OK', kind: 'ok' }, { text: '  content-type: text/event-stream', kind: 'dim' }],
      [{ text: 'data: ', kind: 'cmd' }, { text: '{"choices":[{"delta":{"content":"第4条存在单方免责风险，建议补充上限约定。"}}]}', kind: 'str' }],
      [{ text: 'data: ', kind: 'cmd' }, { text: '[DONE]', kind: 'ok' }],
    ],
  },
  {
    format: 'CSV',
    meta: 'CNY settled · org-scoped audit ledger',
    raw: `org_id,item_type,reference_id,workload,amount_cny
org_acme,fine_tune_job,job_01JFC8W1R2,14B · lora,186.00
org_acme,paired_eval,eval_01JFC9M2K8,300_items,12.00
org_acme,reserved_deploy,dep_01JFCA10Q7,13B · 8K · 8x · month,4867.21`,
    lines: [
      [{ text: 'org_id,item_type,reference_id,workload,amount_cny', kind: 'key' }],
      [{ text: 'org_acme,', kind: 'dim' }, { text: 'fine_tune_job', kind: 'str' }, { text: ',job_01JFC8W1R2,14B · lora,', kind: 'dim' }, { text: '186.00', kind: 'ok' }],
      [{ text: 'org_acme,', kind: 'dim' }, { text: 'paired_eval', kind: 'str' }, { text: ',eval_01JFC9M2K8,300_items,', kind: 'dim' }, { text: '12.00', kind: 'ok' }],
      [{ text: 'org_acme,', kind: 'dim' }, { text: 'reserved_deploy', kind: 'str' }, { text: ',dep_01JFCA10Q7,13B · 8K · 8x · month,', kind: 'dim' }, { text: '4867.21', kind: 'ok' }],
    ],
  },
]

export function SovereigntySection() {
  const { t } = useTranslation()
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)

  const toggleIndex = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx))
    setCopiedIndex(null)
  }

  const onCopySample = async (idx: number) => {
    const sample = ARTIFACT_SAMPLES[idx]
    if (!sample) return
    if (await copyText(sample.raw)) {
      setCopiedIndex(idx)
      window.setTimeout(() => setCopiedIndex((prev) => (prev === idx ? null : prev)), 1600)
    }
  }

  return (
    <section id="sovereignty" aria-labelledby="sovereignty-title" className={landingSectionAlt}>
      <div className={landingFrame}>
        <SectionHeader
          eyebrow={String(t('landing.sovereignty.eyebrow'))}
          index={sectionIndex('sovereignty')}
          title={String(t('landing.sovereignty.title'))}
          subtitle={String(t('landing.sovereignty.subtitle'))}
          align="left"
          titleId="sovereignty-title"
        />

        <div className="mt-10 grid gap-6 md:grid-cols-3 lg:gap-8">
          <div className="min-w-0 border-t-2 border-enterprise-indigo pt-4">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
              <h3 className="font-sans text-sm font-semibold text-enterprise-text sm:text-base">
                {t('landing.sovereignty.pillarBoundaryTitle')}
              </h3>
            </div>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-enterprise-muted">
              {t('landing.sovereignty.boundary')}
            </p>
          </div>

          <div className="min-w-0 border-t-2 border-enterprise-border pt-4">
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 shrink-0 text-enterprise-subtle" aria-hidden="true" />
              <h3 className="font-sans text-sm font-semibold text-enterprise-text sm:text-base">
                {t('landing.sovereignty.pillarOwnershipTitle')}
              </h3>
            </div>
            <p className="mt-2 text-sm leading-6 text-enterprise-muted">
              {t('landing.sovereignty.retrieval')}
            </p>
          </div>

          <div className="min-w-0 border-t-2 border-enterprise-border pt-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-enterprise-subtle" aria-hidden="true" />
              <h3 className="font-sans text-sm font-semibold text-enterprise-text sm:text-base">
                {t('landing.sovereignty.pillarAuditTitle')}
              </h3>
            </div>
            <p className="mt-2 text-sm leading-6 text-enterprise-muted">
              {t('landing.sovereignty.noStore')}
            </p>
          </div>
        </div>

        <div className="landing-panel mt-10 border border-enterprise-border bg-enterprise-surface">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-enterprise-border bg-enterprise-bg px-5 py-3.5">
            <h3 className="font-sans text-sm font-semibold text-enterprise-text">
              {t('landing.sovereignty.artifacts.title')}
            </h3>
            <p className="font-sans text-xs leading-5 text-enterprise-subtle">
              {t('landing.sovereignty.artifacts.subtitle')}
            </p>
          </div>

          <div className="divide-y divide-enterprise-border">
            {DELIVERABLE_ARTIFACTS.map((item, idx) => {
              const isOpen = openIndex === idx
              const sample = ARTIFACT_SAMPLES[idx] ?? ARTIFACT_SAMPLES[0]!
              const isCopied = copiedIndex === idx
              return (
                <div key={item.fileKey} className="min-w-0">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`artifact-panel-${idx}`}
                    onClick={() => toggleIndex(idx)}
                    className={`flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo motion-reduce:transition-none ${
                      isOpen ? 'bg-enterprise-raised/60' : 'hover:bg-enterprise-raised/40'
                    }`}
                  >
                    <div className="grid min-w-0 flex-1 gap-x-4 gap-y-1 sm:grid-cols-[100px_minmax(0,1fr)] sm:items-baseline">
                      <span className="font-sans text-sm font-semibold text-enterprise-text">
                        {t(`landing.sovereignty.artifacts.${item.roleKey}`)}
                      </span>
                      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
                        <span className="font-mono text-xs font-medium text-enterprise-indigo">
                          {t(`landing.sovereignty.artifacts.${item.fileKey}`)}
                        </span>
                        <span className="font-sans text-sm text-enterprise-muted">
                          {t(`landing.sovereignty.artifacts.${item.descKey}`)}
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs text-enterprise-subtle">
                      <span className="hidden sm:inline">
                        {isOpen ? t('landing.sovereignty.artifacts.hideSample') : t('landing.sovereignty.artifacts.previewSample')}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-fast motion-reduce:transition-none ${isOpen ? 'rotate-180 text-enterprise-indigo' : ''}`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>

                  {isOpen ? (
                    <div
                      id={`artifact-panel-${idx}`}
                      aria-label={String(t('landing.sovereignty.artifacts.sampleLabel'))}
                      className="landing-terminal border-t border-enterprise-border"
                    >
                      <div className="landing-terminal-head flex items-center justify-between gap-3 px-5 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="h-2 w-2 shrink-0 bg-enterprise-indigo" aria-hidden="true" />
                          <span className="font-mono text-xs font-medium lt-key">
                            {t(`landing.sovereignty.artifacts.${item.roleKey}`)}
                          </span>
                          <span aria-hidden="true" className="lt-ln">/</span>
                          <span className="truncate font-mono text-xs lt-str">
                            {t(`landing.sovereignty.artifacts.${item.fileKey}`)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onCopySample(idx)}
                          className="landing-terminal-copy inline-flex h-7 shrink-0 items-center gap-1.5 px-2.5 font-mono text-xs transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                        >
                          {isCopied ? <Check className="h-3 w-3 lt-ok" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                          {isCopied ? t('common.copied') : t('common.copy')}
                        </button>
                      </div>
                      <pre className="motion-fade scroll-hint-x overflow-x-auto px-5 py-4 font-mono text-xs leading-7">
                        <code>
                          {sample.lines.map((line, lineIdx) => (
                            <span key={lineIdx} className="flex gap-4">
                              <span className="lt-ln w-5 shrink-0 select-none text-right tabular-nums">
                                {String(lineIdx + 1).padStart(2, '0')}
                              </span>
                              <span className="whitespace-pre">
                                {line.map((span, spanIdx) => (
                                  <span key={spanIdx} className={span.kind ? `lt-${span.kind}` : undefined}>
                                    {span.text}
                                  </span>
                                ))}
                              </span>
                            </span>
                          ))}
                        </code>
                      </pre>
                      <div className="landing-terminal-foot flex flex-wrap items-center justify-between gap-2 px-5 py-2 font-mono text-[11px]">
                        <span>{sample.meta}</span>
                        <span className="lt-key">{sample.format}</span>
                      </div>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
