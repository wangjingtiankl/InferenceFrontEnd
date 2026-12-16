import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Copy, Download, ShieldCheck } from 'lucide-react'
import { copyText } from '@/lib/unwrap'
import { SectionHeader } from './chrome'
import { DELIVERABLE_ARTIFACTS, sectionIndex } from './content'
import { sectionInner, sectionShellAlt } from './shared'

const ARTIFACT_SAMPLES: ReadonlyArray<string> = [
  `{
  "eval_id": "eval_01JFC9M2K8",
  "dataset": "contract-risk-300.jsonl",
  "base_model": "Qwen/Qwen2.5-14B-Instruct",
  "candidate_version": "ver_01JFC98H4P",
  "summary": {
    "clause_recall": { "base": 0.680, "tuned": 0.893, "delta": "+0.213" },
    "citation_match": { "base": 0.580, "tuned": 0.930, "delta": "+0.350" }
  }
}`,
  `version_id:   ver_01JFC98H4P
base_repo:    Qwen/Qwen2.5-14B-Instruct
adapter_file: adapter_model.safetensors
sha256:       9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
ownership:    org_isolated · downloadable`,
  `curl https://togence.com/api/v1/chat/completions \\
  -H "Authorization: Bearer $TOGENCE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"contract-risk-v2","stream":true,"messages":[{"role":"user","content":"审查第4条违约责任"}]}'

data: {"choices":[{"delta":{"content":"第4条存在单方免责风险，建议补充上限约定。"}}]}
data: [DONE]`,
  `org_id,item_type,reference_id,workload,amount_cny
org_acme,fine_tune_job,job_01JFC8W1R2,14B · lora,186.00
org_acme,paired_eval,eval_01JFC9M2K8,300_items,12.00
org_acme,reserved_deploy,dep_01JFCA10Q7,13B · 8K · 8x · month,4867.21`,
]

export function SovereigntySection() {
  const { t } = useTranslation()
  const [activeIndex, setActiveIndex] = useState(0)
  const [copied, setCopied] = useState(false)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const activeItem = DELIVERABLE_ARTIFACTS[activeIndex] ?? DELIVERABLE_ARTIFACTS[0]!
  const activeSample = ARTIFACT_SAMPLES[activeIndex] ?? ARTIFACT_SAMPLES[0]!

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = DELIVERABLE_ARTIFACTS.length - 1
    let next: number | null = null
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = index === last ? 0 : index + 1
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = index === 0 ? last : index - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    if (next === null) return
    event.preventDefault()
    setActiveIndex(next)
    setCopied(false)
    tabRefs.current[next]?.focus()
  }

  const onCopySample = async () => {
    if (await copyText(activeSample)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    }
  }

  return (
    <section id="sovereignty" aria-labelledby="sovereignty-title" className={sectionShellAlt}>
      <div className={sectionInner}>
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-12">
          <div className="min-w-0 lg:col-span-5">
            <SectionHeader
              eyebrow={String(t('landing.sovereignty.eyebrow'))}
              index={sectionIndex('sovereignty')}
              title={String(t('landing.sovereignty.title'))}
              align="left"
              titleId="sovereignty-title"
            />
            <p className="mt-5 whitespace-pre-line border-l-2 border-enterprise-indigo pl-4 text-sm leading-7 text-enterprise-muted">
              {t('landing.sovereignty.boundary')}
            </p>
          </div>

          <div className="grid min-w-0 gap-6 sm:grid-cols-2 lg:col-span-7">
            <div className="flex min-w-0 items-start gap-3 border-t border-enterprise-border pt-5">
              <Download className="mt-1 h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
              <p className="text-sm leading-6 text-enterprise-text">{t('landing.sovereignty.retrieval')}</p>
            </div>
            <div className="flex min-w-0 items-start gap-3 border-t border-enterprise-border pt-5">
              <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
              <p className="text-sm leading-6 text-enterprise-text">{t('landing.sovereignty.noStore')}</p>
            </div>
          </div>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
          <div className="min-w-0 lg:col-span-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3.5">
              <h3 className="font-sans text-sm font-semibold text-enterprise-text">
                {t('landing.sovereignty.artifacts.title')}
              </h3>
              <p className="font-sans text-xs leading-5 text-enterprise-subtle">
                {t('landing.sovereignty.artifacts.subtitle')}
              </p>
            </div>
            <div
              role="tablist"
              aria-label={String(t('landing.sovereignty.artifacts.title'))}
              className="divide-y divide-enterprise-border border-y border-enterprise-border"
            >
              {DELIVERABLE_ARTIFACTS.map((item, idx) => {
                const selected = idx === activeIndex
                return (
                  <button
                    key={item.fileKey}
                    ref={(node) => {
                      tabRefs.current[idx] = node
                    }}
                    type="button"
                    role="tab"
                    id={`artifact-tab-${idx}`}
                    aria-selected={selected}
                    aria-controls={`artifact-panel-${idx}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => {
                      setActiveIndex(idx)
                      setCopied(false)
                    }}
                    onKeyDown={(event) => onTabKeyDown(event, idx)}
                    className={`block w-full border-l-2 py-3.5 pl-3.5 pr-2 text-left transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${
                      selected
                        ? 'border-l-enterprise-indigo bg-enterprise-surface'
                        : 'border-l-transparent hover:bg-enterprise-surface/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className={`font-sans text-xs font-semibold ${selected ? 'text-enterprise-indigo' : 'text-enterprise-text'}`}>
                        {t(`landing.sovereignty.artifacts.${item.roleKey}`)}
                      </span>
                      <span className="font-mono text-xs font-medium text-enterprise-indigo">
                        {t(`landing.sovereignty.artifacts.${item.fileKey}`)}
                      </span>
                    </div>
                    <p className="mt-1 font-sans text-sm leading-6 text-enterprise-muted">
                      {t(`landing.sovereignty.artifacts.${item.descKey}`)}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          <div
            key={activeIndex}
            role="tabpanel"
            id={`artifact-panel-${activeIndex}`}
            aria-labelledby={`artifact-tab-${activeIndex}`}
            aria-label={String(t('landing.sovereignty.artifacts.sampleLabel'))}
            className="flex min-w-0 flex-col border border-enterprise-border bg-enterprise-surface lg:col-span-7"
          >
            <div className="flex items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-raised px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="font-mono text-xs font-medium text-enterprise-indigo">
                  {t(`landing.sovereignty.artifacts.${activeItem.roleKey}`)}
                </span>
                <span aria-hidden="true" className="text-enterprise-dim">·</span>
                <span className="truncate font-mono text-xs text-enterprise-text">
                  {t(`landing.sovereignty.artifacts.${activeItem.fileKey}`)}
                </span>
              </div>
              <button
                type="button"
                onClick={onCopySample}
                className="inline-flex h-7 shrink-0 items-center gap-1.5 border border-enterprise-border bg-enterprise-surface px-2.5 font-mono text-xs text-enterprise-text transition-colors duration-fast hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {copied ? <Check className="h-3 w-3 text-enterprise-indigo" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                {copied ? t('common.copied') : t('common.copy')}
              </button>
            </div>
            <pre className="motion-fade scroll-hint-x flex-1 overflow-x-auto p-4 font-mono text-xs leading-6 text-enterprise-text sm:p-5">
              <code>{activeSample}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  )
}
