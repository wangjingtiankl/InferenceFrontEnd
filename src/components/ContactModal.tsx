import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { IconButton } from '@/components/ui/icon-button'
import { Modal } from '@/components/ui/modal'
import { ContactOptions } from '@/components/ContactOptions'
import { PublicLink } from '@/components/PublicLink'
import type { ContactInquiry } from '@/pages/landing/content'

export function ContactModal({
  open,
  onClose,
  inquiry = null,
  planPath,
}: {
  open: boolean
  onClose: () => void
  inquiry?: ContactInquiry | null
  planPath?: string
}) {
  const { t } = useTranslation()
  const closeRef = useRef<HTMLButtonElement>(null)

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="contact-modal-title"
      initialFocusRef={closeRef}
      overlayClassName="items-end p-0 sm:items-center sm:p-4 motion-reduce:transition-none"
      backdropClassName="ldg-modal-backdrop bg-black/70"
      className="ldg-modal-panel ldg-m-sheet flex max-h-[92dvh] w-full max-w-lg flex-col border-x-0 border-b-0 border-t-2 border-t-enterprise-indigo bg-enterprise-bg sm:max-h-[88dvh] sm:border sm:border-enterprise-border"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-enterprise-border px-4 sm:h-11">
        <div className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 bg-enterprise-success ldg-breathe" />
          <h2 id="contact-modal-title" className="truncate font-sans text-sm font-semibold text-enterprise-text">
            {t('landing.contact.title')}
          </h2>
        </div>
        <IconButton
          ref={closeRef}
          type="button"
          sharp
          onClick={onClose}
          aria-label={t('common.close')}
          className="text-enterprise-muted hover:text-enterprise-text focus-visible:ring-enterprise-indigo"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </div>
      <div className="ldg-m-safe-sheet-pad overflow-y-auto p-4 sm:p-6">
        <ContactOptions key={`${inquiry?.intent ?? ''}|${inquiry?.track ?? ''}|${inquiry?.task ?? ''}|${inquiry?.budgetSummary ?? ''}|${inquiry?.modelSizeB ?? ''}`} sharp inquiry={inquiry} />
        {planPath && <PublicLink to={planPath} onClick={onClose} className="mt-4 inline-flex py-2 text-sm font-medium text-enterprise-indigo underline underline-offset-4">{t('landing.site.optional')} →</PublicLink>}
        <p className="mt-5 border-t border-enterprise-border pt-4 text-sm leading-6 text-enterprise-muted">{t('landing.contact.guidance')}</p>
      </div>
    </Modal>
  )
}
