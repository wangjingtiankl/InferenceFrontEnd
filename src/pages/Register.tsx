import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { AuthSplitLayout } from '@/components/AuthSplitLayout'
import { Logo } from '@/components/Logo'
import { PhoneAuthForm } from '@/components/PhoneAuthForm'
import { AuthClosedNotice } from '@/components/AuthClosedNotice'
import { ContactModal } from '@/components/ContactModal'
import { captureReferralCode, ensureAcquisitionEntry } from '@/lib/acquisition'
import { AUTH_CLOSED, REGISTRATION_CLOSED } from '@/lib/constants'

export function Register() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const [contactOpen, setContactOpen] = useState(false)

  useEffect(() => {
    if (AUTH_CLOSED || REGISTRATION_CLOSED) return
    ensureAcquisitionEntry()
    captureReferralCode(window.location.search)
  }, [])

  function navigateAfterRegister() {
    nav('/dashboard', { replace: true })
  }

  if (AUTH_CLOSED) return <AuthClosedNotice />

  if (REGISTRATION_CLOSED) return <AuthClosedNotice scope="registration" />

  return (
    <AuthSplitLayout>
      <BlueprintShell className="w-full max-w-sm overflow-hidden">
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface border border-enterprise-border rounded-none p-8 motion-reduce:transition-none">
            <div className="mb-6 flex items-center gap-3">
              <Logo className="h-8 w-auto shrink-0 text-enterprise-text" />
              <h1 className="text-h3 leading-tight tracking-[-0.02em] text-enterprise-text text-balance">
                {t('auth.registerTitle')}
              </h1>
            </div>

            <PhoneAuthForm mode="register" onDone={navigateAfterRegister} />

            <div className="mt-6 space-y-3 text-center">
              <p className="text-sm text-enterprise-muted">
                {t('auth.hasAccount')}{' '}
                <PublicLink
                  to="/login"
                  className="underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg rounded-full motion-reduce:transition-none"
                >
                  {t('auth.goLogin')}
                </PublicLink>
              </p>
              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="text-sm text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
              >
                {t('auth.needHelp')}
              </button>
              <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
                <PublicLink
                  to="/calculator"
                  className="text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
                >
                  {t('landing.nav.pricing')}
                </PublicLink>
                <PublicLink
                  to="/docs"
                  className="text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg"
                >
                  {t('landing.nav.docs')}
                </PublicLink>
              </p>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </AuthSplitLayout>
  )
}
