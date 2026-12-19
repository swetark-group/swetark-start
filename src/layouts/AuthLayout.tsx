import { Outlet } from 'react-router'
import { BadgeCheck, GraduationCap, LineChart, ShieldCheck } from 'lucide-react'
import { BrandMark } from '@/components/common/BrandMark'
import { EnvironmentBadge } from '@/components/common/EnvironmentBadge'
import { BRAND_SANSKRIT, BRAND_TAGLINE } from '@/lib/brand'

const points = [
  { icon: BadgeCheck, text: 'One permanent professional identity and Digital Skill Passport' },
  { icon: GraduationCap, text: 'Learning, practical training, assessment and certification' },
  { icon: LineChart, text: 'Verified progress and competency intelligence' },
  { icon: ShieldCheck, text: 'Governed, auditable and privacy-conscious by design' },
]

const YEAR = new Date().getFullYear()

export function AuthLayout() {
  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="sidebar-surface relative hidden overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex lg:flex-col">
        <div
          aria-hidden
          className="fx-float pointer-events-none absolute -top-32 -right-32 size-[28rem] rounded-full bg-sidebar-highlight/20 blur-3xl"
        />
        <div
          aria-hidden
          className="fx-float pointer-events-none absolute -bottom-40 -left-24 size-[26rem] rounded-full bg-violet/40 blur-3xl [animation-delay:-3s] [animation-duration:9s]"
        />
        <div
          aria-hidden
          className="fx-float pointer-events-none absolute top-1/3 left-1/2 size-48 rounded-full bg-amber/20 blur-3xl [animation-delay:-5s] [animation-duration:11s]"
        />
        <BrandMark inverted large />
        <div className="relative mt-auto max-w-md">
          <h2 className="text-3xl leading-tight font-semibold tracking-tight text-sidebar-accent-foreground">
            {BRAND_TAGLINE}
          </h2>
          <ul className="mt-8 space-y-4">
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
        <div className="flex flex-wrap items-start justify-between gap-3 lg:justify-end">
          <BrandMark className="lg:hidden" large />
          <EnvironmentBadge />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <Outlet />
        </div>
        <p
          lang="sa"
          title="Krutsnam vishwam vyapnuhi"
          className="pointer-events-none absolute right-6 bottom-5 text-3xl leading-tight font-bold text-transparent select-none sm:right-10 sm:bottom-7 sm:text-4xl"
          style={{
            fontFamily: "'Amita', serif",
            backgroundImage: 'var(--gradient-brand)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
          }}
        >
          {BRAND_SANSKRIT}
        </p>
      </main>
    </div>
  )
}
