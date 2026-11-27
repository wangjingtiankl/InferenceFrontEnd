import { useEffect, useRef, useState } from 'react'
import { getStoredApiKey, setStoredApiKey } from '@/lib/utils'
import { MOCK_DEMO_KEY } from './shared'

export function useApiKeyField(activeOrgId: string | null) {
  const [apiKey, setApiKey] = useState(() =>
    activeOrgId ? (getStoredApiKey(activeOrgId) ?? MOCK_DEMO_KEY) : '',
  )
  const [showKey, setShowKey] = useState(false)
  const [saved, setSaved] = useState(false)
  const apiKeyRef = useRef<HTMLInputElement>(null)
  const savedTimeoutRef = useRef<number | null>(null)

  // gh #78: never assert the platform's key prefix — the prefix is the backend's
  // configuration (prod mints `sk_`), and an `sk-` gate here rejected every real
  // key the console had just handed over. The floor is what still matters: the
  // rows show an 8-char public prefix, and a pasted prefix must not pass as a key.
  const isValidSk = /^[A-Za-z0-9_-]{16,}$/.test(apiKey.trim())
  const storedKey = activeOrgId ? getStoredApiKey(activeOrgId) : null

  // cleanup timers on unmount — key-remount on org switch must not leak the
  // saved-pill timeout into the next tenant context.
  useEffect(() => {
    return () => {
      if (savedTimeoutRef.current !== null) window.clearTimeout(savedTimeoutRef.current)
    }
  }, [])

  function handleSave() {
    if (activeOrgId && isValidSk) {
      setStoredApiKey(activeOrgId, apiKey.trim())
      setSaved(true)
      if (savedTimeoutRef.current !== null) window.clearTimeout(savedTimeoutRef.current)
      savedTimeoutRef.current = window.setTimeout(() => setSaved(false), 2000)
    }
  }

  function restoreDemoKey() {
    setApiKey(MOCK_DEMO_KEY)
    if (activeOrgId) setStoredApiKey(activeOrgId, MOCK_DEMO_KEY)
  }

  return {
    apiKey,
    setApiKey,
    showKey,
    setShowKey,
    saved,
    isValidSk,
    storedKey,
    apiKeyRef,
    save: handleSave,
    restoreDemoKey,
  }
}

export type ApiKeyField = ReturnType<typeof useApiKeyField>
