import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowUpRight, CirclePlay, Download } from 'lucide-react'
import { formatJsonCompact, formatJsonPretty } from '@/lib/format'
import { HeroSection, ShareTrial, type Choice, type TrialProps } from './hero'
import { downloadText, example, outcomes, readTrial, type Industry, type Outcome } from './trial'
import { TrialPlan } from './TrialPlan'

export function useTrial() {
  const { search } = useLocation()
  const navigate = useNavigate()
  const { industry, question } = readTrial(search)
  const [answers, setAnswers] = useState<Record<string, Choice | undefined>>({})
  const [reversed] = useState(() => ({ win: Math.random() < 0.5, loss: Math.random() < 0.5, tie: false }))
  function visit(id: Industry, target: Outcome, reveal = false) {
    const params = new URLSearchParams(search)
    params.set('case', id)
    params.set('q', String(outcomes.indexOf(target) + 1))
    const key = `${id}-${target}`
    setAnswers(old => ({ ...old, [key]: reveal ? old[key] ?? 'skip' : undefined }))
    navigate({ search: params.toString(), hash: '#trial' }, { preventScrollReset: true })
    requestAnimationFrame(() => {
      const sheet = document.getElementById('trial')
      sheet?.focus({ preventScroll: true })
      sheet?.scrollIntoView({ block: 'nearest' })
    })
  }
  const key = `${industry}-${question}`
  const reverse = reversed[question]
  return { industry, question, reverse, choice: answers[key], visit, answer: (value?: Choice) => setAnswers(old => ({ ...old, [key]: value })) }
}

type Props = TrialProps & { onWatchDemo: () => void; onAnchorNavigate: (href: string) => void }

export function HeroCompare({ onWatchDemo, onAnchorNavigate, ...trial }: Props) {
  const { t } = useTranslation()
  const { industry, visit } = trial
  const rows = outcomes.map(outcome => example(t, industry, outcome))
  const name = t(`landing.trial.${industry}.name`)
  const policy = t(`landing.trial.${industry}.policy`)
  const reason = t(`landing.trial.${industry}.reason`)
  function saveReport() {
    downloadText(`${industry}-review`, [name, t('landing.trial.disclaimer'), policy, ...rows.map((row, i) => [
      `${i + 1}. ${row.question}`, row.input, row.evidence, `${t('landing.trial.base')} · ${row.base}`,
      `${t('landing.trial.candidate')} · ${row.tuned}`, `${t(`landing.trial.${row.outcome}`)} · ${row.why}`,
    ].join('\n')), t('landing.trial.hold'), reason].join('\n\n'))
  }
  return <>
    <HeroSection {...trial} />
    <section id="evaluation" className="ridge-section ridge-wrap">
      <small className="ridge-label">01　{t('landing.ridge.evaluation')}　/　{name}</small>
      <h2>{t('landing.trial.report')}</h2>
      <p>{policy}</p>
      <div className="trial-table">
        <div className="trial-row trial-head"><span>{t('landing.trial.synthetic')}</span><span>{t('landing.trial.base')}</span><span>{t('landing.trial.candidate')}</span><span>{t('landing.trial.result')}</span></div>
        {rows.map((row, i) => <button key={row.outcome} type="button" className="trial-row" onClick={() => visit(industry, row.outcome, true)}>
          <strong>0{i + 1}　{row.title} <ArrowUpRight size={15} /></strong>
          <span><small>{t('landing.trial.base')}</small>{row.base}</span><span><small>{t('landing.trial.candidate')}</small>{row.tuned}</span>
          <b data-outcome={row.outcome}>{t(`landing.trial.${row.outcome}`)}</b>
        </button>)}
      </div>
      <div className="trial-decision"><h3>{t('landing.trial.hold')}</h3><p>{reason}</p></div>
      <div className="trial-tools">
        <button type="button" onClick={saveReport}><Download size={15} />{t('landing.trial.export')}</button>
        <ShareTrial key={industry} industry={industry} />
        <a href="#lab" onClick={() => onAnchorNavigate('#lab')}>{t('landing.trial.record')} ↗</a>
      </div>
      <small>{t('landing.trial.disclaimer')}</small>
    </section>
    <Workflow industry={industry} onWatchDemo={onWatchDemo} />
    <section id="guide" className="ridge-section ridge-wrap">
      <small className="ridge-label">03　{t('landing.ridge.guide')}</small>
      <div className="trial-costs">
        <div><h2>{t('landing.trial.cost')}</h2>
          {(['job', 'run', 'host'] as const).map(key => <p key={key}>{t(`landing.trial.${key}`)}</p>)}
          <a href="#pricing" onClick={() => onAnchorNavigate('#pricing')}>{t('landing.trial.calc')} ↗</a>
        </div>
        <div><h2>{t('landing.trial.assets')}</h2><p>{t('landing.trial.assetText')}</p>
          <a href="#delivery" onClick={() => onAnchorNavigate('#delivery')}>{t('landing.nav.delivery')} ↗</a>
        </div>
      </div>
    </section>
    <TrialPlan key={industry} industry={industry} onOpenContact={trial.onOpenContact} />
  </>
}

