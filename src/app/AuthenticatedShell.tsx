import { AccessProvider } from '@/features/access/AccessProvider'
import { RequireActiveAccount } from '@/features/auth/guards'
import { TourProvider } from '@/features/tour/TourProvider'
import { AppLayout } from '@/layouts/AppLayout'

export function AuthenticatedShell() {
  return (
    <AccessProvider>
      <RequireActiveAccount>
        <TourProvider>
          <AppLayout />
        </TourProvider>
      </RequireActiveAccount>
    </AccessProvider>
  )
}
