import { Link, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAccess } from '@/features/access/AccessProvider'

const TABS = [
  { to: '/admin/certification', label: 'Certificates', permission: 'certification.read' },
  {
    to: '/admin/certificate-designs',
    label: 'Certificate design',
    permission: 'certification.design.manage',
  },
]

/** The two sections of Certificates (Project Authority, 26 Dec 2026). */
export function CertificateTabs() {
  const { can } = useAccess()
  const { pathname } = useLocation()
  const tabs = TABS.filter((t) => can(t.permission))
  if (tabs.length < 2) return null
  return (
    <nav aria-label="Certificate sections" className="mb-4 flex flex-wrap gap-2">
      {tabs.map((t) => (
        <Button key={t.to} size="sm" variant={pathname === t.to ? 'default' : 'outline'} asChild>
          <Link to={t.to} aria-current={pathname === t.to ? 'page' : undefined}>
            {t.label}
          </Link>
        </Button>
      ))}
    </nav>
  )
}
