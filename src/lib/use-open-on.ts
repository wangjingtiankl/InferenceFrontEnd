import { useState } from 'react'

/**
 * Open a panel when a condition turns true.
 *
 * The condition is a fact about the world (the list came back empty, the
 * fetch failed), not a user action, so it belongs in the render: React's
 * "adjust state when a source changes" idiom opens the panel in the same
 * commit instead of a render behind, and without the extra effect pass.
 *
 * `onOpen` fires on the turn, not on every render the condition stays true,
 * so a panel the user closed stays closed until the condition turns again.
 */
export function useOpenOn(condition: boolean, onOpen: () => void): void {
  const [wasCondition, setWasCondition] = useState(false)
  if (condition !== wasCondition) {
    setWasCondition(condition)
    if (condition) onOpen()
  }
}
