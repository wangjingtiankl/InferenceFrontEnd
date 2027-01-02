import { useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { formatApiError } from '@/lib/api'
import { explainError } from '@/lib/error-taxonomy'
import { formatJsonPretty } from '@/lib/format'
import type { DedicatedProfile, DedicatedProfileInput } from '@/types/api'

export type ProfileFormState = {
  modelKey: string
  revision: string
  gpuType: string
  engine: DedicatedProfile['engine']
  quantization: string
  kvDtype: '' | 'auto' | 'fp8'
  maxModelLen: string
  maxNumSeqs: string
  maxNumBatchedTokens: string
  cpuOffloadGb: string
  cpuOffloadParams: string
  compileCacheDir: string
  extraJson: string
  requireShelf: boolean
  verifiedSingleStreamTps: string
  verifiedTtftMs: string
  verifiedContextTokens: string
  verifiedConcurrency: string
  dedicatedTier: string
  notes: string
}

export function isLlmDedicatedEngine(engine: DedicatedProfile['engine']): boolean {
  return engine === 'vllm' || engine === 'llama_cpp'
}

export const EMPTY_PROFILE_FORM: ProfileFormState = {
  modelKey: '',
  revision: '',
  gpuType: '',
  engine: 'vllm',
  quantization: '',
  kvDtype: '',
  maxModelLen: '',
  maxNumSeqs: '',
  maxNumBatchedTokens: '',
  cpuOffloadGb: '',
  cpuOffloadParams: '',
  compileCacheDir: '',
  extraJson: '{}',
  requireShelf: true,
  verifiedSingleStreamTps: '',
  verifiedTtftMs: '',
  verifiedContextTokens: '',
  verifiedConcurrency: '',
  dedicatedTier: '',
  notes: '',
}

export function profileFormFromRow(row: DedicatedProfile): ProfileFormState {
  return {
    modelKey: row.modelKey,
    revision: row.revision ?? '',
    gpuType: row.gpuType ?? '',
    engine: row.engine,
    quantization: row.quantization ?? '',
    kvDtype: row.kvDtype ?? '',
    maxModelLen: row.maxModelLen != null ? String(row.maxModelLen) : '',
    maxNumSeqs: row.maxNumSeqs != null ? String(row.maxNumSeqs) : '',
    maxNumBatchedTokens: row.maxNumBatchedTokens != null ? String(row.maxNumBatchedTokens) : '',
    cpuOffloadGb: row.cpuOffloadGb != null ? String(row.cpuOffloadGb) : '',
    cpuOffloadParams: row.cpuOffloadParams != null ? row.cpuOffloadParams.join(', ') : '',
    compileCacheDir: row.compileCacheDir ?? '',
    extraJson: formatJsonPretty(row.extra ?? {}),
    requireShelf: row.requireShelf,
    verifiedSingleStreamTps: row.verifiedSingleStreamTps != null ? String(row.verifiedSingleStreamTps) : '',
    verifiedTtftMs: row.verifiedTtftMs != null ? String(row.verifiedTtftMs) : '',
    verifiedContextTokens: row.verifiedContextTokens != null ? String(row.verifiedContextTokens) : '',
    verifiedConcurrency: row.verifiedConcurrency != null ? String(row.verifiedConcurrency) : '',
    dedicatedTier: row.dedicatedTier ?? '',
    notes: row.notes ?? '',
  }
}

function parsePositiveInt(raw: string): number | undefined | null {
  const t = raw.trim()
  if (!t) return undefined
  const n = Number(t)
  return Number.isInteger(n) && n >= 1 ? n : null
}

function parseNumberField(raw: string, allowZero: boolean): number | undefined | null {
  const t = raw.trim()
  if (!t) return undefined
  const n = Number(t)
  if (!Number.isFinite(n)) return null
  if (allowZero ? n < 0 : n <= 0) return null
  return n
}

function parseCpuOffloadParams(raw: string): string[] | undefined | null {
  const parts = raw.split(/[,\s]+/).filter(Boolean)
  if (parts.length === 0) return undefined
  if (parts.length > 32) return null
  for (const part of parts) {
    if (part.length < 1 || part.length > 64 || !/^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/.test(part)) return null
  }
  return parts
}

function parseExtraObject(raw: string): Record<string, unknown> | null {
  const t = raw.trim()
  if (!t) return {}
  try {
    const parsed: unknown = JSON.parse(t)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null
    return parsed as Record<string, unknown>
  } catch {
    return null
  }
}

export function validateProfileForm(
  f: ProfileFormState,
  t: (key: string) => string,
): { ok: true; input: DedicatedProfileInput } | { ok: false; error: string } {
  const modelKey = f.modelKey.trim()
  if (!modelKey) return { ok: false, error: t('adminDedicatedProfiles.validation.modelKeyRequired') }

  const llmEngine = isLlmDedicatedEngine(f.engine)
  const maxModelLen = llmEngine ? parsePositiveInt(f.maxModelLen) : undefined
  const maxNumSeqs = llmEngine ? parsePositiveInt(f.maxNumSeqs) : undefined
  const maxNumBatchedTokens = llmEngine ? parsePositiveInt(f.maxNumBatchedTokens) : undefined
  const verifiedContextTokens = parsePositiveInt(f.verifiedContextTokens)
  const verifiedConcurrency = parsePositiveInt(f.verifiedConcurrency)
  if (
    maxModelLen === null ||
    maxNumSeqs === null ||
    maxNumBatchedTokens === null ||
    verifiedContextTokens === null ||
    verifiedConcurrency === null
  ) {
    return { ok: false, error: t('adminDedicatedProfiles.validation.positiveInteger') }
  }

  const vllmEngine = f.engine === 'vllm'
  const cpuOffloadGb = vllmEngine ? parseNumberField(f.cpuOffloadGb, false) : undefined
  if (cpuOffloadGb === null) {
    return { ok: false, error: t('adminDedicatedProfiles.validation.cpuOffloadGb') }
  }
  const cpuOffloadParams = vllmEngine ? parseCpuOffloadParams(f.cpuOffloadParams) : undefined
  if (cpuOffloadParams === null) {
    return { ok: false, error: t('adminDedicatedProfiles.validation.cpuOffloadParams') }
  }
  if (cpuOffloadParams !== undefined && cpuOffloadGb === undefined) {
    return { ok: false, error: t('adminDedicatedProfiles.validation.cpuOffloadParamsRequiresGb') }
  }

  const verifiedSingleStreamTps = parseNumberField(f.verifiedSingleStreamTps, false)
  if (verifiedSingleStreamTps === null) {
    return { ok: false, error: t('adminDedicatedProfiles.validation.positiveNumber') }
  }
  const verifiedTtftMs = parseNumberField(f.verifiedTtftMs, true)
  if (verifiedTtftMs === null) {
    return { ok: false, error: t('adminDedicatedProfiles.validation.nonNegativeNumber') }
  }

  const extra = parseExtraObject(f.extraJson)
  if (extra === null) {
    return { ok: false, error: t('adminDedicatedProfiles.validation.extraJson') }
  }

  const revisionRaw = f.revision.trim()
  const gpuTypeRaw = f.gpuType.trim()
  const input: DedicatedProfileInput = {
    modelKey,
    revision: !revisionRaw || revisionRaw === '*' ? null : revisionRaw,
    gpuType: !gpuTypeRaw || gpuTypeRaw === '*' ? null : gpuTypeRaw,
    engine: f.engine,
    extra,
    requireShelf: f.requireShelf,
    ...(llmEngine && f.quantization.trim() ? { quantization: f.quantization.trim() } : {}),
    ...(llmEngine && f.kvDtype ? { kvDtype: f.kvDtype } : {}),
    ...(llmEngine && maxModelLen !== undefined ? { maxModelLen } : {}),
    ...(llmEngine && maxNumSeqs !== undefined ? { maxNumSeqs } : {}),
    ...(llmEngine && maxNumBatchedTokens !== undefined ? { maxNumBatchedTokens } : {}),
    ...(vllmEngine && cpuOffloadGb !== undefined ? { cpuOffloadGb } : {}),
    ...(vllmEngine && cpuOffloadParams !== undefined ? { cpuOffloadParams } : {}),
    ...(llmEngine && f.compileCacheDir.trim() ? { compileCacheDir: f.compileCacheDir.trim() } : {}),
    ...(verifiedSingleStreamTps !== undefined ? { verifiedSingleStreamTps } : {}),
    ...(verifiedTtftMs !== undefined ? { verifiedTtftMs } : {}),
    ...(verifiedContextTokens !== undefined ? { verifiedContextTokens } : {}),
    ...(verifiedConcurrency !== undefined ? { verifiedConcurrency } : {}),
    ...(f.dedicatedTier.trim() ? { dedicatedTier: f.dedicatedTier.trim() } : {}),
    ...(f.notes.trim() ? { notes: f.notes.trim() } : {}),
  }
  return { ok: true, input }
}

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string
  hint?: string
  required?: boolean
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required ? (
          <>
            {' '}
            <span aria-hidden="true" className="text-enterprise-danger">
              *
            </span>
            <span className="sr-only">{t('common.required')}</span>
          </>
        ) : null}
      </Label>
      {children}
      {hint ? <p className="text-xs text-enterprise-muted">{hint}</p> : null}
    </div>
  )
}

