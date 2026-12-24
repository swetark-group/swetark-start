import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, ShieldCheck, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { useAuth } from '@/features/auth/AuthProvider'
import { isLearner } from '@/features/profile/learner'
import { toUserMessage } from '@/lib/utils'
import { getMyEmailCopy, setMyEmailCopy } from '@/services/email'
import { listTotpFactors } from '@/services/mfa'
import { myProfileMissing } from '@/services/profile'
import { signOutOtherDevices } from '@/services/session'

/** One place for a person's own settings. Everything here changes only the signed-in person's own account. */
export function SettingsPage() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const { context, activeMembership } = useAccess()
  const profile = context?.profile

  const copy = useQuery({
    queryKey: ['email', 'copy', user?.id],
    queryFn: () => getMyEmailCopy(user!.id),
    enabled: !!user,
  })
  const toggleCopy = useMutation({
    mutationFn: (v: boolean) => setMyEmailCopy(v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['email', 'copy'] }),
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const factors = useQuery({ queryKey: ['mfa', 'factors'], queryFn: listTotpFactors })
  const missing = useQuery({ queryKey: ['profile', 'missing'], queryFn: myProfileMissing })
  const others = useMutation({
    mutationFn: signOutOtherDevices,
    onSuccess: () => toast.success('Signed out of your other devices'),
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const mfaOn = (factors.data ?? []).some((f) => f.status === 'verified')
  const learner = isLearner((activeMembership?.roles ?? []).map((r) => r.code))

  return (
    <>
      <PageHeader
        title="My settings"
        description="Your own account, notices and sign-in. Only you can change these."
      />
      <div className="grid max-w-4xl gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserRound className="size-4" aria-hidden /> Account
            </CardTitle>
            <CardDescription>Who you are signed in as.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="font-medium">{profile?.full_name}</p>
            <p className="text-muted-foreground">{profile?.email}</p>
            <p className="font-mono text-xs text-muted-foreground">{profile?.stdp_id}</p>
            {activeMembership && activeMembership.roles.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {activeMembership.roles.map((r) => (
                  <Badge key={r.code} variant="muted">
                    {r.name}
                  </Badge>
                ))}
              </div>
            )}
            {learner &&
              (missing.isPending ? (
                <Skeleton className="h-5 w-40" />
              ) : (missing.data ?? []).length > 0 ? (
                <p className="text-warning-foreground" role="status">
                  Your profile is not complete yet.
                </p>
              ) : (
                <p className="text-muted-foreground">Your profile is complete.</p>
              ))}
            <Button asChild variant="outline" size="sm">
              <Link to="/account/profile">Edit my profile</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="size-4" aria-hidden /> Notices
            </CardTitle>
            <CardDescription>
              Notices always appear inside the app. E-mail copies are optional.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={copy.data ?? true}
                disabled={copy.isPending || toggleCopy.isPending}
                onChange={(e) => toggleCopy.mutate(e.target.checked)}
              />
              E-mail me a copy of my notifications
            </label>
            <Button asChild variant="outline" size="sm">
              <Link to="/notifications">Open my notifications</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4" aria-hidden /> Sign-in and security
              {factors.isSuccess &&
                (mfaOn ? (
                  <Badge variant="success">Two-step on</Badge>
                ) : (
                  <Badge variant="muted">Two-step off</Badge>
                ))}
            </CardTitle>
            <CardDescription>
              Two-step verification uses an authenticator app. Signing out of other devices keeps this device
              signed in.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/account/security">Two-step verification</Link>
            </Button>
            <Button variant="outline" size="sm" disabled={others.isPending} onClick={() => others.mutate()}>
              Sign out of my other devices
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
