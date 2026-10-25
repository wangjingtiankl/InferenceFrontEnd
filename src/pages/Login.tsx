import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { AuthSplitLayout } from '@/components/AuthSplitLayout'
import { Logo } from '@/components/Logo'
import { PhoneAuthForm } from '@/components/PhoneAuthForm'
import { AuthClosedNotice } from '@/components/AuthClosedNotice'
import { AUTH_CLOSED, REGISTRATION_CLOSED } from '@/lib/constants'

export function Login() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const location = useLocation() as { state?: { from?: string } }

  function navigateAfterAuth() {
    // 未认证被 Protected 送来时带 state.from — 登录后跳回原上下文
    const candidate = (location.state as { from?: string } | null)?.from || ''
    const target = candidate.startsWith('/') && !candidate.startsWith('//') && !candidate.includes('\\') ? candidate : '/dashboard'
    nav(target, { replace: true })
  }

  // 注册/登录临时关闭（VITE_AUTH_CLOSED，构建时烘焙）— 只渲染维护提示，不挂表单。
  if (AUTH_CLOSED) return <AuthClosedNotice />

  return (
    <AuthSplitLayout>
      <BlueprintShell className="w-full max-w-sm overflow-hidden">
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface border border-enterprise-border rounded-none p-8 motion-reduce:transition-none">
            <div className="mb-6 flex items-center gap-3">
              <Logo className="h-8 w-auto shrink-0 text-enterprise-text" />
              <h1 className="text-h3 leading-tight tracking-[-0.02em] text-enterprise-text text-balance">
                {t('auth.loginTitle')}
              </h1>
            </div>

            {/* 手机验证码登录（主路径） */}
            <PhoneAuthForm mode="login" onDone={navigateAfterAuth} />

            <div className="mt-6 space-y-3 text-center">
              {REGISTRATION_CLOSED ? (
                // 注册关闭时不给「创建账户」这个出口 —— 点了只会撞上一堵墙。
                // 一行说明为什么没有这扇门，登录照常。
                <p className="text-sm text-enterprise-muted">{t('auth.registrationClosedHint')}</p>
              ) : (
                <p className="text-sm text-enterprise-muted">
                  {t('auth.noAccount')}{' '}
                  <PublicLink
                    to="/register"
                    className="underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg rounded-full motion-reduce:transition-none"
                  >
                    {t('auth.goRegister')}
                  </PublicLink>
                </p>
              )}
              <p className="text-xs text-enterprise-muted">
                <span>{t('auth.needHelp')}</span>
              </p>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    </AuthSplitLayout>
  )
}
