import { NavLink } from 'react-router'
import { Blocks, UserRound } from 'lucide-react'
import { BrandMark } from '@/components/common/BrandMark'
import { useAccess } from '@/features/access/AccessProvider'
import { visibleNav } from '@/features/access/access-utils'
import { getModule } from '@/modules/registry'
import { cn } from '@/lib/utils'

const itemClass =
  (collapsed: boolean) =>
  ({ isActive }: { isActive: boolean }) =>
    cn(
      'group relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-highlight',
      isActive
        ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_3px_0_0_0_var(--sidebar-highlight)]'
        : 'text-sidebar-foreground/85 hover:translate-x-0.5 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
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
  // Participants and students do not see the module register (Project Authority, 22 Dec 2026).
  const showModules = activeWorkspace?.key !== 'participant'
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
    <div className="sidebar-surface flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div
        className={cn(
          'flex items-center border-b border-sidebar-border',
          collapsed ? 'h-14 justify-center px-0' : 'px-3 py-3',
        )}
      >
        <BrandMark inverted lockup compact={collapsed} />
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
                    title={`${m.name} — ${m.status}`}
                  >
                    <Blocks className="size-4 shrink-0 opacity-70" aria-hidden />
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate opacity-90">{m.name}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )}
      </nav>

      {showModules && (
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
      )}
    </div>
  )
}
