import { Link } from 'react-router-dom'
import type { ComponentProps } from 'react'
import { useLocation } from 'react-router-dom'
import { localizedPublicPath } from '@/lib/publicLocale'

export function PublicLink({ to, ...rest }: { to: string } & Omit<ComponentProps<typeof Link>, 'to'>) {
  const { pathname } = useLocation()
  return <Link {...rest} to={localizedPublicPath(pathname, to)} />
}
