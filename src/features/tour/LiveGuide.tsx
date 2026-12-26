import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAccess } from '@/features/access/AccessProvider'
import { visibleNav } from '@/features/access/access-utils'
import { useJourney } from '@/features/student-home/useJourney'
import { Coach } from './Coach'
import { staffSteps, studentSteps, type GuideStep } from './guide-steps'
import { useTour } from './TourProvider'
import { rememberGuideStep, savedGuideStep } from './seen'
import { rememberVisitorGuideOver } from './visitor'

/** Nothing is pointed at while an exam is being taken or a page is being printed. */
const QUIET = /^\/participant\/exams\/[^/]+|\/print$/

export function LiveGuide() {
  const { open, run } = useTour()
  const { pathname } = useLocation()
  const { context } = useAccess()
  if (!open || !context?.profile || QUIET.test(pathname)) return null
  // A new run (Take the tour) starts again from the first step.
  return <Guide key={run} userId={context.profile.id} />
}

function Guide({ userId }: { userId: string }) {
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

  if (!step || loading) return null
  // Signing in was step 1.
  const label = `Step ${at + 2} of ${steps.length + 1}`
  const last = at === steps.length - 1
  const there = !!step.path && (pathname === step.path || pathname.startsWith(`${step.path}/`))
  return (
    <Coach
      targets={there ? [] : step.targets}
      dim={!there}
      label={label}
      title={step.title}
      actions={
        <>
          <Button variant="ghost" size="sm" onClick={close} className={last ? 'invisible' : undefined}>
            End guide
          </Button>
          {last ? (
            <Button size="sm" onClick={close}>
              Finish
            </Button>
          ) : (
            <Button
              size="sm"
              variant={step.done === false ? 'outline' : 'default'}
              onClick={() => go(at + 1)}
            >
              {step.done === false ? 'Skip step' : 'Next step'}
            </Button>
          )}
        </>
      }
    >
      {step.done === true ? 'Already done ✓ Press Next step.' : there ? step.there : step.press}
    </Coach>
  )
}
