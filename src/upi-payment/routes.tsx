// UPI-TRIAL (temporary, removable). Routes of the trial. They are added to the app only when upiTrialEnabled is true
// (see the UPI-TRIAL block in src/app/router.tsx).
import type { RouteObject } from 'react-router'
import { RequirePermission } from '@/features/auth/guards'

const load =
  <M extends Record<string, unknown>>(importer: () => Promise<M>, name: keyof M & string) =>
  async () => ({ Component: (await importer())[name] as React.ComponentType })

/** Under the participant workspace: every signed-in student who can enrol. */
export const upiTrialParticipantRoutes: RouteObject[] = [
  {
    element: <RequirePermission permission="learning.enrol" />,
    children: [
      {
        path: 'upi-orders',
        lazy: load(() => import('./UpiOrdersPage'), 'UpiOrdersPage'),
        handle: { crumb: 'My UPI orders' },
      },
      {
        path: 'upi-orders/:orderId',
        lazy: load(() => import('./UpiOrderPage'), 'UpiOrderPage'),
        handle: { crumb: 'Payment' },
      },
      {
        path: 'upi-orders/:orderId/invoice',
        lazy: load(() => import('./UpiInvoicePage'), 'UpiInvoicePage'),
        handle: { crumb: 'Invoice' },
      },
    ],
  },
]

/** Under the administration workspace: Super Administrator only. The database checks it again on every call. */
export const upiTrialAdminRoutes: RouteObject[] = [
  {
    element: <RequirePermission permission="platform.administer" />,
    children: [
      {
        path: 'upi-orders',
        lazy: load(() => import('./AdminUpiOrdersPage'), 'AdminUpiOrdersPage'),
        handle: { crumb: 'UPI payments (trial)' },
      },
      {
        path: 'upi-orders/:orderId/invoice',
        lazy: load(() => import('./UpiInvoicePage'), 'UpiInvoicePage'),
        handle: { crumb: 'Invoice' },
      },
    ],
  },
]
