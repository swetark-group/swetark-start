import { useSyncExternalStore } from 'react'

/** Upright phones, and phones held sideways. */
export const PHONE_QUERY = '(max-width: 767px), (pointer: coarse) and (max-height: 500px)'

const subscribe = (changed: () => void) => {
  const media = window.matchMedia?.(PHONE_QUERY)
  media?.addEventListener?.('change', changed)
  return () => media?.removeEventListener?.('change', changed)
}

export function usePhone() {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(PHONE_QUERY)?.matches ?? false)
}
