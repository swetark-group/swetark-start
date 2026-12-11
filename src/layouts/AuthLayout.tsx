import { Outlet } from 'react-router'
import { BadgeCheck, GraduationCap, LineChart, ShieldCheck } from 'lucide-react'
import { BrandMark } from '@/components/common/BrandMark'
import { EnvironmentBadge } from '@/components/common/EnvironmentBadge'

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
      <aside className="relative hidden overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex lg:flex-col">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -right-32 size-[28rem] rounded-full bg-sidebar-highlight/10 blur-3xl"
        />
        <BrandMark inverted />
        <div className="relative mt-auto max-w-md">
          <h2 className="text-3xl leading-tight font-semibold tracking-tight text-sidebar-accent-foreground">
            Developing professional talent, from first registration to lifelong certification.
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
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <div className="flex items-center justify-between lg:justify-end">
          <BrandMark className="lg:hidden" />
          <EnvironmentBadge />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
