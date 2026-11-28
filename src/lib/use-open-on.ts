import { useState } from 'react'

export function useOpenOn(condition: boolean, onOpen: () => void): void {
  const [wasCondition, setWasCondition] = useState(false)
  if (condition !== wasCondition) {
    setWasCondition(condition)
    if (condition) onOpen()
  }
}
