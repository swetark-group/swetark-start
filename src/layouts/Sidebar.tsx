import { NavLink } from 'react-router'
import { Blocks, Clock, UserRound } from 'lucide-react'
import { BrandMark } from '@/components/common/BrandMark'
import { useAccess } from '@/features/access/AccessProvider'
import { visibleNav } from '@/features/access/access-utils'
import { getModule } from '@/modules/registry'
import { cn } from '@/lib/utils'

const itemClass =
  (collapsed: boolean) =>
  ({ isActive }: { isActive: boolean }) =>
    cn(
      'group flex items-center gap-3 rounded-md px-2.5 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-highlight',
      isActive
        ? 'bg-sidebar-accent text-sidebar-accent-foreground'
        : 'text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
      collapsed && 'justify-center px-0',
    )

export function SidebarContent({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean
  onNavigate?: () => void
}) {
  const { activeWorkspace, activeMembership } = useAccess()
  const nav = activeWorkspace ? visibleNav(activeWorkspace, activeMembership) : []
  const planned = (activeWorkspace?.plannedModules ?? []).map(getModule).filter((m) => !!m)
  const home =
    activeWorkspace && !activeWorkspace.implemented
      ? [
          {
            label: `${activeWorkspace.label} home`,
            to: activeWorkspace.homePath,
            icon: activeWorkspace.icon,
            end: true,
          },
        ]
      : []
  const items = [...home, ...nav]

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div
        className={cn(
          'flex h-14 items-center border-b border-sidebar-border px-4',
          collapsed && 'justify-center px-0',
        )}
      >
        <BrandMark inverted compact={collapsed} />
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {activeWorkspace && (
          <div>
            {!collapsed && (
              <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-wider text-sidebar-muted uppercase">
                {activeWorkspace.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={itemClass(collapsed)}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                  >
                    <item.icon className="size-4 shrink-0" aria-hidden />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )}

        {!activeWorkspace && (
          <ul className="space-y-0.5">
            <li>
              <NavLink to="/account/profile" className={itemClass(collapsed)} onClick={onNavigate}>
                <UserRound className="size-4 shrink-0" aria-hidden />
                {!collapsed && <span>My profile</span>}
              </NavLink>
            </li>
          </ul>
        )}

        {planned.length > 0 && (
          <div>
            {!collapsed && (
              <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-wider text-sidebar-muted uppercase">
                Related modules
              </p>
            )}
            <ul className="space-y-0.5">
              {planned.map((m) => (
                <li key={m.code}>
                  <NavLink
                    to={`/modules/${m.code}`}
                    className={itemClass(collapsed)}
                    onClick={onNavigate}
                    title={`${m.name} — in development (planned Phase ${String(m.plannedPhase).padStart(2, '0')})`}
                  >
                    <Clock className="size-4 shrink-0 opacity-70" aria-hidden />
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate opacity-90">{m.name}</span>
                        <span className="rounded bg-sidebar-accent px-1.5 py-0.5 text-[10px] text-sidebar-muted">
                          P{String(m.plannedPhase).padStart(2, '0')}
                        </span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <NavLink
          to="/modules"
          end
          className={itemClass(collapsed)}
          onClick={onNavigate}
          title={collapsed ? 'Module register' : undefined}
        >
          <Blocks className="size-4 shrink-0" aria-hidden />
          {!collapsed && <span>Module register</span>}
        </NavLink>
      </div>
    </div>
  )
}
