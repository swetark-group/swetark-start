import { Link } from 'react-router'
import { Compass } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function NoWorkspacePage() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center py-16 text-center">
      <div className="mb-4 grid size-12 place-items-center rounded-full bg-muted">
        <Compass className="size-6 text-muted-foreground" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold">No workspace assigned yet</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your account is active but does not currently hold a role in any organisation. An administrator can
        assign you a role. You can still manage your profile.
      </p>
      <Button asChild className="mt-6" variant="outline">
        <Link to="/account/profile">Open my profile</Link>
      </Button>
    </div>
  )
}
