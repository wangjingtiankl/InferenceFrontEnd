import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { AuthSplitLayout } from '@/components/AuthSplitLayout'
import { PhoneAuthForm } from '@/components/PhoneAuthForm'
import { AuthClosedNotice } from '@/components/AuthClosedNotice'
import { AUTH_CLOSED, REGISTRATION_CLOSED } from '@/lib/constants'
import { toConsolePath } from '@/lib/consolePath'
import { enRedirectTarget, isEnPublicPath } from '@/lib/publicLocale'

export function Login() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const location = useLocation() as { state?: { from?: string } }

  function navigateAfterAuth() {
    const candidate = (location.state as { from?: string } | null)?.from || ''
    const safeCandidate = toConsolePath(candidate)
    let target = '/dashboard'
    if (safeCandidate !== null) {
      const candidatePathname = safeCandidate.split(/[?#]/, 1)[0] ?? '/'
      if (!isEnPublicPath(candidatePathname) || enRedirectTarget(candidatePathname) !== null)
        target = safeCandidate
    }
    nav(target, { replace: true })
  }

  if (AUTH_CLOSED) return <AuthClosedNotice />

  return (
    <AuthSplitLayout title={t('auth.loginTitle')} help="form">
      <PhoneAuthForm mode="login" onDone={navigateAfterAuth} />
      <p>
        {REGISTRATION_CLOSED ? t('auth.registrationClosedHint') : (
          <>{t('auth.noAccount')}{' '}<PublicLink to="/register">{t('auth.goRegister')}</PublicLink></>
        )}
      </p>
    </AuthSplitLayout>
  )
}
