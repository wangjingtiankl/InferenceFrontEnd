// Shared client-project picker (gh #199 slice 1) — the optional attribution
// field on every workload create form (datasets / training / eval / reserved
// purchase). Only ACTIVE projects are offered: an archived project refuses
// new attribution server-side (409 projects.PROJECT_ARCHIVED), and the empty
// choice is "unattributed" (the backend's absent-projectId default).
import { useTranslation } from 'react-i18next'
import { useOrgQuery } from '@/lib/queries'
import { fetchProjects, projectsKeys } from '@/lib/resources/projects'
import { Label, Select } from '@/components/ui/input'

export function ProjectSelect({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string
  /** Selected project id; '' = unattributed. */
  value: string
  onChange: (projectId: string) => void
  disabled?: boolean
}) {
  const { t } = useTranslation()
  const projects = useOrgQuery(projectsKeys.list, (orgId) => fetchProjects(orgId))
  const options = (projects.data ?? []).filter((p) => p.status === 'active' || p.id === value)

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{t('projects.select.label')}</Label>
      <Select
        id={id}
        value={value}
        disabled={disabled || projects.isLoading}
        onChange={(e) => onChange(e.target.value)}
        className="focus-visible:ring-enterprise-indigo"
      >
        <option value="">{t('projects.select.none')}</option>
        {options.map((p) => (
          <option key={p.id} value={p.id}>
            {p.clientLabel ? `${p.clientLabel} · ${p.name}` : p.name}
          </option>
        ))}
      </Select>
      <p className="text-[12px] leading-4 text-enterprise-muted">{t('projects.select.hint')}</p>
    </div>
  )
}
