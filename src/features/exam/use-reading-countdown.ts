import { useEffect, useState } from 'react'

const MAX_AGE_MS = 60 * 60 * 1000

/** Remembers when this exam's instructions were first opened, so reloading the page does not restart the wait. */
function openedAt(key: string): number {
  const now = Date.now()
  try {
    const saved = Number(window.localStorage.getItem(key))
    if (saved > 0 && now - saved < MAX_AGE_MS && saved <= now) return saved
    window.localStorage.setItem(key, String(now))
  } catch {
    // storage unavailable: the wait starts now for this visit
  }
  return now
}

export function clearReadingStart(key: string) {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // nothing to clear
  }
}

/** Milliseconds left of the reading time; 0 when the Start button may be used. */
export function useReadingCountdown(key: string, seconds: number) {
  const [deadline] = useState(() => openedAt(key) + seconds * 1000)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (Date.now() >= deadline) return
    const t = setInterval(() => {
      setNow(Date.now())
    }, 500)
    return () => clearInterval(t)
  }, [deadline])
  return Math.max(0, deadline - now)
}
