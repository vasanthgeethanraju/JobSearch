import { useState, useEffect } from 'react'

// useState that survives reloads. Storage can be unavailable (private mode), so failures fall back to in-memory.
// `override` adjusts the starting value, e.g. filters from a shared link replacing the saved ones.
export function useStoredState<T>(key: string, initial: T, override?: (stored: T) => T) {
  const [value, setValue] = useState<T>(() => {
    const stored = readStored(key, initial)
    return override ? override(stored) : stored
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // ignore — state still works for this session
    }
  }, [key, value])

  return [value, setValue] as const
}

function readStored<T>(key: string, initial: T): T {
  try {
    const stored = localStorage.getItem(key)
    if (!stored) return initial
    const parsed = JSON.parse(stored)
    // Merge objects so newly added fields get their defaults
    return typeof initial === 'object' && initial !== null && !Array.isArray(initial)
      ? { ...initial, ...parsed }
      : parsed
  } catch {
    return initial
  }
}
