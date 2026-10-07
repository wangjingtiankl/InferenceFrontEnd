import { Link } from 'react-router-dom'
import type { ComponentProps } from 'react'
import { useLocation } from 'react-router-dom'
import { localizedPublicPath } from '@/lib/publicLocale'

/**
 * 公开页内 <Link>：当前处于 /en/* 时自动把公开目标映射到英文变体
 * （/login → /en/login，见 localizedPublicPath），控制台目标原样透传。
 * 仅用于公开页（Landing/Login/Register/legal）— 控制台内继续用 Link。
 */
export function PublicLink({ to, ...rest }: { to: string } & Omit<ComponentProps<typeof Link>, 'to'>) {
  const { pathname } = useLocation()
  return <Link {...rest} to={localizedPublicPath(pathname, to)} />
}
