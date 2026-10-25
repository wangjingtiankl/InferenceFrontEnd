import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { AuthSplitLayout } from '@/components/AuthSplitLayout'
import { Logo } from '@/components/Logo'
import { PhoneAuthForm } from '@/components/PhoneAuthForm'
import { AuthClosedNotice } from '@/components/AuthClosedNotice'
import { captureReferralCode, ensureAcquisitionEntry } from '@/lib/acquisition'
import { AUTH_CLOSED, REGISTRATION_CLOSED } from '@/lib/constants'

export function Register() {
  const { t } = useTranslation()
  const nav = useNavigate()

  // 直接进 /register（没走落地页 CTA）也要完成归因：没有已记录的入口就按 wire
  // 默认值 unknown 记一条；邀请链接直达 /register?ref= 的码也在此收下，新组织
  // 落成后由 ReferralBind 绑定一次（ADR-0042）。注册关闭时不记 —— 没有转化可言。
  useEffect(() => {
    if (AUTH_CLOSED || REGISTRATION_CLOSED) return
    ensureAcquisitionEntry()
    captureReferralCode(window.location.search)
  }, [])

  // 注册成功后默认进控制台
  function navigateAfterRegister() {
    nav('/dashboard', { replace: true })
  }

  // 注册/登录临时关闭（VITE_AUTH_CLOSED，构建时烘焙）— 只渲染维护提示，不挂表单。
  if (AUTH_CLOSED) return <AuthClosedNotice />

  // 只关注册关闭（VITE_REGISTRATION_CLOSED）— 登录仍然可用，所以提示里给一条去登录的路。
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

            {/* 手机验证码注册（主路径，昵称可选） */}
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
