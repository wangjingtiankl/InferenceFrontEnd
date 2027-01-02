import { useTranslation } from 'react-i18next'
import { AuthSplitLayout } from '@/components/AuthSplitLayout'
import { PublicLink } from '@/components/PublicLink'

export function AuthClosedNotice({ scope = 'auth' }: { scope?: 'auth' | 'registration' }) {
  const { t } = useTranslation()
  const registrationOnly = scope === 'registration'
  return (
    <AuthSplitLayout
      title={registrationOnly ? t('auth.registrationClosedTitle') : t('auth.closedTitle')}
      help={registrationOnly ? 'registration' : undefined}
    >
      <p>{registrationOnly ? t('auth.registrationClosedBody') : t('auth.closedBody')}</p>
      <div className="auth-return">
        {registrationOnly && <PublicLink to="/login" className="public-primary">{t('auth.goLogin')}</PublicLink>}
        <PublicLink to="/">{t('auth.closedBackHome')}</PublicLink>
      </div>
    </AuthSplitLayout>
  )
}
