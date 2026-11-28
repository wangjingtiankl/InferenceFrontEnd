import { useCallback, useEffect, useRef, useState } from 'react'

export function useAutoFollow(output: string, isStreaming: boolean) {
  const [autoFollow, setAutoFollow] = useState(true)
  const autoFollowRef = useRef(true)
  const outputRef = useRef<HTMLPreElement>(null)
  const eventsRef = useRef<HTMLPreElement>(null)

  const handleOutputScroll = useCallback(() => {
    const el = outputRef.current
    if (!el) return
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    const nearBottom = distance < 80
    setAutoFollow(nearBottom)
    autoFollowRef.current = nearBottom
  }, [])

  useEffect(() => {
    autoFollowRef.current = autoFollow
  }, [autoFollow])

  useEffect(() => {
    if (!autoFollowRef.current) return
    const el = outputRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [output, isStreaming])

  const reset = useCallback(() => {
    setAutoFollow(true)
    autoFollowRef.current = true
  }, [])

  const jumpToBottom = useCallback(() => {
    setAutoFollow(true)
    autoFollowRef.current = true
    const el = outputRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [])

  return { autoFollow, outputRef, eventsRef, handleOutputScroll, reset, jumpToBottom }
}
