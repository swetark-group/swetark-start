import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import {
  BadgeCheck,
  BarChart3,
  Bell,
  FileText,
  GraduationCap,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { RecordStatusBadge } from '@/components/common/StatusBadge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAccess } from '@/features/access/AccessProvider'
import { profileSchema, type ProfileInput, type ProfileValues } from '@/features/auth/schemas'
import { updateMyProfile } from '@/services/profile'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { TileGrid } from '@/components/common/Tile'
import { formatDateTime, initials, toUserMessage } from '@/lib/utils'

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
    to: '/participant/documents',
    label: 'My documents',
    text: 'Certificates, ID and CV, stored privately.',
    icon: FileText,
    permission: 'documents.self.manage',
  },
  {
    to: '/participant/competency',
    label: 'My competency gaps',
    text: 'Where your skills meet or miss a role.',
    icon: BarChart3,
    permission: 'passport.self.manage',
  },
  {
    to: '/participant/student-status',
    label: 'Student status',
    text: 'Send your ID card to be recognised as a student.',
    icon: GraduationCap,
    permission: 'learning.enrol',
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
  const queryClient = useQueryClient()
  const sections = SECTIONS.filter((x) => !x.permission || can(x.permission))
  const form = useForm<ProfileInput, unknown, ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: profile.full_name, phone: profile.phone ?? '' },
  })
  const { errors, isDirty } = form.formState

  const save = useMutation({
    mutationFn: (values: ProfileValues) => updateMyProfile(profile.id, values),
    onSuccess: async (_d, values) => {
      toast.success('Profile updated')
      await queryClient.invalidateQueries({ queryKey: ['access-context'] })
      form.reset({ full_name: values.full_name, phone: values.phone ?? '' })
    },
  })

  return (
    <>
      <PageHeader
        title="My profile"
        description="Your account details and the places where the rest of your profile lives."
      />
      <Card className="mb-6 overflow-hidden py-0">
        <div className="h-20 bg-gradient-to-br from-indigo-700 via-violet-600 to-sky-600" aria-hidden />
        <CardContent className="-mt-10 flex flex-wrap items-end gap-x-5 gap-y-3 pb-5">
          <Avatar className="size-20 border-4 border-card text-2xl">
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
            <CardDescription>Changes are recorded in your profile history.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={form.handleSubmit((v) => save.mutate(v))}
              noValidate
              className="grid max-w-lg gap-4"
            >
              <FormField label="Full name" error={errors.full_name?.message}>
                <Input autoComplete="name" {...form.register('full_name')} />
              </FormField>
              <FormField
                label="Phone (optional)"
                error={errors.phone?.message}
                description="Include the country code, e.g. +91 98765 43210."
              >
                <Input type="tel" autoComplete="tel" {...form.register('phone')} />
              </FormField>
              <FormField
                label="E-mail address"
                description="Changing your sign-in e-mail will be available in a later phase."
              >
                <Input value={profile.email ?? ''} readOnly disabled />
              </FormField>
              {save.isError && (
                <Alert variant="destructive">
                  <AlertDescription>{toUserMessage(save.error)}</AlertDescription>
                </Alert>
              )}
              <div>
                <Button type="submit" disabled={!isDirty || save.isPending}>
                  {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
                  Save changes
                </Button>
              </div>
            </form>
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
