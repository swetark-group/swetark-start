import { Fragment } from 'react'
import { Link, useMatches, type UIMatch } from 'react-router'
import { ChevronRight } from 'lucide-react'

export interface RouteHandle {
  crumb?: string | ((params: Record<string, string | undefined>) => string)
}

export function Breadcrumbs() {
  const matches = useMatches() as UIMatch<unknown, RouteHandle | undefined>[]
  const crumbs = matches
    .filter((m) => m.handle?.crumb)
    .map((m) => ({
      to: m.pathname,
      label: typeof m.handle!.crumb === 'function' ? m.handle!.crumb(m.params) : m.handle!.crumb!,
    }))
  if (crumbs.length === 0) return null
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1
          return (
            <Fragment key={c.to}>
              {i > 0 && <ChevronRight className="size-3.5 shrink-0" aria-hidden />}
              <li className="min-w-0 truncate">
                {last ? (
                  <span aria-current="page" className="font-medium text-foreground">
                    {c.label}
                  </span>
                ) : (
                  <Link to={c.to} className="hover:text-foreground">
                    {c.label}
                  </Link>
                )}
              </li>
            </Fragment>
          )
        })}
      </ol>
    </nav>
  )
}