const steps = ['data', 'train', 'eval', 'integrate'] as const
const fields = { support: 'resolution', contracts: 'payment_start', erp: 'accepted_quantity', finance: 'net_expense' }

function Workflow({ industry, onWatchDemo }: Pick<Props, 'industry' | 'onWatchDemo'>) {
  const { t, i18n } = useTranslation()
  const [step, setStep] = useState<typeof steps[number]>('data')
  const sample = t(`landing.trial.${industry}.sample`)
  const target = t(`landing.trial.${industry}.target`)
  const task = t(`landing.trial.${industry}.task`)
  const input = t(`landing.trial.${industry}.policy`)
  const lang = i18n.language.startsWith('en') ? 'en' : 'zh'
  function download(training: boolean) {
    const records = training ? [{ input: `${input}\n${sample}`, output: target }] : outcomes.map(id => {
      const row = example(t, industry, id)
      return { input: `${input}\n${row.input}\n${row.evidence}`, output: row.correct }
    })
    downloadText(`${industry}-${training ? 'train' : 'eval'}`, records.map(record => formatJsonCompact(record)).join('\n'), 'jsonl')
  }
  return <section id="workflow" className="ridge-section trial-flow">
    <div className="ridge-wrap">
      <small className="ridge-label">02　{t('landing.ridge.workflow')}　/　{task}</small>
      <h2>{t('landing.trial.workflow')}</h2>
      <div className="trial-steps">
        {steps.map((id, i) => <button type="button" key={id} aria-pressed={step === id} onClick={() => setStep(id)}>0{i + 1}　{t(`landing.trial.${id}`)}</button>)}
      </div>
      <div className="trial-stage" aria-live="polite">
        <div><h3>{t(`landing.trial.${step}`)}</h3>
          {step === 'data' ? <><p>{sample}</p><b>{t('landing.trial.expected')}　{target}</b></> :
            <p>{step === 'integrate' ? t(`landing.trial.${industry}.out`) : t(`landing.trial.${step}Text`)}</p>}
          {step === 'data' || step === 'eval' ? <button type="button" onClick={() => download(step === 'data')}><Download size={16} />{t(step === 'data' ? 'dashboard.firstTrain.sampleDownload' : 'eval.sample.download')}</button> :
            step === 'train' ? <a href="#models">{t('landing.ridge.models')} ↗</a> : <a href="#api">{t('landing.ridge.api')} ↗</a>}
        </div>
        {step === 'integrate' ? <figure><figcaption>{t('landing.trial.handoff')}</figcaption><pre>{formatJsonPretty({ [fields[industry]]: target, review_required: true })}</pre></figure> :
          <figure><figcaption>{t('landing.trial.screens')}</figcaption><img loading="lazy" width={step === 'data' ? 1539 : step === 'train' ? 710 : 1088} height={step === 'data' ? 557 : step === 'train' ? (lang === 'en' ? 396 : 332) : 788} alt={t(`landing.trial.${step}`)} src={`/media/story-${step}.${lang}.webp`} /></figure>}
      </div>
      <button type="button" className="trial-video" onClick={onWatchDemo}><CirclePlay size={19} />{t('landing.hero.watchDemo')}</button>
    </div>
  </section>
}

const measurements = [
  ['27B FP8', '5 / 5', '0 / 5', '0 / 5'],
  ['35B FP8', '5 / 5', '0 / 5', '0 / 5'],
]
export function TestRecords() {
  const { t } = useTranslation()
  const columns = ['FP8 + LoRA', t('landing.trial.scored'), t('landing.trial.base'), t('landing.trial.candidate')]
  const note = t('landing.trial.labNote')
  const limits = t('landing.trial.limits')
  return <section className="ridge-wrap ridge-section trial-lab" id="lab">
    <small className="ridge-label">{t('landing.ridge.lab')}　/　{t('landing.trial.exact')}</small>
    <h2>{t('landing.trial.labTitle')}</h2><p>{note}</p>
    <table><thead><tr>{columns.map(label => <th key={label}>{label}</th>)}</tr></thead>
      <tbody>{measurements.map(row => <tr key={row[0]}>{row.map((value, i) => <td key={i}>{value}</td>)}</tr>)}</tbody>
    </table>
    <p>{limits}</p>
    <button type="button" onClick={() => downloadText('2026-12-28', [note, columns.join('\t'), ...measurements.map(row => row.join('\t')), limits].join('\n'))}><Download size={16} />{t('landing.trial.labExport')}</button>
  </section>
}
