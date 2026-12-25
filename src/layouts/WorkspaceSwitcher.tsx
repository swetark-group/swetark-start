import { useNavigate } from 'react-router'
import { Check, ChevronsUpDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAccess } from '@/features/access/AccessProvider'
import { workspacesForMembership } from '@/features/access/access-utils'

/**
 * Organisation + workspace switcher. One identity, many memberships, many
 * roles — people switch context here instead of holding separate accounts.
 */
export function WorkspaceSwitcher() {
  const { context, activeMembership, activeWorkspace, select } = useAccess()
  const navigate = useNavigate()
  const memberships = (context?.memberships ?? []).filter((m) => workspacesForMembership(m).length > 0)
  if (!activeWorkspace || !activeMembership) return null

  const Icon = activeWorkspace.icon
  const many = memberships.length > 1 || workspacesForMembership(activeMembership).length > 1

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="h-9 max-w-[16rem] min-w-0 shrink justify-between gap-2 px-2.5"
          aria-label="Switch workspace"
          disabled={!many}
        >
          <Icon className="text-muted-foreground" aria-hidden />
          <span className="flex min-w-0 flex-col items-start leading-tight">
            <span className="truncate text-xs font-semibold">{activeWorkspace.label}</span>
            <span className="hidden truncate text-[11px] text-muted-foreground sm:block">
              {activeMembership.organisation.name}
            </span>
          </span>
          {many && <ChevronsUpDown className="ml-1 text-muted-foreground" aria-hidden />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        {memberships.map((m, i) => (
          <DropdownMenuGroup key={m.membership_id}>
            {i > 0 && <DropdownMenuSeparator />}
            <DropdownMenuLabel>{m.organisation.name}</DropdownMenuLabel>
            {workspacesForMembership(m).map((w) => {
              const current =
                m.membership_id === activeMembership.membership_id && w.key === activeWorkspace.key
              const WIcon = w.icon
              return (
                <DropdownMenuItem
                  key={w.key}
                  onSelect={() => {
                    select(m.membership_id, w.key)
                    void navigate(w.homePath)
                  }}
                >
                  <WIcon aria-hidden />
                  <span className="flex-1">{w.label}</span>
                  {current && <Check className="text-primary" aria-label="Current workspace" />}
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
