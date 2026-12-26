import { useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  Award,
  BadgeCheck,
  BookOpen,
  Check,
  ClipboardCheck,
  Compass,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { JourneyStep, StepKey } from './journey'

const LOOK: Record<StepKey, { icon: LucideIcon; tile: string; icon_bg: string }> = {
  profile: { icon: UserRound, tile: 'border-sky-200 bg-sky-50', icon_bg: 'bg-sky-600' },
  discover: { icon: Compass, tile: 'border-violet-200 bg-violet-50', icon_bg: 'bg-violet-600' },
  passport: { icon: BadgeCheck, tile: 'border-teal-200 bg-teal-50', icon_bg: 'bg-teal-600' },
  course: { icon: BookOpen, tile: 'border-amber-200 bg-amber-50', icon_bg: 'bg-amber-600' },
  practise: { icon: ClipboardCheck, tile: 'border-rose-200 bg-rose-50', icon_bg: 'bg-rose-600' },
  certificate: { icon: Award, tile: 'border-emerald-200 bg-emerald-50', icon_bg: 'bg-emerald-600' },
}

/** The steps from joining to certificate. Choosing a step shows where the person stands and takes them there. */
export function Journey({ steps, next }: { steps: JourneyStep[]; next: JourneyStep | undefined }) {
  const [picked, setPicked] = useState<StepKey | null>(null)
  const open = steps.find((s) => s.key === picked) ?? next ?? steps[0]
  if (!open) return null
  const OpenIcon = LOOK[open.key].icon
  return (
    <section aria-labelledby="journey-title" className="mb-6">
      <h2 id="journey-title" className="text-xl font-bold text-navy">
        Your journey
      </h2>
      <p className="text-sm text-muted-foreground">Tap a step to see where you stand.</p>
      <ol className="stagger mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {steps.map((s, i) => {
          const { icon: Icon, tile, icon_bg } = LOOK[s.key]
          return (
            <li key={s.key}>
              <button
                type="button"
                aria-pressed={s.key === open.key}
                onClick={() => setPicked(s.key)}
                className={cn(
                  'group relative flex h-full w-full flex-col items-start gap-2 rounded-2xl border-2 p-3 text-left transition-all duration-200 hover:-translate-y-1 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-ring',
                  tile,
                  s.key === open.key ? 'shadow-lg ring-2 ring-primary/60' : 'shadow-sm',
                )}
              >
                <span className="flex w-full items-center justify-between">
                  <span
                    className={cn(
                      'grid size-10 place-items-center rounded-xl text-white transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6',
                      icon_bg,
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  {s.done ? (
                    <span className="grid size-6 place-items-center rounded-full bg-emerald-600 text-white">
                      <Check className="size-4" aria-hidden />
                      <span className="sr-only">Done</span>
                    </span>
                  ) : (
                    <span className="relative grid size-6 place-items-center rounded-full bg-white text-xs font-bold text-navy">
                      {s.key === next?.key && (
                        <span
                          aria-hidden
                          className="fx-beacon absolute inset-0 animate-ping rounded-full bg-primary/40"
                        />
                      )}
                      <span className="relative">{i + 1}</span>
                    </span>
                  )}
                </span>
                <span className="text-sm font-semibold text-navy">{s.title}</span>
                {s.optional && <span className="text-[11px] text-muted-foreground">Optional</span>}
              </button>
            </li>
          )
        })}
      </ol>
      <div
        key={open.key}
        aria-live="polite"
        className={cn(
          'fx-page-enter mt-3 flex flex-wrap items-center gap-4 rounded-2xl border-2 p-4 sm:p-5',
          LOOK[open.key].tile,
        )}
      >
        <span
          className={cn(
            'grid size-12 shrink-0 place-items-center rounded-2xl text-white',
            LOOK[open.key].icon_bg,
          )}
        >
          <OpenIcon className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-semibold text-navy">{open.status}</p>
          <p className="text-sm text-muted-foreground">{open.why}</p>
        </div>
        <Button asChild>
          <Link to={open.to}>
            {open.action} <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
    </section>
  )
}
