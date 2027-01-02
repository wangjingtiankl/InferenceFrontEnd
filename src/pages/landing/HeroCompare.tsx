import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowUpRight, CirclePlay, Cloud, Download, Expand, PackageOpen, X } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { Modal } from '@/components/ui/modal'
import { formatJsonCompact } from '@/lib/format'
import { HeroSection, ShareTrial, TrialSheet, type Choice, type HeroProps, type TrialProps } from './hero'
import { expectedFields, ModelPreview } from './ModelPreview'
import { ModelFamilyGrid } from './ModelFamilyGrid'
import { downloadText, example, outcomes, readTrial, type Industry, type Outcome } from './trial'

export function useTrial() {
  const { search, hash } = useLocation()
  const navigate = useNavigate()
  const { industry, question } = readTrial(search)
  const [answers, setAnswers] = useState<Record<string, Choice | undefined>>({})
  const [reversed] = useState(() => ({ win: Math.random() < 0.5, loss: Math.random() < 0.5, tie: false }))
  function select(id: Industry) {
    const params = new URLSearchParams(search)
    params.set('case', id)
    params.delete('q')
    navigate({ search: params.toString() }, { preventScrollReset: true })
  }
  function visit(id: Industry, target: Outcome, reveal = false) {
    const params = new URLSearchParams(search)
    params.set('case', id)
    params.set('q', String(outcomes.indexOf(target) + 1))
    const key = `${id}-${target}`
    setAnswers(old => ({ ...old, [key]: reveal ? old[key] ?? 'skip' : undefined }))
    navigate({ search: params.toString(), hash: '#trial' }, { preventScrollReset: true })
  }
  const key = `${industry}-${question}`
  const reverse = reversed[question]
  return { industry, select, active: hash === '#trial', question, reverse, choice: answers[key], visit, answer: (value?: Choice) => setAnswers(old => ({ ...old, [key]: value })) }
}

type Props = HeroProps & TrialProps & { active: boolean; solutions?: boolean }

export function HeroCompare({ onWatchDemo, solutions, mobile, onOpenContact, select, active, ...trial }: Props) {
  const { t } = useTranslation()
  const { industry, visit } = trial
  const rows = (solutions ? outcomes : (['win', 'loss'] as const)).map(outcome => example(t, industry, outcome))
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
    {!solutions && <HeroSection mobile={mobile} onOpenContact={onOpenContact} onWatchDemo={onWatchDemo} />}
    <section id="examples" className="ridge-wrap ridge-section" tabIndex={-1}>
      {!solutions && <><small className="ridge-label">{t('landing.site.solutions')}</small><h2>{t('landing.site.examples')}</h2></>}
      <ModelPreview industry={industry} select={select} />
      {solutions && <div className="case-notes" aria-live="polite">
        {(['policy', 'risk', 'out'] as const).map(id => <div key={id}><h3>{t(`landing.site.${id}`)}</h3><p>{t(`landing.trial.${industry}.${id}`)}</p></div>)}
      </div>}
    </section>
    {!solutions && <Workflow industry={industry} onWatchDemo={onWatchDemo} />}
    <section id="evaluation" className="ridge-section review-section">
      <div className="ridge-wrap">
      <small className="ridge-label">{t('landing.ridge.evaluation')}　/　{name}</small>
      <h2>{t('landing.trial.report')}</h2>
      <p>{policy}</p>
      {!solutions ? <>
        <div className="review-pair">
          {rows.map(row => <div key={row.outcome}>
            <b data-outcome={row.outcome}>{t(`landing.trial.${row.outcome}`)}</b>
            <h3>{row.title}</h3>
            <p><small>{t('landing.trial.base')}</small>{row.base}</p>
            <p><small>{t('landing.trial.candidate')}</small>{row.tuned}</p>
            <p>{row.why}</p>
          </div>)}
        </div>
        <h3>{t('landing.trial.hold')}</h3><p>{reason}</p>
        <div className="trial-tools"><PublicLink to={`/solutions?case=${industry}#evaluation`}>{t('landing.ridge.demo')} →</PublicLink><PublicLink to="/research">{t('landing.trial.recordLink')} →</PublicLink></div>
        <small>{t('landing.trial.synthetic')}</small>
      </> : active ? <TrialSheet {...trial} /> : <>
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
        <button type="button" onClick={() => visit(industry, 'win')}>{t('landing.trial.try')} →</button>
        <button type="button" onClick={saveReport}><Download size={15} />{t('landing.trial.export')}</button>
        <ShareTrial key={industry} industry={industry} />
        <PublicLink to="/research">{t('landing.trial.record')} ↗</PublicLink>
      </div>
      <small>{t('landing.trial.disclaimer')}</small>
      </>}
      </div>
    </section>
    {!solutions && <section id="guide" className="ridge-section ridge-wrap">
      <small className="ridge-label">{t('landing.ridge.guide')}</small>
      <h2>{t('landing.site.deploy')}</h2>
      <div className="delivery-pair">
        <div><Cloud aria-hidden="true" /><h3>{t('landing.site.hosted')}</h3><p>{t('landing.site.hostedText')}</p>
          <PublicLink to={`/docs?case=${industry}#api`}>{t('landing.ridge.api')} →</PublicLink>
        </div>
        <div><PackageOpen aria-hidden="true" /><h3>{t('landing.site.export')}</h3><p>{t('landing.trial.assetText')}</p>
          <PublicLink to="/enterprise#sovereignty">{t('landing.nav.sovereignty')} →</PublicLink>
        </div>
      </div>
    </section>}
  </>
}

