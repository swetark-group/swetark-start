import { Link, Outlet, useLocation } from 'react-router'
import { ArrowLeft, BadgeCheck, GraduationCap, LineChart, ShieldCheck } from 'lucide-react'
import { BrandMark } from '@/components/common/BrandMark'
import { EnvironmentBadge } from '@/components/common/EnvironmentBadge'
import { VisitorGuide } from '@/features/tour/VisitorGuide'
import { BRAND_SANSKRIT } from '@/lib/brand'

const points = [
  { icon: BadgeCheck, text: 'One permanent professional identity and Digital Skill Passport' },
  { icon: GraduationCap, text: 'Learning, practical training, assessment and certification' },
  { icon: LineChart, text: 'Verified progress and competency intelligence' },
  { icon: ShieldCheck, text: 'Governed, auditable and privacy-conscious by design' },
]

const YEAR = new Date().getFullYear()

export function AuthLayout() {
  const { pathname } = useLocation()
  const guide = pathname === '/login' ? 'login' : pathname === '/register' ? 'register' : null
  return (
    <div className="grid min-h-svh lg:grid-cols-[clamp(22rem,32vw,30rem)_minmax(0,1fr)]">
      <aside className="sidebar-surface relative hidden overflow-hidden bg-sidebar p-8 text-sidebar-foreground lg:flex lg:flex-col">
        <div
          aria-hidden
          className="fx-float pointer-events-none absolute -top-32 -right-32 size-[28rem] rounded-full bg-sidebar-highlight/20 blur-3xl"
        />
        <div
          aria-hidden
          className="fx-float pointer-events-none absolute -bottom-40 -left-24 size-[26rem] rounded-full bg-violet/30 blur-3xl [animation-delay:-3s] [animation-duration:9s]"
        />
        <div
          aria-hidden
          className="fx-float pointer-events-none absolute top-1/3 left-1/2 size-48 rounded-full bg-amber/20 blur-3xl [animation-delay:-5s] [animation-duration:11s]"
        />
        <BrandMark inverted large />
        <div className="relative mt-auto max-w-md">
          <ul className="stagger space-y-4">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm">
                <Icon className="mt-0.5 size-4 shrink-0 text-sidebar-highlight" aria-hidden />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-10 text-xs text-sidebar-muted">© {YEAR} Swetark Group</p>
      </aside>
      <main className="relative flex flex-col px-5 pt-8 pb-20 sm:px-10">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <Link
            to="/"
            className="order-last inline-flex items-center gap-1.5 rounded-md py-1 text-sm font-medium text-primary hover:underline lg:order-none"
          >
            <ArrowLeft className="size-4" aria-hidden /> Home
          </Link>
          <BrandMark className="w-full lg:hidden" large />
          <EnvironmentBadge />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          {guide && <VisitorGuide key={guide} page={guide} />}
          <div className="auth-card fx-page-enter rounded-2xl border border-border/70 p-6 sm:p-8 [&>div>h1]:text-balance">
            <Outlet />
          </div>
        </div>
        <p
          lang="sa"
          title="Krutsnam vishwam vyapnuhi"
          className="pointer-events-none absolute right-6 bottom-4 py-2 text-3xl leading-[1.9] font-bold text-[oklch(0.6_0.19_45)] select-none sm:right-10 sm:bottom-6 sm:text-4xl"
          style={{ fontFamily: "'Amita', serif" }}
        >
          {BRAND_SANSKRIT}
        </p>
      </main>
    </div>
  )
}
