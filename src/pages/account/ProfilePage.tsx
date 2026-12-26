import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { BadgeCheck, Bell, FileText, KeyRound, Mail, Phone, type LucideIcon } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { RecordStatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAccess } from '@/features/access/AccessProvider'
import { ProfileDetailsForm } from '@/features/profile/ProfileDetailsForm'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useProfilePhoto } from '@/features/profile/useProfilePhoto'
import { StudentStatusSection } from '@/features/students/StudentStatusSection'
import { TileGrid } from '@/components/common/Tile'
import { formatDateTime, initials } from '@/lib/utils'

const SECTIONS: {
  to: string
  label: string
  text: string
  icon: LucideIcon
  permission?: string
}[] = [
  {
    to: '/participant/passport',
    label: 'My Skill Passport',
    text: 'Education, experience, skills and preferences.',
    icon: BadgeCheck,
    permission: 'passport.self.manage',
  },
  {
    to: '/participant/passport#documents',
    label: 'My documents',
    text: 'Certificates, ID and CV, stored privately.',
    icon: FileText,
    permission: 'documents.self.manage',
  },
  { to: '/notifications', label: 'Notifications', text: 'Messages and reminders for you.', icon: Bell },
  {
    to: '/account/security',
    label: 'Security',
    text: 'Password and sign-in protection.',
    icon: KeyRound,
  },
]

export function ProfilePage() {
  const { context, can } = useAccess()
  const profile = context!.profile!
  const photo = useProfilePhoto(profile.avatar_path)
  const sections = SECTIONS.filter((x) => !x.permission || can(x.permission))
  // Old links to "Student status" land on that part of this page.
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#student-status')
      document.getElementById('student-status')?.scrollIntoView?.({ behavior: 'smooth' })
  }, [hash])
  return (
    <>
      <PageHeader
        title="My profile"
        description="Your account details and the places where the rest of your profile lives."
      />
      <Card className="mb-6 overflow-hidden py-0">
        <div className="h-20 bg-gradient-to-br from-navy via-primary to-violet" aria-hidden />
        <CardContent className="-mt-10 flex flex-wrap items-end gap-x-5 gap-y-3 pb-5">
          <Avatar className="size-20 border-4 border-card text-2xl">
            {photo && <AvatarImage src={photo} alt="Your photo" />}
            <AvatarFallback className="bg-primary text-primary-foreground">
              {initials(profile.full_name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 pt-10">
            <h2 className="truncate text-xl font-semibold">{profile.full_name}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="font-mono font-medium text-foreground">{profile.stdp_id}</span>
              {profile.email && (
                <span className="flex items-center gap-1">
                  <Mail className="size-3.5" aria-hidden /> {profile.email}
                </span>
              )}
              {profile.phone && (
                <span className="flex items-center gap-1">
                  <Phone className="size-3.5" aria-hidden /> {profile.phone}
                </span>
              )}
              <span>Member since {formatDateTime(profile.created_at)}</span>
            </p>
          </div>
          <RecordStatusBadge status={profile.account_status} />
        </CardContent>
      </Card>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Personal details</CardTitle>
            <CardDescription>
              Changes are recorded in your profile history. Education lives in your Skill Passport.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ProfileDetailsForm withEducation={false} submitLabel="Save changes" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Organisations and roles</CardTitle>
            <CardDescription>What you can do depends on your role in each organisation.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <ul className="space-y-2">
                {context!.memberships.map((m) => (
                  <li key={m.membership_id}>
                    <p className="font-medium">{m.organisation.name}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {m.roles.length === 0 ? (
                        <span className="text-xs text-muted-foreground">No roles</span>
                      ) : (
                        m.roles.map((r) => (
                          <Badge key={r.code} variant="secondary">
                            {r.name}
                          </Badge>
                        ))
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {can('learning.enrol') && <StudentStatusSection />}

      <h2 className="mt-8 mb-3 text-base font-semibold">The rest of your profile</h2>
      <TileGrid>
        {sections.map(({ to, label, text, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="group flex items-start gap-3 rounded-xl border border-border/80 bg-card p-4 shadow-xs transition-shadow hover:border-ring/40 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="grid gap-0.5">
              <span className="font-medium">{label}</span>
              <span className="text-sm text-muted-foreground">{text}</span>
            </span>
          </Link>
        ))}
      </TileGrid>
    </>
  )
}
