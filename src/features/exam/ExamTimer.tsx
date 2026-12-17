import { useEffect, useRef, useState } from 'react'
import { Clock } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatRemaining } from './format-time'

const WARNINGS = [1, 5, 10] // tightest first

/**
 * Countdown shown while a timed exam or mock test is open. It stays fixed at the top of the screen, turns red in
 * the last five minutes, warns at 10, 5 and 1 minutes, and calls onExpire once when time runs out.
 * The server keeps the real clock; this is the person's view of it.
 */
export function ExamTimer({ expiresAt, onExpire }: { expiresAt: string | null; onExpire: () => void }) {
  const deadline = expiresAt ? new Date(expiresAt).getTime() : null
  const [now, setNow] = useState(() => Date.now())
  const expired = useRef(false)
  const warned = useRef(new Set<number>())
  const onExpireRef = useRef(onExpire)
  useEffect(() => {
    onExpireRef.current = onExpire
  })

  useEffect(() => {
    if (deadline === null) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [deadline])

  const remaining = deadline === null ? null : deadline - now

  useEffect(() => {
    if (remaining === null) return
    if (remaining <= 0) {
      if (!expired.current) {
        expired.current = true
        toast.error('Time is up. Your saved answers are being submitted.')
        onExpireRef.current()
      }
      return
    }
    const minutesLeft = remaining / 60_000
    for (const w of WARNINGS) {
      if (minutesLeft <= w && !warned.current.has(w)) {
        // Only the tightest threshold that applies is shown, so joining late does not fire all three.
        for (const x of WARNINGS) if (x >= w) warned.current.add(x)
        toast.warning(w === 1 ? 'One minute left.' : `${Math.ceil(minutesLeft)} minutes left.`)
        break
      }
    }
  }, [remaining])

  if (remaining === null) return null
  const low = remaining < 5 * 60 * 1000
  return (
    <div
      role="timer"
      aria-label="Time remaining"
      className={cn(
        'fixed top-16 right-4 z-40 flex items-center gap-2 rounded-lg border bg-card/95 px-3 py-1.5 font-mono text-lg tabular-nums shadow-md backdrop-blur',
        low && 'border-destructive text-destructive',
      )}
    >
      <Clock className="size-4" aria-hidden />
      {formatRemaining(remaining)}
    </div>
  )
}
