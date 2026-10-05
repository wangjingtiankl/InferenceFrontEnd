import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AuthSplitLayout } from '@/components/AuthSplitLayout'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { Logo } from '@/components/Logo'

/**
 * 注册/登录临时关闭的维护提示 — VITE_AUTH_CLOSED=true（src/lib/constants.ts
 * AUTH_CLOSED）时由 Login/Register 整体替换表单。复用同一分屏外壳，卡片只留
 * 标题 + 说明 + 返回首页，不渲染任何会触达 /auth/* 的表单。
 */
export function AuthClosedNotice() {
  const { t } = useTranslation()
  return (
    <AuthSplitLayout>
      <BlueprintShell className="w-full max-w-sm overflow-hidden">
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface border border-enterprise-border rounded-none p-8 motion-reduce:transition-none">
            {/* logo 与标题上下堆叠 —— 九字标题在 max-w-sm 卡内与 logo 并排会被挤到把「登录」拆行 */}
            <div className="mb-6">
              <Logo className="h-8 w-auto text-enterprise-text" />
              <h1 className="mt-4 text-h3 leading-tight tracking-[-0.02em] text-enterprise-text text-balance">
                {t('auth.closedTitle')}
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-enterprise-muted">{t('auth.closedBody')}</p>
            <div className="mt-6 text-center">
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
    </AuthSplitLayout>
  )
}