const steps = ['data', 'train', 'eval', 'integrate'] as const

function Workflow({ industry, onWatchDemo }: Pick<Props, 'industry' | 'onWatchDemo'>) {
  const { t, i18n } = useTranslation()
  const [step, setStep] = useState<typeof steps[number]>('data')
  const [zoom, setZoom] = useState(false)
  const sample = t(`landing.trial.${industry}.sample`)
  const target = t(`landing.trial.${industry}.target`)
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
      <small className="ridge-label">{t('landing.ridge.workflow')}</small>
      <h2>{t('landing.trial.workflow')}</h2>
      <div className="product-tour">
        <div className="tour-options">
          {steps.map((id, i) => <div key={id}>
            <button type="button" aria-pressed={step === id} onClick={() => setStep(id)}><span>0{i + 1}</span>{t(`landing.trial.${id}`)}</button>
            {step === id && <div className="tour-note">
              <p>{id === 'data' ? t('landing.trial.dataText') : id === 'integrate' ? t(`landing.trial.${industry}.out`) : t(`landing.trial.${id}Text`)}</p>
              {id === 'data' || id === 'eval' ? <button type="button" onClick={() => download(id === 'data')}><Download size={16} />{t(id === 'data' ? 'dashboard.firstTrain.sampleDownload' : 'eval.sample.download')}</button> :
                id === 'train' ? <a href="#models">{t('landing.ridge.models')} ↓</a> : <PublicLink to={`/docs?case=${industry}#api`}>{t('landing.ridge.api')} ↗</PublicLink>}
            </div>}
          </div>)}
        </div>
        <figure className="tour-screen" aria-live="polite">
          {step === 'integrate' ? <><pre>{expectedFields(industry, target)}</pre><figcaption>{t('landing.trial.handoff')}</figcaption></> : <>
            <button type="button" aria-label={t('landing.trial.zoom')} onClick={() => setZoom(true)}>
              <img loading="lazy" alt={t(`landing.trial.${step}`)} src={`/media/story-${step}.${lang}.webp`} /><Expand size={17} />
            </button>
            <figcaption>{t('landing.trial.screens')}</figcaption>
            <Modal open={zoom} onClose={() => setZoom(false)} label={t('landing.trial.screens')} className="max-w-5xl bg-enterprise-bg p-4">
              <button type="button" className="ml-auto block p-2" aria-label={t('common.close')} onClick={() => setZoom(false)}><X size={20} /></button>
              <div className="max-h-[75dvh] overflow-auto"><img className="min-w-[680px]" alt={t(`landing.trial.${step}`)} src={`/media/story-${step}.${lang}.webp`} /></div>
            </Modal>
          </>}
        </figure>
      </div>
      <div className="trial-tools">
        <PublicLink to="/product">{t('landing.nav.mechanism')} →</PublicLink>
        <button type="button" className="trial-video" onClick={onWatchDemo}><CirclePlay size={19} />{t('landing.hero.watchDemo')}</button>
      </div>
      <div id="models"><ModelFamilyGrid /></div>
    </div>
  </section>
}

