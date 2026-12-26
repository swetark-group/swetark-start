import { NavLink, useLocation } from 'react-router'
import { cn } from '@/lib/utils'

const SECTIONS = [
  { to: '/participant/mock-tests', label: 'Mock tests' },
  { to: '/participant/exams', label: 'Final exam' },
]

/** The two sections of My exams. A course filter (`?course=`) is kept when moving between them. */
export function ExamSections() {
  const { search } = useLocation()
  return (
    <nav
      aria-label="Exam sections"
      className="mb-6 grid grid-cols-2 gap-1 rounded-xl border bg-muted p-1 sm:w-fit"
    >
      {SECTIONS.map((s) => (
        <NavLink
          key={s.to}
          to={{ pathname: s.to, search }}
          end
          className={({ isActive }) =>
            cn(
              'rounded-lg px-5 py-2 text-center text-sm font-semibold transition-colors',
              isActive ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )
          }
        >
          {s.label}
        </NavLink>
      ))}
    </nav>
  )
}
