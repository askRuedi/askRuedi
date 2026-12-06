import { useSyncExternalStore } from "react"

// Which workspace the admin's People and Software Systems lists show. Kept outside React
// because the data provider needs it too, and remembered across visits.
const STORAGE_KEY = "ruedi.admin.workspace"

let current: string | null = localStorage.getItem(STORAGE_KEY)
const listeners = new Set<() => void>()

export const selectedWorkspace = {
  get: () => current,
  set(key: string | null) {
    if (key === current) return
    current = key
    if (key === null) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, key)
    listeners.forEach((listener) => listener())
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}

export function useSelectedWorkspace(): string | null {
  return useSyncExternalStore(
    selectedWorkspace.subscribe,
    selectedWorkspace.get
  )
}
