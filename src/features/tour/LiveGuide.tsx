import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAccess } from '@/features/access/AccessProvider'
import { visibleNav } from '@/features/access/access-utils'
import { useJourney } from '@/features/student-home/useJourney'
import { Coach } from './Coach'
import { MENU, staffSteps, studentSteps, type GuideStep } from './guide-steps'
import { useTour } from './TourProvider'
import { rememberGuideStep, savedGuideStep } from './seen'
import { rememberVisitorGuideOver } from './visitor'

/** Nothing is pointed at while an exam is being taken or a page is being printed. */
const QUIET = /^\/participant\/exams\/[^/]+|\/print$/

/** Below this width the menu is tucked away behind a button. Matches the `lg` breakpoint. */
const SMALL_SCREEN = '(max-width: 1023px)'

export function LiveGuide({ onMenu }: { onMenu?: (open: boolean) => void }) {
  const { open, run } = useTour()
  const { pathname } = useLocation()
  const { context } = useAccess()
  if (!open || !context?.profile || QUIET.test(pathname)) return null
  // A new run (Take the tour) starts again from the first step.
  return <Guide key={run} userId={context.profile.id} onMenu={onMenu} />
}

function Guide({ userId, onMenu }: { userId: string; onMenu?: (open: boolean) => void }) {
  const { close } = useTour()
  const { activeWorkspace, activeMembership, can } = useAccess()
  const { pathname } = useLocation()
  const journey = useJourney()
  const student = activeWorkspace?.key === 'participant'
  const steps: GuideStep[] = student
    ? studentSteps(journey.steps, can('learning.enrol'))
    : staffSteps(activeWorkspace ? visibleNav(activeWorkspace, activeMembership) : [])
  const [index, setIndex] = useState(() => savedGuideStep(userId))
  const at = Math.min(index, steps.length - 1)
  const step = steps[at]
  const go = (next: number) => {
    setIndex(next)
    rememberGuideStep(userId, next)
  }

  useEffect(rememberVisitorGuideOver, [])

  // When the step on screen becomes done (the profile is saved, a course is joined), move on by itself.
  const before = useRef<{ key: string; done: boolean | null | undefined } | null>(null)
  const loading = student && journey.loading
  useEffect(() => {
    if (!step || loading) return
    const was = before.current
    before.current = { key: step.key, done: step.done }
    if (was?.key === step.key && was.done === false && step.done === true) go(at + 1)
  })

  const there = !!step?.path && (pathname === step.path || pathname.startsWith(`${step.path}/`))

  // On a phone, a step that points into the menu opens the menu itself, once, as the step appears.
  const shownStep = useRef<string | null>(null)
  useEffect(() => {
    if (!step || loading || shownStep.current === step.key) return
    shownStep.current = step.key
    const small = !!window.matchMedia?.(SMALL_SCREEN).matches
    // Never open it on top of another window that is waiting for an answer.
    const busy = !!document.querySelector('[role="dialog"]:not([data-slot="sheet-content"])')
    onMenu?.(small && !there && !busy && step.targets.includes(MENU))
  })

  if (!step || loading) return null
  const last = at === steps.length - 1
  // The closing card is not a step to be done, so it is not counted.
  const label = last ? 'All done' : `Step ${at + 1} of ${steps.length - 1}`
  const end = () => {
    onMenu?.(false)
    close()
  }
  return (
    <Coach
      targets={there ? [] : step.targets}
      dim={!there}
      label={label}
      title={step.title}
      onClose={end}
      actions={
        <>
          {at > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => go(at - 1)}>
              <ArrowLeft aria-hidden />
              Previous
            </Button>
          ) : (
            <span />
          )}
          {last ? (
            <Button size="sm" onClick={end}>
              Finish
            </Button>
          ) : (
            <Button
              size="sm"
              variant={step.done === false ? 'outline' : 'default'}
              onClick={() => go(at + 1)}
            >
              Next
              <ArrowRight aria-hidden />
            </Button>
          )}
        </>
      }
    >
      {step.done === true ? 'Already done ✓ Press Next.' : there ? step.there : step.press}
    </Coach>
  )
}
