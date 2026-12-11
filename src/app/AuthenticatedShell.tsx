import { AccessProvider } from '@/features/access/AccessProvider'
import { RequireActiveAccount } from '@/features/auth/guards'
import { AppLayout } from '@/layouts/AppLayout'

export function AuthenticatedShell() {
  return (
    <AccessProvider>
      <RequireActiveAccount>
        <AppLayout />
      </RequireActiveAccount>
    </AccessProvider>
  )
}
