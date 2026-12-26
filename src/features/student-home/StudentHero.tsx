import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Flame, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BRAND_TAGLINE } from '@/lib/brand'
import type { JourneyStep } from './journey'

const greeting = (hour: number) =>
  hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

/** A ring that fills to the share of journey steps done. */
function Ring({ done, total }: { done: number; total: number }) {
  const [share, setShare] = useState(0)
  useEffect(() => {
    const t = window.setTimeout(() => setShare(total ? done / total : 0), 150)
    return () => window.clearTimeout(t)
  }, [done, total])
  const length = 2 * Math.PI * 52
  return (
    <div
      role="img"
      aria-label={`${done} of ${total} journey steps done`}
      className="relative grid size-36 shrink-0 place-items-center"
    >
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="11" className="stroke-white/20" />
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - share)}
          className="stroke-amber-300 transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      <span className="absolute text-center" aria-hidden>
        <span className="block text-3xl font-bold tabular-nums">
          {done}/{total}
        </span>
        <span className="block text-xs text-white/80">steps done</span>
      </span>
    </div>
  )
}

export function StudentHero({
  firstName,
  steps,
  next,
  streakDays,
}: {
  firstName: string
  steps: JourneyStep[]
  next: JourneyStep | undefined
  streakDays: number | null
}) {
  const [hello] = useState(() => greeting(new Date().getHours()))
  return (
    <section
      aria-labelledby="welcome-title"
      className="relative mb-6 overflow-hidden rounded-3xl bg-linear-to-br from-teal-700 via-sky-800 to-indigo-800 p-6 text-white shadow-xl shadow-sky-900/20 sm:p-8"
    >
      <div
        aria-hidden
        className="fx-float pointer-events-none absolute -top-24 -right-10 size-72 rounded-full bg-amber-300/30 blur-3xl"
      />
      <div
        aria-hidden
        className="fx-float pointer-events-none absolute -bottom-28 left-1/4 size-80 rounded-full bg-fuchsia-400/25 blur-3xl [animation-delay:-3s]"
      />
      <div className="relative flex flex-wrap items-center justify-between gap-6">
        <div className="min-w-0 flex-1 basis-72">
          <p className="flex items-center gap-2 text-sm font-medium text-amber-200">
            <Sparkles className="size-4" aria-hidden /> {hello}
          </p>
          <h1 id="welcome-title" className="mt-1 text-3xl font-bold text-balance sm:text-4xl">
            Welcome, {firstName}
          </h1>
          <p className="mt-2 text-sm text-white/80 italic">{BRAND_TAGLINE}.</p>
          {streakDays !== null && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-sm">
              <Flame className="size-4 text-amber-300" aria-hidden />
              {streakDays > 0
                ? `${streakDays} day learning streak`
                : 'Take a mock test to start a learning streak'}
            </p>
          )}
          {next && (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button
                asChild
                size="lg"
                className="group bg-amber-300 bg-none font-semibold text-slate-900 hover:bg-amber-200 hover:brightness-100"
              >
                <Link to={next.to}>
                  Next: {next.title}
                  <ArrowRight aria-hidden className="transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
              <span className="text-sm text-white/80">{next.status}</span>
            </div>
          )}
        </div>
        {steps.length > 0 && <Ring done={steps.filter((s) => s.done).length} total={steps.length} />}
      </div>
    </section>
  )
}
