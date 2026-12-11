import { Link } from 'react-router'
import { ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function AccessDeniedPage({ detail }: { detail?: string }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center py-16 text-center">
      <div className="mb-4 grid size-12 place-items-center rounded-full bg-warning/15 text-warning-foreground">
        <ShieldAlert className="size-6" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold">Access not permitted</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {detail ?? 'You do not have permission to open this page.'} If you believe this is wrong, ask your
        organisation administrator to review your role.
      </p>
      <Button asChild className="mt-6" variant="outline">
        <Link to="/app">Go to my workspace</Link>
      </Button>
    </div>
  )
}
