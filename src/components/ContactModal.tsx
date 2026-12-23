import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { IconButton } from '@/components/ui/icon-button'
import { Modal } from '@/components/ui/modal'
import { ContactOptions } from '@/components/ContactOptions'
import type { ContactInquiry } from '@/pages/landing/content'

export function ContactModal({
  open,
  onClose,
  inquiry = null,
}: {
  open: boolean
  onClose: () => void
  inquiry?: ContactInquiry | null
}) {
  const { t } = useTranslation()
  const closeRef = useRef<HTMLButtonElement>(null)

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="contact-modal-title"
      initialFocusRef={closeRef}
      overlayClassName="motion-reduce:transition-none"
      backdropClassName="ldg-modal-backdrop bg-black/70"
      className="ldg-modal-panel w-full max-w-lg border border-enterprise-border bg-enterprise-bg"
    >
      <div className="flex h-11 items-center justify-between gap-2 border-b border-enterprise-border px-4">
        <h2 id="contact-modal-title" className="truncate font-sans text-sm font-semibold text-enterprise-text">
          {t('landing.contact.title')}
        </h2>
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
      <div className="p-6">
        <ContactOptions key={inquiry?.track ?? 'default'} sharp inquiry={inquiry} />
        <p className="mt-5 border-t border-enterprise-border pt-4 text-sm leading-6 text-enterprise-muted">{t('landing.contact.guidance')}</p>
      </div>
    </Modal>
  )
}