const measurements = [
  ['27B FP8', '5 / 5', '0 / 5', '0 / 5'],
  ['35B FP8', '5 / 5', '0 / 5', '0 / 5'],
]
const recordFields = [
  ['task', 'fieldTask'], ['sample', 'fieldSample'], ['cost', 'fieldCost'],
  ['result', 'fieldResult'], ['failure', 'fieldFailure'], ['decision', 'fieldDecision'], ['source', 'fieldSource'],
] as const

function RecordBlock({ id }: { id: 'recordA' | 'recordB' }) {
  const { t } = useTranslation()
  return <div className="mt-8 border-t border-enterprise-border pt-5">
    <h3 className="font-sans text-base font-semibold text-enterprise-text">{t(`landing.trial.${id}Title`)}</h3>
    <dl className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-[7rem_minmax(0,1fr)]">
      {recordFields.map(([field, labelKey]) => <div key={field} className="contents">
        <dt className="font-sans text-sm font-medium text-enterprise-subtle">{t(`landing.trial.${labelKey}`)}</dt>
        <dd className="font-sans text-sm leading-6 text-enterprise-muted">{t(`landing.trial.${id}.${field}`)}</dd>
      </div>)}
    </dl>
  </div>
}

export function TestRecords() {
  const { t } = useTranslation()
  const columns = ['FP8 + LoRA', t('landing.trial.scored'), t('landing.trial.base'), t('landing.trial.candidate')]
  const note = t('landing.trial.labNote')
  const limits = t('landing.trial.limits')
  const recordLine = (id: 'recordA' | 'recordB') => [String(t(`landing.trial.${id}Title`)), ...recordFields.map(([field, labelKey]) => `${String(t(`landing.trial.${labelKey}`))}：${String(t(`landing.trial.${id}.${field}`))}`)].join('\n')
  return <section className="ridge-wrap ridge-section trial-lab" id="lab">
    <small className="ridge-label">{t('landing.ridge.lab')}　/　{t('landing.trial.exact')}</small>
    <h2>{t('landing.trial.labTitle')}</h2><p>{note}</p>
    <p>{t('landing.trial.recordIntro')}</p>
    <table><thead><tr>{columns.map(label => <th key={label}>{label}</th>)}</tr></thead>
      <tbody>{measurements.map(row => <tr key={row[0]}>{row.map((value, i) => <td key={i}>{value}</td>)}</tr>)}</tbody>
    </table>
    <p>{limits}</p>
    <h3>{t('landing.trial.recordTitle')}</h3>
    <p><strong>{t('landing.trial.recordRule')}</strong></p>
    <RecordBlock id="recordA" />
    <RecordBlock id="recordB" />
    <p>{t('landing.trial.recordNext')} <PublicLink to="/plan">{t('landing.site.optional')} →</PublicLink></p>
    <button type="button" onClick={() => downloadText('2026-12-28', [note, columns.join('\t'), ...measurements.map(row => row.join('\t')), limits, String(t('landing.trial.recordIntro')), recordLine('recordA'), recordLine('recordB'), String(t('landing.trial.recordNext'))].join('\n\n'))}><Download size={16} />{t('landing.trial.labExport')}</button>
  </section>
}
