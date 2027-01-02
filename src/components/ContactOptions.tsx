import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Copy, Mail, MessageCircle } from 'lucide-react'
import { IconButton } from '@/components/ui/icon-button'
import { Input } from '@/components/ui/input'
import { copyText } from '@/lib/unwrap'
import type { ContactInquiry, DeliveryTrack } from '@/pages/landing/content'

const TRACK_OPTIONS: ReadonlyArray<DeliveryTrack> = [
  'undecided',
  'cloudDedicated',
  'managedHandover',
  'selfServe',
  'privateLicense',
]

const INDUSTRY_KEYS = ['isv', 'finance', 'legal', 'medical', 'ecommerce'] as const
type IndustryKey = (typeof INDUSTRY_KEYS)[number]

export function ContactOptions({
  compact = false,
  sharp = false,
  inquiry = null,
}: {
  compact?: boolean
  sharp?: boolean
  inquiry?: ContactInquiry | null
}) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState<'wechat' | 'email' | 'inquiry' | null>(null)
  const [selectedTrack, setSelectedTrack] = useState<DeliveryTrack | null>(null)
  const [industry, setIndustry] = useState<IndustryKey | ''>('')
  const [orgContact, setOrgContact] = useState('')
  const [task, setTask] = useState(inquiry?.task ?? '')
  const track: DeliveryTrack = selectedTrack ?? inquiry?.track ?? 'undecided'

  const wechatId = String(t('landing.contact.wechatId'))
  const email = String(t('landing.contact.email'))
  const qrSrc = String(import.meta.env.VITE_CONTACT_WECHAT_QR ?? '').trim()

  const workloadPart =
    inquiry?.modelSizeB != null &&
    inquiry.contextTokens != null &&
    inquiry.peakConcurrency != null &&
    inquiry.tier != null
      ? String(
          t('landing.contact.inquirySummary', {
            size: inquiry.modelSizeB,
            context: `${inquiry.contextTokens / 1024}K`,
            concurrency: inquiry.peakConcurrency,
            term: String(t(`landing.pricing.tier.${inquiry.tier}`)),
          }),
        )
      : null

  const summaryParts = [
    ...(task.trim() ? [task.trim()] : []),
    ...(inquiry?.budgetSummary ? [inquiry.budgetSummary] : []),
    `${String(t('landing.contact.brief.trackLabel'))}：${String(t(`landing.contact.tracks.${track}`))}`,
    ...(industry
      ? [`${String(t('landing.contact.brief.industryLabel'))}：${String(t(`landing.contact.industries.${industry}`))}`]
      : []),
    ...(workloadPart ? [workloadPart] : []),
    ...(orgContact.trim()
      ? [`${String(t('landing.contact.brief.contactLabel'))}：${orgContact.trim()}`]
      : []),
  ]
  const composedSummary = summaryParts.join(' | ')
  const mailSubject =
    inquiry?.modelSizeB != null
      ? String(t('landing.contact.inquiryMailSubject', { size: inquiry.modelSizeB }))
      : String(t('landing.contact.brief.mailSubject', { track: String(t(`landing.contact.tracks.${track}`)) }))
  const mailHref = `mailto:${email}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(composedSummary)}`

  const copyWechat = async () => {
    if (await copyText(wechatId)) {
      setCopied('wechat')
      window.setTimeout(() => setCopied(null), 2000)
    }
  }

  const copyEmail = async () => {
    if (await copyText(email)) {
      setCopied('email')
      window.setTimeout(() => setCopied(null), 2000)
    }
  }

  const copyInquiry = async () => {
    if (await copyText(composedSummary)) {
      setCopied('inquiry')
      window.setTimeout(() => setCopied(null), 2000)
    }
  }

  return (
    <div className="space-y-4">
      {!compact ? (
        <div className="space-y-3 border border-enterprise-border bg-enterprise-surface p-3.5">
          <label className="block text-sm font-medium text-enterprise-text">{t('studio.task')}
            <textarea rows={inquiry?.task ? 6 : 2} maxLength={400} value={task} onChange={e => setTask(e.target.value)} className="mt-2 w-full rounded-control border border-enterprise-border bg-enterprise-bg p-3 text-sm" />
          </label>
          <div className="flex flex-wrap gap-2">
            {(['classify', 'extract', 'rules'] as const).map(key => {
              const label = t(`studio.${key}`)
              return <button key={key} type="button" className="rounded-control border border-enterprise-border px-2 py-1 text-xs hover:bg-enterprise-raised" disabled={task.includes(label) || task.length + label.length + 1 > 400} onClick={() => setTask(task ? `${task} ${label}` : label)}>{label}</button>
            })}
          </div>
          <p className="text-xs text-enterprise-muted">{t('studio.taskHint')}</p>
          {inquiry?.budgetSummary ? (
            <div>
              <p className="font-sans text-xs font-medium text-enterprise-subtle">{t('landing.contact.budgetLabel')}</p>
              <p className="mt-1.5 select-all whitespace-pre-line border-l-2 border-l-enterprise-indigo/70 bg-enterprise-bg/70 py-1.5 pl-2.5 pr-2 font-mono text-[11px] leading-5 text-enterprise-text">{inquiry.budgetSummary}</p>
            </div>
          ) : null}
          <div>
            <p className="font-sans text-xs font-medium text-enterprise-subtle">
              {t('landing.contact.brief.trackLabel')}
            </p>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {TRACK_OPTIONS.map((option) => {
                const active = track === option
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedTrack(option)}
                    className={`min-h-[42px] border px-2.5 py-2 text-left font-sans text-xs font-medium transition-all duration-fast active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:min-h-0 ${
                      active
                        ? 'border-enterprise-indigo bg-enterprise-indigo/10 text-enterprise-indigo'
                        : 'border-enterprise-border bg-enterprise-bg text-enterprise-muted hover:text-enterprise-text'
                    }`}
                  >
                    {t(`landing.contact.tracks.${option}`)}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <p className="font-sans text-xs font-medium text-enterprise-subtle">
              {t('landing.contact.brief.industryLabel')}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {INDUSTRY_KEYS.map((key) => {
                const active = industry === key
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setIndustry(active ? '' : key)}
                    className={`min-h-[36px] border px-2.5 py-1.5 font-sans text-xs transition-all duration-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:min-h-0 sm:px-2 sm:py-1 sm:text-[11px] ${
                      active
                        ? 'border-enterprise-indigo bg-enterprise-indigo/10 font-medium text-enterprise-indigo'
                        : 'border-enterprise-border bg-enterprise-bg text-enterprise-muted hover:text-enterprise-text'
                    }`}
                  >
                    {t(`landing.contact.industries.${key}`)}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label htmlFor="contact-org-input" className="block font-sans text-xs font-medium text-enterprise-subtle">
              {t('landing.contact.brief.contactLabel')}
            </label>
            <Input
              id="contact-org-input"
              value={orgContact}
              onChange={(event) => setOrgContact(event.target.value)}
              placeholder={String(t('landing.contact.brief.contactPlaceholder'))}
              className="mt-1 h-11 rounded-none sm:h-9 sm:text-xs"
            />
          </div>

          <div className="border-t border-enterprise-border pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-sans text-xs font-medium text-enterprise-subtle">
                {t('landing.contact.inquiryLabel')}
              </p>
              <button
                type="button"
                onClick={copyInquiry}
                className="inline-flex min-h-8 items-center gap-1 border border-enterprise-border bg-enterprise-bg px-2 py-1 font-sans text-xs font-medium text-enterprise-indigo transition-colors duration-fast hover:border-enterprise-indigo/60 hover:text-enterprise-text active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {copied === 'inquiry' ? (
                  <Check className="h-3.5 w-3.5 text-enterprise-success" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copied === 'inquiry' ? t('landing.contact.copiedInquiry') : t('landing.contact.copyInquiry')}
              </button>
            </div>
            <p className="mt-2 select-all border-l-2 border-l-enterprise-indigo/70 bg-enterprise-bg/70 py-1.5 pl-2.5 pr-2 font-mono text-[11px] leading-5 text-enterprise-text">
              {composedSummary}
            </p>
          </div>
        </div>
      ) : workloadPart ? (
        <div className="border border-enterprise-border bg-enterprise-surface p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-sans text-xs font-medium text-enterprise-subtle">{t('landing.contact.inquiryLabel')}</p>
            <button
              type="button"
              onClick={copyInquiry}
              className="inline-flex items-center gap-1 font-sans text-xs font-medium text-enterprise-indigo hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {copied === 'inquiry' ? t('landing.contact.copiedInquiry') : t('landing.contact.copyInquiry')}
            </button>
          </div>
          <p className="mt-1.5 select-all font-mono text-xs leading-5 text-enterprise-text">{workloadPart}</p>
        </div>
      ) : null}

      <div className={qrSrc ? (compact ? 'grid gap-4 sm:grid-cols-[96px_minmax(0,1fr)]' : 'grid gap-5 sm:grid-cols-[120px_minmax(0,1fr)]') : undefined}>
        {qrSrc ? (
          <img
            src={qrSrc}
            alt={String(t('landing.contact.qrAlt'))}
            width={120}
            height={120}
            className={compact ? 'h-24 w-24 border border-enterprise-border p-1' : 'h-[120px] w-[120px] border border-enterprise-border p-1'}
          />
        ) : null}
        <div className="min-w-0 space-y-3.5">
          <div className="flex items-start gap-3">
            <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-sans text-xs text-enterprise-subtle">{t('landing.contact.wechatLabel')}</p>
              <p className="mt-0.5 select-all font-mono text-base font-semibold tracking-wide text-enterprise-text sm:text-lg">{wechatId}</p>
            </div>
            <IconButton
              type="button"
              sharp={sharp}
              onClick={copyWechat}
              aria-label={String(t('landing.contact.copy'))}
              className={`border transition-colors duration-fast focus-visible:ring-enterprise-indigo ${
                copied === 'wechat'
                  ? 'border-enterprise-success/55 bg-enterprise-success/10 text-enterprise-success'
                  : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'
              }`}
            >
              {copied === 'wechat' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            </IconButton>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-sans text-xs text-enterprise-subtle">{t('landing.contact.emailLabel')}</p>
              <a
                href={mailHref}
                className="mt-0.5 block break-all font-mono text-sm font-semibold text-enterprise-text underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:text-base"
              >
                {email}
              </a>
            </div>
            <IconButton
              type="button"
              sharp={sharp}
              onClick={copyEmail}
              aria-label={String(t('landing.contact.copyEmail'))}
              className={`border transition-colors duration-fast focus-visible:ring-enterprise-indigo ${
                copied === 'email'
                  ? 'border-enterprise-success/55 bg-enterprise-success/10 text-enterprise-success'
                  : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'
              }`}
            >
              {copied === 'email' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            </IconButton>
          </div>
          <p className="font-sans text-xs leading-5 text-enterprise-subtle" role="status">
            {copied === 'wechat'
              ? t('landing.contact.copied')
              : copied === 'email'
                ? t('landing.contact.copiedEmail')
                : copied === 'inquiry'
                  ? t('landing.contact.copiedInquiry')
                  : t('landing.contact.placeholderNote')}
          </p>
        </div>
      </div>
    </div>
  )
}
