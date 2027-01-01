import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowRight, Check, CirclePlay, Link2, Share2 } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { copyText } from '@/lib/unwrap'
import type { ContactInquiry } from './content'
import { HeroLightField } from './fx/HeroLightField'
import { IndustryPicker, ModelPreview } from './ModelPreview'
import { usePrimaryCta } from './shared'
import { example, outcomes, trialLink, type Industry, type Outcome } from './trial'

type ActionProps = { mobile?: boolean; onOpenContact: (inquiry?: ContactInquiry) => void }

export function AccessAction({ mobile, onOpenContact }: ActionProps) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const arrow = <ArrowRight size={18} aria-hidden="true" />
  return mobile || cta.closed ? (
    <button type="button" className="ridge-pill" onClick={() => onOpenContact({ track: 'cloudDedicated' })}>
      {t('landing.hero.applyCta')}{arrow}
    </button>
  ) : (
    <PublicLink to={cta.to} onClick={cta.onClick} className="ridge-pill">{t(cta.labelKey)}{arrow}</PublicLink>
  )
}

export function ShareTrial({ industry, question }: { industry: Industry; question?: Outcome }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState<boolean>()
  const url = trialLink(industry, question)
  const shareLabel = t(question ? 'landing.trial.share' : 'landing.trial.shareReport')
  async function share() {
    try {
      await navigator.share({ title: `Togence · ${t(`landing.trial.${industry}.name`)}`, url })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setCopied(await copyText(url))
    }
  }
  return <span className="trial-share">
    <button type="button" onClick={async () => setCopied(await copyText(url))}>
      {copied ? <Check size={15} /> : <Link2 size={15} />}
      <span aria-live="polite">{copied ? t('landing.trial.copied') : shareLabel}</span>
    </button>
    {typeof navigator.share === 'function' && <button type="button" aria-label={t('landing.trial.systemShare')} onClick={share}><Share2 size={15} /></button>}
    {copied === false && <input readOnly aria-label={t('landing.trial.manual')} value={url} onFocus={e => e.target.select()} />}
  </span>
}

export type Choice = 0 | 1 | 'skip'
export type HeroProps = ActionProps & {
  industry: Industry
  select: (id: Industry) => void
  onWatchDemo: () => void
}

export function HeroSection({ industry, select, onWatchDemo, ...access }: HeroProps) {
  const { t } = useTranslation()
  return <section id="hero" className="ridge-hero">
    <div className="ridge-panorama">
      <HeroLightField variant="hero" />
      <div className="ridge-wrap ridge-story">
        <small>{t('landing.trial.eyebrow')}</small>
        <h1>{t('studio.teach')} <span>{t('studio.yours')}</span></h1>
        <p>{t('landing.trial.lead')}</p>
        <div className="ridge-actions">
          <AccessAction {...access} />
          <button type="button" onClick={onWatchDemo}><CirclePlay size={19} />{t('landing.hero.watchDemo')}</button>
        </div>
      </div>
      <a className="ridge-down" href="#examples" aria-label={t('landing.trial.preview')}><ArrowDown size={20} /></a>
    </div>
    <div id="examples" className="ridge-wrap" tabIndex={-1}>
      <ModelPreview industry={industry} select={select} />
    </div>
  </section>
}

export type TrialProps = {
  industry: Industry
  question: Outcome
  choice?: Choice
  reverse: boolean
  answer: (choice?: Choice) => void
  visit: (industry: Industry, question: Outcome, reveal?: boolean) => void
}

export function TrialSheet({ industry, question, choice, answer, visit, reverse }: TrialProps) {
  const { t } = useTranslation()
  const row = example(t, industry, question)
  const sheet = useRef<HTMLDivElement>(null)
  useEffect(() => {
    sheet.current?.focus({ preventScroll: true })
    sheet.current?.scrollIntoView({ block: 'center' })
  }, [industry, question])
  const next = outcomes[outcomes.indexOf(question) + 1]
  const revealed = choice !== undefined
  const same = question === 'tie'
  const answers = reverse ? [row.tuned, row.base] : [row.base, row.tuned]
  const reference = answers.indexOf(row.correct)
  const choices = same && !revealed ? [t('landing.trial.accept'), t('landing.trial.reject')] : answers
  return <div id="trial" className="trial-sheet" tabIndex={-1} ref={sheet}>
        <IndustryPicker industry={industry} select={id => visit(id, 'win')} />
        <div className="trial-main" key={`${industry}-${question}`}>
          <div className="trial-bar"><span>{t('landing.trial.synthetic')}</span><span className="trial-position">{outcomes.map(id => <i key={id} data-current={id === question} />)} 0{outcomes.indexOf(question) + 1} / 03</span></div>
          <h2 aria-live="polite">{row.question}</h2>
          <div className="trial-paper">{[...row.input.split('\n'), row.evidence].map((line, i, lines) => {
            const [role, body] = line.split('　')
            return <p key={i}><small>{role}</small><span>{revealed && i === lines.length - 1 ? <mark>{body}</mark> : body}</span></p>
          })}</div>
          <p className="trial-prompt" aria-live="polite">{revealed ? choice === 'skip' ? t('landing.trial.rule') : t(choice === reference ? 'landing.trial.yes' : 'landing.trial.no') : same ? `${row.base} · ${t('landing.trial.both')}` : t('landing.trial.pick')}</p>
          {choices.map((label, i) => revealed ?
            <div className="trial-answer" key={i} data-pass={same || i === reference}>
              <b>{i ? 'B' : 'A'}</b>{label}<small>{!same && choice === i && <Check size={14} aria-label={t('landing.trial.selected')} />}{t((i === 0) === reverse ? 'landing.trial.candidate' : 'landing.trial.base')}</small>
            </div> :
            <button className="trial-answer" key={i} type="button" onClick={() => answer(i === 0 ? 0 : 1)}><b>{i ? 'B' : 'A'}</b>{label}<i /></button>)}
          {revealed && <p className="trial-explain"><b>{t(`landing.trial.${question}`)}</b>　{row.why}</p>}
          <div className="trial-bar trial-bottom">
            <ShareTrial industry={industry} question={question} />
            <a href="#evaluation">{t('landing.trial.exit')}</a>
            {revealed ? <>
              <button type="button" onClick={() => answer()}>{t('landing.trial.again')}</button>
              {next ? <button className="ridge-pill" type="button" onClick={() => visit(industry, next)}>{t('landing.trial.next')} →</button> : <a className="ridge-pill" href="#evaluation">{t('landing.ridge.evaluation')} ↓</a>}
            </> : <button type="button" onClick={() => answer('skip')}>{t('landing.trial.skip')} ↗</button>}
          </div>
        </div>
    </div>
}
