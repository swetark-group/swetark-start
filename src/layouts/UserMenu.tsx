import { Link, useNavigate } from 'react-router'
import { Bell, CircleHelp, LogOut, Settings, ShieldCheck, UserRound } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useProfilePhoto } from '@/features/profile/useProfilePhoto'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAccess } from '@/features/access/AccessProvider'
import { useAuth } from '@/features/auth/AuthProvider'
import { useTour } from '@/features/tour/TourProvider'
import { initials } from '@/lib/utils'

export function UserMenu() {
  const { signOut } = useAuth()
  const { context, activeMembership } = useAccess()
  const navigate = useNavigate()
  const tour = useTour()
  const profile = context?.profile
  const photo = useProfilePhoto(profile?.avatar_path)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Open user menu">
          <Avatar>
            {photo && <AvatarImage src={photo} alt="" />}
            <AvatarFallback>{initials(profile?.full_name)}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-foreground">
          <span className="block truncate text-sm font-semibold">{profile?.full_name}</span>
          <span className="block truncate text-xs font-normal text-muted-foreground">{profile?.email}</span>
          <span className="mt-1 block font-mono text-[11px] font-normal text-muted-foreground">
            {profile?.stdp_id}
          </span>
        </DropdownMenuLabel>
        {activeMembership && activeMembership.roles.length > 0 && (
          <div className="flex flex-wrap gap-1 px-2 pb-2">
            {activeMembership.roles.map((r) => (
              <span key={r.code} className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                {r.name}
              </span>
            ))}
          </div>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/account/settings">
            <Settings aria-hidden /> My settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/account/profile">
            <UserRound aria-hidden /> My profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/notifications">
            <Bell aria-hidden /> Notifications
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/account/security">
            <ShieldCheck aria-hidden /> Security
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={tour.start}>
          <CircleHelp aria-hidden /> Take the tour
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={async () => {
            await signOut()
            void navigate('/login', { replace: true })
          }}
        >
          <LogOut aria-hidden /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
