import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn, formatDateTime } from '@/lib/utils'
import {
  countUnreadNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationRow,
} from '@/services/workflows'

/** In-app notifications. E-mail delivery is not part of this release. */
export function NotificationCentre() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const unread = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: countUnreadNotifications,
    refetchInterval: 60_000,
  })
  const list = useQuery({
    queryKey: ['notifications', 'recent'],
    queryFn: () => listNotifications(8),
    enabled: open,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] })
  const readAll = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refresh })
  const readOne = useMutation({ mutationFn: markNotificationRead, onSuccess: refresh })

  const count = unread.data ?? 0
  const openItem = (n: NotificationRow) => {
    if (!n.read_at) readOne.mutate(n.id)
    setOpen(false)
    if (n.link) void navigate(n.link)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
        >
          <Bell aria-hidden />
          {count > 0 && (
            <span
              aria-hidden
              className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] leading-4 font-semibold text-white"
            >
              {count > 9 ? '9+' : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 max-w-[calc(100vw-1rem)]">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Notifications</p>
          <Button
            variant="ghost"
            size="sm"
            disabled={count === 0 || readAll.isPending}
            onClick={() => readAll.mutate()}
          >
            Mark all read
          </Button>
        </div>
        {list.isPending ? (
          <p className="mt-2 text-sm text-muted-foreground">Loading…</p>
        ) : list.isError ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            Notifications could not be loaded.
          </p>
        ) : list.data.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">You have no notifications.</p>
        ) : (
          <ul className="mt-2 divide-y">
            {list.data.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => openItem(n)}
                  className="w-full rounded-sm px-1 py-2 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className={cn('block text-sm', !n.read_at && 'font-semibold')}>{n.title}</span>
                  <span className="block text-xs text-muted-foreground">{formatDateTime(n.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Link
          to="/notifications"
          onClick={() => setOpen(false)}
          className="mt-3 block text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          View all notifications
        </Link>
      </PopoverContent>
    </Popover>
  )
}
