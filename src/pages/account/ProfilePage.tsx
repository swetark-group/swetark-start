import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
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
import { toUserMessage } from '@/lib/utils'

export function ProfilePage() {
  const { context } = useAccess()
  const profile = context!.profile!
  const queryClient = useQueryClient()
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
        description="Basic account details. The full professional profile and Digital Skill Passport arrive in Phase 03."
      />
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
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Participant ID</p>
              <p className="font-mono font-semibold">{profile.stdp_id}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Status</p>
              <RecordStatusBadge status={profile.account_status} />
            </div>
            <div>
              <p className="mb-1 text-xs text-muted-foreground">Organisations and roles</p>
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
    </>
  )
}
