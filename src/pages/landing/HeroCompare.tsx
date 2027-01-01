import { useState, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, ArrowDownRight, Equal, CirclePlay } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const CASES = ['win', 'loss', 'tie'] as const
const STEPS = ['sample', 'train', 'evaluate', 'deploy'] as const
const VERDICTS = { win: ArrowUpRight, loss: ArrowDownRight, tie: Equal }
const QUESTIONS = ['when', 'cost', 'export', 'connect'] as const
const weave = Array.from({ length: 14 }, (_, i) => {
  const y = 4 + i * 3.5
  return <path key={i} d={`M0 ${y} Q100 ${80 - y} 220 ${y * 0.6 + 8} T480 ${y}`} />
})

function Heading({ id, children }: { id: 'evaluation' | 'workflow' | 'guide'; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div>
      <div className="ridge-label"><span>{{ evaluation: '01', workflow: '02', guide: '03' }[id]}</span>{t(`landing.ridge.${id}`)}</div>
      <h2 id={`${id}-title`}>{children}</h2>
    </div>
  )
}

function GuideQuestion({ topic, expanded, onToggle, children }: {
  topic: typeof QUESTIONS[number]; expanded: boolean; onToggle: () => void; children?: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <div className="ridge-question">
      <h3><button type="button" onClick={onToggle} aria-expanded={expanded} aria-controls={`guide-${topic}`}>
        {t(`landing.ridge.${topic}Q`)}<span aria-hidden="true">{expanded ? '−' : '+'}</span>
      </button></h3>
      <p hidden={!expanded} id={`guide-${topic}`}>{t(`landing.ridge.${topic}A`)}{children}</p>
    </div>
  )
}

function Example({ scenario, step }: { scenario: typeof CASES[number]; step: typeof STEPS[number] }) {
  const { t } = useTranslation()
  const value = (key: string) => t(`landing.heroCompare.${scenario}.${key}`)
  function row(label: string, text: string) {
    return <div className="ridge-field"><dt>{t(`landing.ridge.${label}`)}</dt><dd>{text}</dd></div>
  }
  return (
    <figure className="ridge-panel" aria-live="polite" aria-atomic="true">
      <div className="ridge-flex"><span>{value('name')} · {t('landing.ridge.synthetic')}</span><span>0{STEPS.indexOf(step) + 1} / 04</span></div>
      {step === 'deploy' ? <pre><code>{value('output')}</code></pre> : (
        <dl>
          {step === 'sample' && <>{row('record', value('record'))}{row('target', value('target'))}</>}
          {step === 'train' && <>{row('model', 'Qwen3 · 4B')}{row('method', 'LoRA')}{row('fields', value('fields'))}</>}
          {step === 'evaluate' && <>{row('question', value('question'))}{row('base', value('base'))}{row('tuned', value('tuned'))}{row('result', value('verdict'))}{row('reason', value('reason'))}{row('review', value('review'))}</>}
        </dl>
      )}
      <figcaption>
        <h3>{step === 'evaluate' ? value('decision') : step === 'deploy' ? value('delivery') : t(`landing.ridge.${step}Heading`)}</h3>
        <p>{value(step)}</p>
      </figcaption>
      <svg viewBox="0 0 480 52" preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth="0.65" aria-hidden="true">{weave}</svg>
    </figure>
  )
}

