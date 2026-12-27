import { useCallback, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { EnvironmentBadge } from '@/components/common/EnvironmentBadge'
import { Button } from '@/components/ui/button'
import { EffectsToggle } from '@/features/effects/EffectsToggle'
import { PartnerDomainClaim } from '@/features/partners/PartnerDomainClaim'
import { ProfileCompletionDialog } from '@/features/profile/ProfileCompletionDialog'
import { LiveGuide } from '@/features/tour/LiveGuide'
import { useTour } from '@/features/tour/TourProvider'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { Breadcrumbs } from './Breadcrumbs'
import { NotificationCentre } from './NotificationCentre'
import { SidebarContent } from './Sidebar'
import { UserMenu } from './UserMenu'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'

const COLLAPSE_KEY = 'stdp.sidebar.collapsed'

function readCollapsed() {
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === '1'
  } catch {
    return false
  }
}

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)
  // True while the menu on screen was opened by the guide. It is then not modal, so the guide card stays usable.
  const [openedByGuide, setOpenedByGuide] = useState(false)
  const guideMenu = useCallback((open: boolean) => {
    setOpenedByGuide((was) => open || was)
    setMobileOpen(open)
  }, [])
  const { pathname } = useLocation()
  const guiding = useTour().open

  const toggle = () => {
    setCollapsed((c) => {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1')
      } catch {
        // ignore
      }
      return !c
    })
  }

  return (
    <div className="flex min-h-svh">
      <PartnerDomainClaim />
      <LiveGuide onMenu={guideMenu} />
      <ProfileCompletionDialog />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:shadow"
      >
        Skip to content
      </a>

      <aside
        className={cn(
          'sticky top-0 hidden h-svh shrink-0 border-r border-sidebar-border transition-[width] duration-200 lg:block',
          collapsed ? 'w-16' : 'w-72',
        )}
      >
        <SidebarContent collapsed={collapsed} />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen} modal={!openedByGuide}>
        <SheetContent
          side="left"
          className="border-sidebar-border bg-sidebar p-0"
          // Pressing Previous, Next or the cross on the guide card is not a tap "outside" the menu.
          onInteractOutside={(e) => {
            if (e.target instanceof Element && e.target.closest('[data-guide-card]')) e.preventDefault()
          }}
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">START workspace navigation</SheetDescription>
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-primary/10 bg-card/80 px-3 shadow-[0_1px_0_0_oklch(0.7_0.15_285/0.25)] backdrop-blur-md sm:px-4">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => {
              setOpenedByGuide(false)
              setMobileOpen(true)
            }}
            aria-label="Open navigation"
          >
            <Menu aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden lg:inline-flex"
            onClick={toggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-pressed={collapsed}
          >
            {collapsed ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}
          </Button>
          <div className="hidden min-w-0 flex-1 md:block">
            <Breadcrumbs />
          </div>
          <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span className="hidden sm:inline-flex">
              <EnvironmentBadge />
            </span>
            <EffectsToggle />
            <WorkspaceSwitcher />
            <NotificationCentre />
            <UserMenu />
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className={cn(
            'flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8',
            // Students' pages sit on light colour rather than plain white.
            pathname.startsWith('/participant') && 'student-canvas',
          )}
        >
          <div key={pathname} className="fx-page-enter mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
          {/* Room to scroll past the guide card, so it never hides the last button on a page. */}
          {guiding && <div aria-hidden className="h-48" />}
        </main>
      </div>
    </div>
  )
}
