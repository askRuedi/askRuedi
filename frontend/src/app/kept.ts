import { useState } from "react"

/**
 * State that outlasts the component under a key, for as long as the browser tab lives: a
 * list one leaves and comes back to still has its search and filters. Without a key it is
 * plain state.
 */
export function useKept<T extends object>(
  key: string | undefined,
  initial: T
): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = key ? sessionStorage.getItem(key) : null
      // What a newer version adds to the state starts as it would without a stored one.
      return stored ? { ...initial, ...JSON.parse(stored) } : initial
    } catch {
      // No storage (it is switched off, or this is not a browser): plain state.
      return initial
    }
  })
  return [
    value,
    (next) => {
      setValue(next)
      try {
        if (key) sessionStorage.setItem(key, JSON.stringify(next))
      } catch {
        // Kept for this visit only.
      }
    },
  ]
}