export function HeroCompare({ onWatchDemo, onAnchorNavigate }: {
  onWatchDemo: () => void; onAnchorNavigate: (href: string) => void
}) {
  const { t } = useTranslation()
  const [active, setActive] = useState(1)
  const [step, setStep] = useState<typeof STEPS[number]>('sample')
  const [expanded, setExpanded] = useState<typeof QUESTIONS[number] | null>('when')
  const scenario = CASES[active]!
  const value = (key: string) => t(`landing.heroCompare.${scenario}.${key}`)
  const Verdict = VERDICTS[scenario]
  const source = t(`landing.heroCompare.${scenario}.source`, { returnObjects: true }) as unknown as [string, string][]
  return (
    <>
      <section id="evaluation" aria-labelledby="evaluation-title" className="ridge-wrap ridge-section">
        <div className="ridge-intro">
          <Heading id="evaluation">{t('landing.heroCompareScreen.title')}</Heading>
          <p>{t('landing.ridge.compareHint')}</p>
        </div>
        <div className="ridge-flex">
          <div role="group" className="ridge-tabs" aria-label={t('landing.heroCompare.groupLabel')}>
            {CASES.map((key, i) => <button type="button" key={key} aria-pressed={active === i} onClick={() => setActive(i)}>{t(`landing.heroCompare.${key}.name`)}</button>)}
          </div>
          <span className="ridge-counter">0{active + 1} / 03</span>
        </div>
        <div className="ridge-demo" aria-live="polite">
          <article>
            <small className="ridge-input-label">{t('landing.ridge.input')}</small>
            <h3>{value('question')}</h3>
            {Array.isArray(source) && source.map(([speaker, text], i) => (
              <p key={i}><small>{speaker}</small><span>{text.split('**').map((part, j) => j % 2 ? <mark key={j}>{part}</mark> : part)}</span></p>
            ))}
          </article>
          <div className="ridge-results">
            <small>{t('landing.heroCompare.baseLabel')}</small><p>{value('base')}</p>
            <small>{t('landing.ridge.tuned')}<b data-result={scenario}><Verdict size={16} aria-hidden="true" />{value('verdict')}</b></small>
            <p>{value('tuned')}</p>
            <div className="ridge-note"><small>{t('landing.ridge.reason')}</small><p>{value('reason')}</p></div>
            <div className="ridge-note"><small>{t('landing.ridge.review')}</small><p>{value('review')}</p></div>
          </div>
        </div>
        <div className="ridge-flex ridge-demo-end">
          <small>{t('landing.heroCompare.badge')}</small>
          <button type="button" className="ridge-link" onClick={() => setActive((active + 1) % CASES.length)}>{t('landing.ridge.next')}<ArrowRight size={17} aria-hidden="true" /></button>
        </div>
      </section>
      <section id="workflow" aria-labelledby="workflow-title" className="ridge-process ridge-section">
        <div className="ridge-wrap">
          <div className="ridge-intro">
            <Heading id="workflow"><span>{t('landing.ridge.from')}</span>{' '}<span>{t('landing.ridge.to')}</span></Heading>
            <label>{t('landing.ridge.flow')}<select value={active} onChange={e => setActive(Number(e.target.value))}>
              {CASES.map((key, i) => <option key={key} value={i}>{t(`landing.heroCompare.${key}.name`)}</option>)}
            </select></label>
          </div>
          <div className="ridge-steps">
            <div role="group" aria-label={t('landing.ridge.workflow')}>
              {STEPS.map((key, i) => (
                <button type="button" key={key} aria-pressed={key === step} onClick={() => setStep(key)}>
                  <strong><small>0{i + 1}</small>{t(`landing.ridge.${key}Title`)}<ArrowRight size={18} aria-hidden="true" /></strong>
                  {key === step && <span>{t(`landing.ridge.${key}Hint`)}</span>}
                </button>
              ))}
            </div>
            <Example scenario={scenario} step={step} />
          </div>
          <div className="ridge-models">
            <small>{t('landing.ridge.models')}</small><b>Qwen3 · 4B</b><b>Qwen3.8 · 27B</b><b>Qwen3.5 · 35B-A3B</b>
            <button type="button" className="ridge-link" onClick={onWatchDemo}><CirclePlay size={17} aria-hidden="true" />{t('landing.hero.watchDemo')}</button>
            <a className="ridge-link" href="#guide" onClick={() => setExpanded('cost')}>{t('landing.ridge.estimate')}<ArrowRight size={17} aria-hidden="true" /></a>
          </div>
        </div>
      </section>
      <section id="guide" className="ridge-wrap ridge-section ridge-guide" aria-labelledby="guide-title">
        <Heading id="guide">{t('landing.ridge.before')}<span>{t('landing.ridge.know')}</span></Heading>
        <div>{QUESTIONS.map(topic => (
          <GuideQuestion key={topic} topic={topic} expanded={topic === expanded} onToggle={() => setExpanded(expanded === topic ? null : topic)}>
            {topic === 'cost' && <a href="#pricing" className="ridge-link" onClick={() => onAnchorNavigate('#pricing')}>{t('landing.nav.pricing')}<ArrowRight size={16} aria-hidden="true" /></a>}
          </GuideQuestion>
        ))}</div>
      </section>
    </>
  )
}
