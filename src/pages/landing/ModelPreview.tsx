import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Code2, Copy, FileText, ListChecks, ScanLine } from 'lucide-react'
import { formatJsonPretty } from '@/lib/format'
import { copyText } from '@/lib/unwrap'
import { industries, type Industry } from './trial'

const fields = { support: 'resolution', contracts: 'payment_start', erp: 'accepted_quantity', finance: 'net_expense' }

export function expectedFields(industry: Industry, target: string) {
  return formatJsonPretty({ [fields[industry]]: target, review_required: true })
}

export function IndustryPicker({ industry, select }: { industry: Industry; select: (id: Industry) => void }) {
  const { t } = useTranslation()
  return <div className="trial-industries" role="group" aria-label={t('landing.trial.picker')}>
    {industries.map(id => <button type="button" key={id} aria-pressed={industry === id} onClick={() => select(id)}>{t(`landing.trial.${id}.name`)}</button>)}
  </div>
}

function Result({ industry }: { industry: Industry }) {
  const { t } = useTranslation()
  const [code, setCode] = useState(false)
  const [copied, setCopied] = useState<boolean>()
  const target = t(`landing.trial.${industry}.target`)
  const output = expectedFields(industry, target)
  return <div className="model-result">
    <div className="model-caption"><ListChecks size={17} />{t('landing.trial.expected')}
      <button type="button" className="model-json" aria-pressed={code} onClick={() => setCode(!code)}><Code2 size={15} /> JSON</button>
    </div>
    {code ? <div className="model-code">
      <pre>{output}</pre>
      <button type="button" aria-label={t('common.copy')} onClick={async () => setCopied(await copyText(output))}>{copied ? <Check size={15} /> : <Copy size={15} />}</button>
      {copied === false && <textarea readOnly value={output} aria-label={t('landing.trial.manualOutput')} onFocus={event => event.target.select()} />}
    </div> : <div className="model-detail">
      <small>{t(`landing.trial.${industry}.field`)}</small>
      <strong>{target}</strong>
      <span><Check size={14} />{t('landing.trial.review')}</span>
    </div>}
  </div>
}

export function ModelPreview({ industry, select }: { industry: Industry; select: (id: Industry) => void }) {
  const { t } = useTranslation()
  return <div className="model-window">
    <div className="model-toolbar">
      <span><ScanLine size={19} />{t('landing.trial.preview')}</span>
      <IndustryPicker industry={industry} select={select} />
    </div>
    <div className="model-transform" key={industry} aria-live="polite">
      <div className="model-source">
        <div className="model-caption"><FileText size={16} />{t(`landing.trial.${industry}.document`)}</div>
        <p>{t(`landing.trial.${industry}.sample`)}</p>
      </div>
      <div className="model-knot" aria-hidden="true"><i /><i /><i /></div>
      <Result industry={industry} />
    </div>
    <div className="model-foot"><small>{t('landing.trial.synthetic')}</small><a href="#evaluation">{t('landing.ridge.demo')} ↓</a></div>
  </div>
}
