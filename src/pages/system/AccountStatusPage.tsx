import { LockKeyhole } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthProvider'

const copy: Record<string, { title: string; body: string }> = {
  pending: {
    title: 'Account awaiting activation',
    body: 'Your account has been created but is not yet active.',
  },
  suspended: {
    title: 'Account suspended',
    body: 'Access to SWETARK START has been suspended for this account.',
  },
  deactivated: { title: 'Account deactivated', body: 'This account has been deactivated.' },
}

export function AccountStatusPage({ status }: { status: string }) {
  const { signOut } = useAuth()
  const c = copy[status] ?? copy.suspended!
  return (
    <div className="grid min-h-svh place-items-center bg-background p-6">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-muted">
          <LockKeyhole className="size-6 text-muted-foreground" aria-hidden />
        </div>
        <h1 className="text-xl font-semibold">{c.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {c.body} Please contact Swetark support or your organisation administrator. Your records are
          preserved.
        </p>
        <Button className="mt-6" variant="outline" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>
    </div>
  )
}
