import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy, Download } from 'lucide-react'
import { copyText } from '@/lib/unwrap'
import type { ContactInquiry } from './content'
import { downloadText, industries, type Industry } from './trial'

const tasks = [...industries, 'live', 'fixed'] as const
const advice = { clean: 'ready', mixed: 'align', none: 'collect' } as const

export function TrialPlan({ industry, onOpenContact }: { industry: Industry; onOpenContact: (inquiry: ContactInquiry) => void }) {
  const { t } = useTranslation()
  const [task, setTask] = useState<typeof tasks[number]>(industry)
  const [data, setData] = useState<keyof typeof advice>('clean')
  const [copied, setCopied] = useState<boolean>()
  const recommendation = task === 'live' ? 'lookup' : task === 'fixed' ? 'ruleFirst' : advice[data]
  const taskTitle = (id: typeof task) => t(`landing.trial.${id === 'live' || id === 'fixed' ? id : `${id}.task`}`)
  const title = t(`landing.trial.${recommendation}`)
  const text = t(`landing.trial.${recommendation}Text`)
  const risk = t(`landing.trial.${task === 'live' || task === 'fixed' ? `${task}Risk` : `${task}.risk`}`)
  const brief = [taskTitle(task), t(`landing.trial.${data}`), title, text, `${t('landing.trial.risk')} · ${risk}`].join('\n')
  return <section id="plan" className="ridge-section trial-plan">
    <div className="ridge-wrap">
      <div>
        <small className="ridge-label">{t('landing.ridge.plan')}</small>
        <h2>{t('landing.trial.plan')}</h2><p>{t('landing.trial.local')}</p>
        <label>{t('landing.trial.task')}
          <select value={task} onChange={e => { setTask(e.target.value as typeof task); setCopied(undefined) }}>
            {tasks.map(id => <option key={id} value={id}>{taskTitle(id)}</option>)}
          </select>
        </label>
        <label>{t('landing.trial.dataset')}
          <select value={data} onChange={e => { setData(e.target.value as typeof data); setCopied(undefined) }}>
            {Object.keys(advice).map(id => <option key={id} value={id}>{t(`landing.trial.${id}`)}</option>)}
          </select>
        </label>
      </div>
      <div className="trial-brief">
        <small>{t('landing.trial.brief')}</small>
        <div aria-live="polite"><h3>{title}</h3><p>{text}</p><strong>{t('landing.trial.risk')}</strong><p>{risk}</p></div>
        <div className="trial-tools">
          <button type="button" onClick={() => downloadText(`${task}-brief`, brief)}><Download size={16} />{t('landing.trial.save')}</button>
          <button type="button" onClick={async () => setCopied(await copyText(brief))}><Copy size={15} />{t(copied ? 'common.copied' : 'common.copy')}</button>
        </div>
        {copied === false && <textarea readOnly aria-label={t('landing.trial.brief')} value={brief} onFocus={e => e.target.select()} />}
        <button type="button" className="ridge-pill" onClick={() => onOpenContact({ task: brief, intent: 'trial' })}>{t('landing.trial.contact')} →</button>
        <small>{t('landing.trial.send')}</small>
      </div>
    </div>
  </section>
}
