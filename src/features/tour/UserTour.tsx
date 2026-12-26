import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAccess } from '@/features/access/AccessProvider'
import { allWorkspaceOptions, visibleNav } from '@/features/access/access-utils'
import { cn } from '@/lib/utils'
import { tourSteps } from './steps'
import { useTour } from './TourProvider'

export function UserTour() {
  const { open } = useTour()
  // Mounted only while open, so it always begins at the first step.
  return open ? <TourDialog /> : null
}

function TourDialog() {
  const { close } = useTour()
  const { context, activeWorkspace, activeMembership, can } = useAccess()
  const [index, setIndex] = useState(0)
  if (!context) return null
  const steps = tourSteps({
    can,
    workspace: activeWorkspace
      ? {
          key: activeWorkspace.key,
          label: activeWorkspace.label,
          menu: visibleNav(activeWorkspace, activeMembership)
            .map((n) => n.label)
            .filter((l) => !l.endsWith('ashboard')),
        }
      : null,
    severalWorkspaces: allWorkspaceOptions(context).length > 1,
  })
  const at = Math.min(index, steps.length - 1)
  const step = steps[at]!
  const last = at === steps.length - 1
  const Icon = step.icon

  return (
    <Dialog open onOpenChange={(next) => !next && close()}>
      <DialogContent
        className="max-h-[92svh] overflow-y-auto sm:max-w-md"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="grid justify-items-center gap-4 text-center" aria-live="polite">
          <span className="grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Icon className="size-8" aria-hidden />
          </span>
          <DialogHeader className="items-center text-center">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Step {at + 1} of {steps.length}
            </p>
            <DialogTitle className="text-xl leading-snug text-navy">{step.title}</DialogTitle>
            <DialogDescription className="text-base leading-relaxed">{step.text}</DialogDescription>
          </DialogHeader>
          {step.where && (
            <p className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-navy">{step.where}</p>
          )}
        </div>
        <div className="flex justify-center gap-1.5" aria-hidden>
          {steps.map((s, i) => (
            <span
              key={s.key}
              className={cn(
                'h-1.5 rounded-full transition-all',
                i === at ? 'w-6 bg-primary' : 'w-1.5 bg-muted',
              )}
            />
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 border-t pt-4">
          <Button variant="ghost" size="sm" onClick={close} className={cn(last && 'invisible')}>
            Skip tour
          </Button>
          <div className="flex gap-2">
            {at > 0 && (
              <Button variant="outline" onClick={() => setIndex(at - 1)}>
                Back
              </Button>
            )}
            <Button autoFocus onClick={() => (last ? close() : setIndex(at + 1))}>
              {last ? 'Start using' : 'Next'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
