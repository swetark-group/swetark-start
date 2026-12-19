// UPI-TRIAL. Menu items of the trial (kept apart from routes.tsx so the menu file stays light).
import { CreditCard } from 'lucide-react'
import type { NavItem } from '@/features/access/workspaces'
import { upiTrialEnabled } from './flag'

/** Empty when the trial switch is off, so the menus look exactly as before. */
export const upiTrialParticipantNav: NavItem[] = upiTrialEnabled
  ? [
      {
        label: 'My UPI orders',
        to: '/participant/upi-orders',
        icon: CreditCard,
        permission: 'learning.enrol',
      },
    ]
  : []

export const upiTrialAdminNav: NavItem[] = upiTrialEnabled
  ? [
      {
        label: 'UPI payments (trial)',
        to: '/admin/upi-orders',
        icon: CreditCard,
        permission: 'platform.administer',
      },
    ]
  : []
