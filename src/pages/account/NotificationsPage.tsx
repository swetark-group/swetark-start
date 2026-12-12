import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime } from '@/lib/utils'
import { useAuth } from '@/features/auth/AuthProvider'
import { getMyEmailCopy, setMyEmailCopy } from '@/services/email'
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '@/services/workflows'

export function NotificationsPage() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const copy = useQuery({
    queryKey: ['email', 'copy', user?.id],
    queryFn: () => getMyEmailCopy(user!.id),
    enabled: !!user,
  })
  const toggleCopy = useMutation({
    mutationFn: (v: boolean) => setMyEmailCopy(v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['email', 'copy'] }),
  })
  const query = useQuery({ queryKey: ['notifications', 'all'], queryFn: () => listNotifications(100) })
  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] })
  const readAll = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refresh })
  const readOne = useMutation({ mutationFn: markNotificationRead, onSuccess: refresh })

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Notices about reviews, approvals and invitations. When e-mail is switched on by your administrator, you can also receive a copy by e-mail."
        actions={
          <Button variant="outline" disabled={readAll.isPending} onClick={() => readAll.mutate()}>
            Mark all read
          </Button>
        }
      />
      <label className="mb-4 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={copy.data ?? true}
          disabled={copy.isPending || toggleCopy.isPending}
          onChange={(e) => toggleCopy.mutate(e.target.checked)}
        />
        E-mail me a copy of my notifications
      </label>
      {query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState icon={<Bell className="size-5" aria-hidden />} title="You have no notifications" />
      ) : (
        <Card>
          <CardContent className="divide-y p-0">
            {query.data.map((n) => (
              <div key={n.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className={n.read_at ? 'text-sm' : 'text-sm font-semibold'}>
                    {n.link ? (
                      <Link to={n.link} className="underline-offset-4 hover:underline">
                        {n.title}
                      </Link>
                    ) : (
                      n.title
                    )}
                  </p>
                  {n.body && <p className="mt-0.5 text-sm text-muted-foreground">{n.body}</p>}
                  <p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(n.created_at)}</p>
                </div>
                {n.read_at ? (
                  <Badge variant="muted">Read</Badge>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => readOne.mutate(n.id)}>
                    Mark read
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  )
}
