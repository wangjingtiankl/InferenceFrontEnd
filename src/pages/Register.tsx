import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { AuthSplitLayout } from '@/components/AuthSplitLayout'
import { PhoneAuthForm } from '@/components/PhoneAuthForm'
import { AuthClosedNotice } from '@/components/AuthClosedNotice'
import { captureReferralCode, ensureAcquisitionEntry } from '@/lib/acquisition'
import { AUTH_CLOSED, REGISTRATION_CLOSED } from '@/lib/constants'

export function Register() {
  const { t } = useTranslation()
  const nav = useNavigate()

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
    <AuthSplitLayout title={t('auth.registerTitle')} help="form">
      <PhoneAuthForm mode="register" onDone={navigateAfterRegister} />
      <p>{t('auth.hasAccount')}{' '}<PublicLink to="/login">{t('auth.goLogin')}</PublicLink></p>
    </AuthSplitLayout>
  )
}