export function ProfileForm({
  initial,
  submitLabel,
  submitting,
  error,
  onSubmit,
  onCancel,
}: {
  initial: ProfileFormState
  submitLabel: string
  submitting: boolean
  error: unknown
  onSubmit: (input: DedicatedProfileInput) => void
  onCancel?: () => void
}) {
  const { t } = useTranslation()
  const [f, setF] = useState<ProfileFormState>(initial)
  const [validationErr, setValidationErr] = useState<string | null>(null)
  const set = <K extends keyof ProfileFormState>(k: K, v: ProfileFormState[K]) => {
    setValidationErr(null)
    setF((s) => ({ ...s, [k]: v }))
  }

  const serverErr = error
    ? explainError(error, {
        scope: 'dedicatedProfiles',
        fallback: formatApiError(error, t('adminDedicatedProfiles.form.saveFailed')),
        t,
      }).message
    : null
  const displayErr = validationErr ?? serverErr
  const llmEngine = isLlmDedicatedEngine(f.engine)

  return (
    <form
      className="space-y-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (submitting) return
        const result = validateProfileForm(f, t)
        if (!result.ok) {
          setValidationErr(result.error)
          return
        }
        onSubmit(result.input)
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t('adminDedicatedProfiles.form.modelKey')} hint={t('adminDedicatedProfiles.form.modelKeyHint')} required>
          <Input
            value={f.modelKey}
            onChange={(e) => set('modelKey', e.target.value)}
            placeholder="qwen/qwen3.8-0.6b-instruct"
            className="font-mono text-xs"
          />
        </Field>
        <Field label={t('adminDedicatedProfiles.form.revision')} hint={t('adminDedicatedProfiles.form.wildcardHint')}>
          <Input value={f.revision} onChange={(e) => set('revision', e.target.value)} placeholder="*" className="font-mono text-xs" />
        </Field>
        <Field label={t('adminDedicatedProfiles.form.acceleratorTarget')} hint={t('adminDedicatedProfiles.form.wildcardHint')}>
          <Input value={f.gpuType} onChange={(e) => set('gpuType', e.target.value)} placeholder="*" className="font-mono text-xs" />
        </Field>
        <Field label={t('adminDedicatedProfiles.form.engine')} required>
          <Select value={f.engine} onChange={(e) => set('engine', e.target.value as ProfileFormState['engine'])}>
            <option value="vllm">vllm</option>
            <option value="llama_cpp">llama_cpp</option>
            <option value="diffusers">diffusers</option>
            <option value="speech">speech</option>
          </Select>
        </Field>
      </div>

      {llmEngine ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('adminDedicatedProfiles.form.quantization')}>
            <Input value={f.quantization} onChange={(e) => set('quantization', e.target.value)} placeholder="bf16 / fp8 / awq" className="font-mono text-xs" />
          </Field>
          <Field label={t('adminDedicatedProfiles.form.kvDtype')}>
            <Select value={f.kvDtype} onChange={(e) => set('kvDtype', e.target.value as ProfileFormState['kvDtype'])}>
              <option value="">{t('adminDedicatedProfiles.form.unsetOption')}</option>
              <option value="auto">auto</option>
              <option value="fp8">fp8</option>
            </Select>
          </Field>
          <Field label={t('adminDedicatedProfiles.form.maxModelLen')}>
            <Input type="number" min={1} value={f.maxModelLen} onChange={(e) => set('maxModelLen', e.target.value)} placeholder="32768" className="font-mono text-xs" />
          </Field>
          <Field label={t('adminDedicatedProfiles.form.maxNumSeqs')}>
            <Input type="number" min={1} value={f.maxNumSeqs} onChange={(e) => set('maxNumSeqs', e.target.value)} placeholder="32" className="font-mono text-xs" />
          </Field>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {llmEngine ? (
          <>
            <Field label={t('adminDedicatedProfiles.form.maxNumBatchedTokens')}>
              <Input type="number" min={1} value={f.maxNumBatchedTokens} onChange={(e) => set('maxNumBatchedTokens', e.target.value)} placeholder="8192" className="font-mono text-xs" />
            </Field>
            <Field label={t('adminDedicatedProfiles.form.compileCacheDir')}>
              <Input value={f.compileCacheDir} onChange={(e) => set('compileCacheDir', e.target.value)} placeholder="/opt/cache/vllm" className="font-mono text-xs" />
            </Field>
          </>
        ) : null}
        {f.engine === 'vllm' ? (
          <>
            <Field label={t('adminDedicatedProfiles.form.cpuOffloadGb')}>
              <Input type="number" step="any" value={f.cpuOffloadGb} onChange={(e) => set('cpuOffloadGb', e.target.value)} placeholder="16" className="font-mono text-xs" />
            </Field>
            <Field label={t('adminDedicatedProfiles.form.cpuOffloadParams')} hint={t('adminDedicatedProfiles.form.cpuOffloadParamsHint')}>
              <Input value={f.cpuOffloadParams} onChange={(e) => set('cpuOffloadParams', e.target.value)} placeholder="experts" className="font-mono text-xs" />
            </Field>
          </>
        ) : null}
        <Field label={t('adminDedicatedProfiles.form.dedicatedTier')}>
          <Input value={f.dedicatedTier} onChange={(e) => set('dedicatedTier', e.target.value)} placeholder="dedicated-pro" className="font-mono text-xs" />
        </Field>
        <Field label={t('adminDedicatedProfiles.form.requireShelf')} hint={t('adminDedicatedProfiles.form.requireShelfHint')}>
          <label className="flex h-[var(--control-h)] cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={f.requireShelf}
              onChange={(e) => set('requireShelf', e.target.checked)}
              className="h-4 w-4 accent-[var(--enterprise-indigo-solid)]"
            />
            <span className="text-xs text-enterprise-text">{t('adminDedicatedProfiles.form.requireShelfLabel')}</span>
          </label>
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t('adminDedicatedProfiles.form.verifiedSingleStreamTps')}>
          <Input type="number" step="any" value={f.verifiedSingleStreamTps} onChange={(e) => set('verifiedSingleStreamTps', e.target.value)} placeholder="128" className="font-mono text-xs" />
        </Field>
        <Field label={t('adminDedicatedProfiles.form.verifiedTtftMs')}>
          <Input type="number" min="0" step="any" value={f.verifiedTtftMs} onChange={(e) => set('verifiedTtftMs', e.target.value)} placeholder="185" className="font-mono text-xs" />
        </Field>
        <Field label={t('adminDedicatedProfiles.form.verifiedContextTokens')}>
          <Input type="number" min={1} value={f.verifiedContextTokens} onChange={(e) => set('verifiedContextTokens', e.target.value)} placeholder="32768" className="font-mono text-xs" />
        </Field>
        <Field label={t('adminDedicatedProfiles.form.verifiedConcurrency')}>
          <Input type="number" min={1} value={f.verifiedConcurrency} onChange={(e) => set('verifiedConcurrency', e.target.value)} placeholder="16" className="font-mono text-xs" />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('adminDedicatedProfiles.form.extra')} hint={t('adminDedicatedProfiles.form.extraHint')}>
          <Textarea value={f.extraJson} onChange={(e) => set('extraJson', e.target.value)} rows={3} className="font-mono text-xs" />
        </Field>
        <Field label={t('adminDedicatedProfiles.form.notes')}>
          <Textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} rows={3} className="text-xs" />
        </Field>
      </div>

      {displayErr ? (
        <p role="alert" className="text-xs text-enterprise-danger">
          {displayErr}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={submitting} loading={submitting}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
        ) : null}
      </div>
    </form>
  )
}
