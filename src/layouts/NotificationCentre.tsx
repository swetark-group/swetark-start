import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/** Notification centre shell. Notification management is Module 01 / Phase 02. */
export function NotificationCentre() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notifications">
          <Bell aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <p className="text-sm font-semibold">Notifications</p>
        <p className="mt-2 text-sm text-muted-foreground">You have no notifications.</p>
        <p className="mt-3 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          Notification management (Module 01) is planned for Phase 02. Nothing is being hidden here.
        </p>
      </PopoverContent>
    </Popover>
  )
}
