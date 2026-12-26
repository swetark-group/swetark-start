import { useState, type MouseEvent, type Ref } from 'react'
import { Link } from 'react-router'
import { Menu, X } from 'lucide-react'
import icon from '@/assets/swetark-start-icon.png'
import logo from '@/assets/swetark-start-logo.png'
import logoLight from '@/assets/swetark-start-logo-light.png'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { NAV } from './shared'

export function Header({
  at,
  go,
  homeLink,
  className,
}: {
  at: number
  go: (i: number) => void
  homeLink: Ref<HTMLAnchorElement>
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const show = (i: number) => (e: MouseEvent) => {
    e.preventDefault()
    setOpen(false)
    go(i)
  }
  return (
    <header
      className={cn(
        'relative z-40 shrink-0 border-b backdrop-blur-md transition-shadow duration-300',
        at > 0 ? 'border-border bg-white/90 shadow-md' : 'border-transparent bg-white/75',
        className,
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
        {/* The small mark on the first screen; the full logo lands here once the visitor moves on. */}
        <a
          ref={homeLink}
          href="#top"
          aria-label="START home"
          onClick={show(0)}
          className="relative flex h-12 shrink-0 items-center"
        >
          <img data-logo="icon" src={icon} alt="" className="h-10 w-auto transition-opacity duration-500" />
          {/* dark logo for the white bar; the light one over it is used while it is still on the dark background */}
          <span
            data-logo="full"
            className="invisible absolute top-1/2 left-0 block w-24 origin-top-left -translate-y-1/2 max-[359px]:w-20 sm:w-40"
          >
            <img data-shade="dark" src={logo} alt="" className="block h-auto w-full" />
            <img
              data-shade="light"
              src={logoLight}
              alt=""
              className="absolute inset-0 h-auto w-full opacity-0"
            />
          </span>
        </a>
        <nav aria-label="Sections" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n, i) => (
            <a
              key={n.href}
              href={n.href}
              onClick={show(i + 1)}
              aria-current={at === i + 1 ? 'true' : undefined}
              className="rounded-md px-3 py-2 text-sm font-medium text-navy transition-colors hover:bg-secondary hover:text-primary aria-[current]:text-primary"
            >
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/register">Create an account</Link>
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </Button>
        </div>
      </div>
      {open && (
        <nav
          aria-label="Sections"
          className="absolute inset-x-0 top-full border-b bg-white px-5 py-2 lg:hidden"
        >
          {NAV.map((n, i) => (
            <a
              key={n.href}
              href={n.href}
              onClick={show(i + 1)}
              className="block rounded-md px-3 py-3 text-sm font-medium text-navy"
            >
              {n.label}
            </a>
          ))}
          <Link to="/login" className="block rounded-md px-3 py-3 text-sm font-medium text-navy">
            Sign in
          </Link>
        </nav>
      )}
    </header>
  )
}
