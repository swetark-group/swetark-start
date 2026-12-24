import { useQuery } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAccess } from '@/features/access/AccessProvider'
import { useAuth } from '@/features/auth/AuthProvider'
import { myProfileMissing } from '@/services/profile'
import { isLearner } from './learner'
import { ProfileDetailsForm } from './ProfileDetailsForm'

/**
 * Opens first after sign-in for every learner whose profile is not complete, and stays until it is (PD-02.9, proposed).
 * It cannot be closed; signing out is the only other way out. The database refuses enrolment and payment until the
 * profile is complete, so this pop-up is the way to fill it in, not the rule.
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
  const open = learner && (missing.data?.length ?? 0) > 0
  return (
    <Dialog open={open}>
      <DialogContent
        hideClose
        className="max-h-[92svh] overflow-y-auto sm:max-w-2xl"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Complete your profile</DialogTitle>
          <DialogDescription>
            Before you can enrol in a course, please give your details. Everything except education is
            required.
          </DialogDescription>
        </DialogHeader>
        <ProfileDetailsForm withEducation submitLabel="Save and continue" />
        <div className="border-t pt-3">
          <Button variant="ghost" size="sm" onClick={() => void signOut()}>
            <LogOut aria-hidden /> Sign out
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
