import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAccess } from '@/features/access/AccessProvider'
import { useAuth } from '@/features/auth/AuthProvider'
import { useTour } from '@/features/tour/TourProvider'
import { myProfileMissing } from '@/services/profile'
import { isLearner } from './learner'
import { ProfileDetailsForm } from './ProfileDetailsForm'

/**
 * Opens after sign-in for every learner whose profile is not complete (PD-02.9, proposed). It can be closed and
 * comes back the next time the app is loaded. The database still refuses enrolment and payment until the profile
 * is complete, so this pop-up is the way to fill it in, not the rule.
 */
export function ProfileCompletionDialog() {
  const { context } = useAccess()
  const { signOut } = useAuth()
  const learner = isLearner((context?.memberships ?? []).flatMap((m) => m.roles.map((r) => r.code)))
  const missing = useQuery({
    queryKey: ['profile-missing', context?.profile?.id],
    queryFn: myProfileMissing,
    enabled: learner && !!context?.profile,
  })
  const [dismissed, setDismissed] = useState(false)
  // A new person sees the tour first, then this form.
  const touring = useTour().open
  const open = !touring && learner && !dismissed && (missing.data?.length ?? 0) > 0
  return (
    <Dialog open={open} onOpenChange={(next) => setDismissed(!next)}>
      <DialogContent
        className="max-h-[92svh] overflow-y-auto sm:max-w-2xl"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Complete your profile</DialogTitle>
          <DialogDescription>
            You need these details before you can enrol in a course. Everything except education is required.
            You can also do this later from My profile.
          </DialogDescription>
        </DialogHeader>
        <ProfileDetailsForm withEducation submitLabel="Save and continue" />
        <div className="flex justify-between gap-2 border-t pt-3">
          <Button variant="outline" size="sm" onClick={() => setDismissed(true)}>
            Do it later
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void signOut()}>
            <LogOut aria-hidden /> Sign out
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
