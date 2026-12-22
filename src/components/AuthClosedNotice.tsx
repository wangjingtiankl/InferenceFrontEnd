import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AuthSplitLayout } from '@/components/AuthSplitLayout'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { PublicLink } from '@/components/PublicLink'
import { Logo } from '@/components/Logo'
import { ContactModal } from '@/components/ContactModal'

export function AuthClosedNotice({ scope = 'auth' }: { scope?: 'auth' | 'registration' }) {
  const { t } = useTranslation()
  const [contactOpen, setContactOpen] = useState(false)
  const registrationOnly = scope === 'registration'
  return (
    <AuthSplitLayout>
      <BlueprintShell className="w-full max-w-sm overflow-hidden">
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface border border-enterprise-border rounded-none p-8 motion-reduce:transition-none">
            <div className="mb-6">
              <Logo className="h-8 w-auto text-enterprise-text" />
              <h1 className="mt-4 text-h3 leading-tight tracking-[-0.02em] text-enterprise-text text-balance">
                {registrationOnly ? t('auth.registrationClosedTitle') : t('auth.closedTitle')}
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-enterprise-muted">
              {registrationOnly ? t('auth.registrationClosedBody') : t('auth.closedBody')}
            </p>
            <div className="mt-6 space-y-3 text-center">
              {registrationOnly ? (
                <>
                  <PublicLink
                    to="/login"
                    className="inline-flex rounded-full text-sm text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none"
                  >
                    {t('auth.goLogin')}
                  </PublicLink>
                  <button
                    type="button"
                    onClick={() => setContactOpen(true)}
                    className="block mx-auto text-sm text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
                  >
                    {t('landing.contactCta')}
                  </button>
                </>
              ) : null}
              <Link
                to="/"
                className="inline-flex rounded-full text-sm text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none"
              >
                {t('auth.closedBackHome')}
              </Link>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </AuthSplitLayout>
  )
}
